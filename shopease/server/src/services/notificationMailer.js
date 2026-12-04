const https = require('node:https');

const statusLabels = {'Under Investigation':'is now being investigated','Scheduled for Action':'has been scheduled for action','Resolved':'has been resolved'};

function brevoSend(apiKey, from, to, subject, text) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({
      sender: {name: 'BantayLog', email: from},
      to: [{email: to}],
      subject,
      textContent: text,
    });
    const req = https.request({
      hostname: 'api.brevo.com',
      path: '/v3/smtp/email',
      method: 'POST',
      headers: {
        'api-key': apiKey,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body),
      },
    }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) resolve();
        else reject(new Error(`Brevo ${res.statusCode}: ${data}`));
      });
    });
    req.on('error', reject);
    req.setTimeout(20000, () => req.destroy(new Error('Brevo request timed out')));
    req.write(body);
    req.end();
  });
}

function notificationMailer(config) {
  const apiKey = config.brevo?.apiKey || '';
  const from = config.gmail?.user || '';
  const configured = apiKey.length > 10 && from.includes('@');
  return {
    configured,
    async sendStatusUpdate({to, referenceNo, status}) {
      if (!configured) return;
      const label = statusLabels[status] || `updated to: ${status}`;
      await brevoSend(apiKey, from, to,
        `BantayLog update: ${referenceNo}`,
        `Good day,\n\nYour report ${referenceNo} ${label}.\n\nLog in to BantayLog to view the full details and any remarks from barangay personnel.\n\nBantayLog — Barangay Sta. Ana, Pateros\n\nThis is an automated message. Do not reply to this email.`
      );
    },
    close: () => {},
  };
}
module.exports = {notificationMailer};
