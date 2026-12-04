const https = require('node:https');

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
        else { console.error('[resend]', res.statusCode, data); reject(new Error(`Resend ${res.statusCode}`)); }
      });
    });
    req.on('error', reject);
    req.setTimeout(20000, () => req.destroy(new Error('Resend request timed out')));
    req.write(body);
    req.end();
  });
}

function resetMailer(config) {
  const apiKey = config.resend?.apiKey || '';
  const configured = apiKey.startsWith('re_') && apiKey.length > 10;
  let pending = 0;
  return {
    configured,
    async send({to, code}) {
      if (!configured || pending >= 20) throw new Error('Reset mail is unavailable');
      pending++;
      try {
        await resendSend(apiKey, to,
          'Your BantayLog password reset code',
          `Your BantayLog password reset code is: ${code}\n\nEnter it in the BantayLog app to choose a new password. This code expires after 15 minutes and can be used once. Do not share it with anyone.\n\nIf you did not request this, ignore this email. Your password has not changed.\n\nBantayLog — Barangay Sta. Ana, Pateros`
        );
      } finally {pending--;}
    },
    close: () => {},
  };
}
module.exports = {resetMailer};
