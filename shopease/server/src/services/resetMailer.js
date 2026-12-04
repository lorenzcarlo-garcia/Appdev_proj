const https = require('node:https');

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

function resetMailer(config) {
  const apiKey = config.brevo?.apiKey || '';
  const from = config.gmail?.user || '';
  const configured = apiKey.length > 10 && from.includes('@');
  let pending = 0;
  return {
    configured,
    async send({to, code}) {
      if (!configured || pending >= 20) throw new Error('Reset mail is unavailable');
      pending++;
      try {
        await brevoSend(apiKey, from, to,
          'Your BantayLog password reset code',
          `Your BantayLog password reset code is: ${code}\n\nEnter it in the BantayLog app to choose a new password. This code expires after 15 minutes and can be used once. Do not share it with anyone.\n\nIf you did not request this, ignore this email. Your password has not changed.\n\nBantayLog — Barangay Sta. Ana, Pateros`
        );
      } finally {pending--;}
    },
    close: () => {},
  };
}
module.exports = {resetMailer};
