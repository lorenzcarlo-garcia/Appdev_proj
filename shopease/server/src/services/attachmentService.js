const fs = require('node:fs/promises');
const path = require('node:path');
const {randomBytes} = require('node:crypto');
const sharp = require('sharp');
const uploads = require('../config/uploads');

// Cloudinary — optional. Active only when all three env vars are set.
const cloudinary = (() => {
  const {CLOUDINARY_CLOUD_NAME: cn, CLOUDINARY_API_KEY: ak, CLOUDINARY_API_SECRET: as} = process.env;
  if (!cn || !ak || !as) return null;
  const {v2} = require('cloudinary');
  v2.config({cloud_name: cn, api_key: ak, api_secret: as, secure: true});
  return v2;
})();

function cloudUpload(buffer, publicId) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {public_id: publicId, resource_type: 'image', format: 'webp', overwrite: false},
      (err, result) => err ? reject(err) : resolve(result)
    );
    stream.end(buffer);
  });
}

class AttachmentError extends Error {
  constructor(status, message) {super(message); this.status = status;}
}
const publicFields = 'id, report_id, mime_type, byte_size, created_at';
function validId(value) {return /^[1-9]\d*$/.test(String(value)) && Number(value) <= 4294967295;}
async function normalizePhoto(file) {
  if (!file?.buffer?.length || file.buffer.length > uploads.maxBytes) throw new AttachmentError(413, 'Each photo must be no larger than 5 MB.');
  try {
    const image = sharp(file.buffer, {limitInputPixels: 20000000, failOn: 'warning'});
    const meta = await image.metadata();
    if (!['jpeg', 'png', 'webp'].includes(meta.format) || (meta.pages || 1) > 1) throw new Error('Unsupported image');
    const buffer = await image.rotate().resize({width: 2048, height: 2048, fit: 'inside', withoutEnlargement: true}).webp({quality: 82}).toBuffer();
    if (buffer.length > uploads.maxBytes) throw new Error('Image too large');
    return buffer;
  } catch {throw new AttachmentError(400, 'Use a valid, non-animated JPEG, PNG or WebP photo of at most 20 megapixels.');}
}
function attachmentService(db, directory = uploads.root) {
  async function authorize(connection, reportId, user, write = false, lock = false) {
    if (!validId(reportId)) throw new AttachmentError(400, 'Invalid report ID');
    const [rows] = await connection.execute('SELECT id, user_id, submission_stage, status, cancelled_at FROM incident_reports WHERE id = ?' + (lock ? ' FOR UPDATE' : ''), [Number(reportId)]);
    const report = rows[0];
    const roles = ['staff', 'secretary', 'captain', 'super_admin'];
    const permitted = report && (user.role === 'resident' ? report.user_id === user.id : roles.includes(user.role) && report.submission_stage === 'Submitted');
    if (!permitted) throw new AttachmentError(404, 'Report not found');
    if (write && (user.role !== 'resident' || report.user_id !== user.id)) throw new AttachmentError(403, 'Only the report owner can change photos');
    if (write && (report.cancelled_at || !(report.submission_stage === 'Draft' || report.status === 'Submitted'))) throw new AttachmentError(409, 'Photos can no longer be changed for this report');
    return report;
  }
  async function list(reportId, user) {
    await authorize(db, reportId, user);
    const [rows] = await db.execute(`SELECT ${publicFields} FROM report_attachments WHERE report_id = ? ORDER BY id`, [Number(reportId)]);
    return rows;
  }
  async function add(reportId, user, files) {
    if (!files?.length || files.length > 3) throw new AttachmentError(400, 'Choose between 1 and 3 photos');
    await authorize(db, reportId, user, true);
    const buffers = [];
    for (const file of files) buffers.push(await normalizePhoto(file));
    const connection = await db.getConnection();
    const written = [];
    try {
      await connection.beginTransaction();
      await authorize(connection, reportId, user, true, true);
      const [counts] = await connection.execute('SELECT COUNT(*) AS total FROM report_attachments WHERE report_id = ?', [Number(reportId)]);
      if (Number(counts[0].total) + buffers.length > 3) throw new AttachmentError(409, 'A report can have at most 3 photos');
      for (const buffer of buffers) {
        const hex = randomBytes(16).toString('hex');
        let storedName;
        if (cloudinary) {
          const publicId = `bantaylog/${hex}`;
          await cloudUpload(buffer, publicId);
          storedName = publicId;
          written.push({type: 'cloud', publicId});
        } else {
          const name = hex + '.webp';
          const target = uploads.photoPath(directory, name);
          await fs.mkdir(directory, {recursive: true});
          const handle = await fs.open(target, 'wx', 0o600);
          written.push({type: 'local', target, name});
          try {await handle.writeFile(buffer);} finally {await handle.close();}
          storedName = name;
        }
        await connection.execute(
          'INSERT INTO report_attachments (report_id, uploaded_by, stored_name, mime_type, byte_size) VALUES (?, ?, ?, ?, ?)',
          [Number(reportId), user.id, storedName, 'image/webp', buffer.length]
        );
      }
      const [rows] = await connection.execute(`SELECT ${publicFields} FROM report_attachments WHERE report_id = ? ORDER BY id`, [Number(reportId)]);
      await connection.commit();
      return rows;
    } catch (error) {
      await connection.rollback();
      for (const w of written) {
        try {
          if (w.type === 'cloud') {
            const [rows] = await db.execute('SELECT id FROM report_attachments WHERE stored_name = ?', [w.publicId]);
            if (!rows.length) await cloudinary.uploader.destroy(w.publicId, {resource_type: 'image'});
          } else {
            const [rows] = await db.execute('SELECT id FROM report_attachments WHERE stored_name = ?', [w.name]);
            if (!rows.length) await fs.unlink(w.target);
          }
        } catch {console.error('Photo cleanup requires administrator review');}
      }
      throw error;
    } finally {connection.release();}
  }
  async function read(reportId, attachmentId, user) {
    await authorize(db, reportId, user);
    if (!validId(attachmentId)) throw new AttachmentError(400, 'Invalid photo ID');
    const [rows] = await db.execute('SELECT stored_name FROM report_attachments WHERE report_id = ? AND id = ?', [Number(reportId), Number(attachmentId)]);
    if (!rows.length) throw new AttachmentError(404, 'Photo not found');
    const {stored_name} = rows[0];
    if (cloudinary && stored_name.startsWith('bantaylog/')) {
      return {url: cloudinary.url(stored_name, {resource_type: 'image', secure: true})};
    }
    try {
      return {buffer: await fs.readFile(uploads.photoPath(directory, stored_name))};
    } catch (error) {
      if (error.code === 'ENOENT') throw new AttachmentError(404, 'Photo file unavailable');
      throw error;
    }
  }
  async function remove(reportId, attachmentId, user) {
    if (!validId(attachmentId)) throw new AttachmentError(400, 'Invalid photo ID');
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();
      await authorize(connection, reportId, user, true, true);
      const [rows] = await connection.execute('SELECT stored_name FROM report_attachments WHERE report_id = ? AND id = ?', [Number(reportId), Number(attachmentId)]);
      if (!rows.length) throw new AttachmentError(404, 'Photo not found');
      await connection.execute('DELETE FROM report_attachments WHERE report_id = ? AND id = ?', [Number(reportId), Number(attachmentId)]);
      await connection.commit();
      const {stored_name} = rows[0];
      try {
        if (cloudinary && stored_name.startsWith('bantaylog/')) {
          await cloudinary.uploader.destroy(stored_name, {resource_type: 'image'});
        } else {
          await fs.unlink(uploads.photoPath(directory, stored_name));
        }
      } catch (error) {if (error.code !== 'ENOENT') console.error('Removed photo file cleanup requires administrator review');}
    } catch (error) {await connection.rollback(); throw error;}
    finally {connection.release();}
  }
  return {authorize, list, add, read, remove};
}
module.exports = {attachmentService, AttachmentError, normalizePhoto};
