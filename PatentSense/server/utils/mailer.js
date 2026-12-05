const nodemailer = require('nodemailer');

function smtpSettings() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;
  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS || !SMTP_FROM) return null;
  return {
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user: SMTP_USER, pass: SMTP_PASS },
    from: SMTP_FROM
  };
}

function hasSmtpConfiguration() {
  return !!smtpSettings();
}

async function sendPasswordResetEmail(email, resetUrl) {
  const settings = smtpSettings();
  if (!settings) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Password recovery email is not configured.');
    }
    console.info(`Development password reset link for ${email}: ${resetUrl}`);
    return 'development-console';
  }

  const transporter = nodemailer.createTransport({
    host: settings.host,
    port: settings.port,
    secure: settings.secure,
    auth: { user: settings.auth.user, pass: settings.auth.pass }
  });
  await transporter.sendMail({
    from: settings.from,
    to: email,
    subject: 'Reset your PatentSense password',
    text: `Use this link to reset your PatentSense password. It expires in one hour:\n\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
    html: `<p>Use this link to reset your PatentSense password. It expires in one hour:</p><p><a href="${resetUrl}">Reset password</a></p><p>If you did not request this, you can ignore this email.</p>`
  });
  return 'email';
}

module.exports = { hasSmtpConfiguration, sendPasswordResetEmail };
