// Resident puroks reuse the report_areas list. A resident must choose an existing purok,
// and a new choice must be active; an already-saved purok that was later deactivated is kept.
async function resolvePurok(connection, purokId, existingId = null) {
  const [rows] = await connection.execute('SELECT id, name, is_active FROM report_areas WHERE id = ? FOR SHARE', [purokId]);
  if (!rows.length || (!rows[0].is_active && purokId !== existingId)) return null;
  return rows[0];
}
module.exports = { resolvePurok };
