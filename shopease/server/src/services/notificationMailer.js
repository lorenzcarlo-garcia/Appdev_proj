const https = require('node:https');

const statusLabels = {'Under Investigation':'is now being investigated','Scheduled for Action':'has been scheduled for action','Resolved':'has been resolved'};

function resendSend(apiKey, to, subject, text) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({
      from: 'BantayLog <onboarding@resend.dev>',
      to: [to],
      subject,
      text,
    });
    const req = https.request({
      hostname: 'api.resend.com',
      path: '/emails',
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body),
      },
    }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) resolve();
        else reject(new Error(`Resend ${res.statusCode}: ${data}`));
      });
    });
    req.on('error', reject);
    req.setTimeout(20000, () => req.destroy(new Error('Resend request timed out')));
    req.write(body);
    req.end();
  });
}

function notificationMailer(config) {
  const apiKey = config.resend?.apiKey || '';
  const configured = apiKey.startsWith('re_') && apiKey.length > 10;
  return {
    configured,
    async sendStatusUpdate({to, referenceNo, status}) {
      if (!configured) return;
      const label = statusLabels[status] || `updated to: ${status}`;
      await resendSend(apiKey, to,
        `BantayLog update: ${referenceNo}`,
        `Good day,\n\nYour report ${referenceNo} ${label}.\n\nLog in to BantayLog to view the full details and any remarks from barangay personnel.\n\nBantayLog — Barangay Sta. Ana, Pateros\n\nThis is an automated message. Do not reply to this email.`
      );
    },
    close: () => {},
  };
}
module.exports = {notificationMailer};
