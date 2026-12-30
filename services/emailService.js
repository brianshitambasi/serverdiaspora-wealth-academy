const nodemailer = require('nodemailer');

let transporter = null;
let loaded = false;

const isDryRun = () => process.env.EMAIL_DRY_RUN === 'true';
const isDisabled = () => process.env.EMAIL_ENABLED === 'false';

const loadTransporter = () => {
  if (loaded) return transporter;
  loaded = true;

  if (isDryRun()) {
    console.log('[emailService] DRY RUN mode — emails will be logged, not sent');
    transporter = null;
    return null;
  }

  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.warn('[emailService] SMTP not configured — falling back to DRY RUN (logged only)');
    transporter = null;
    return null;
  }

  try {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587', 10),
      secure: process.env.SMTP_SECURE === 'true',
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
    });
    console.log('[emailService] SMTP transporter ready');
    return transporter;
  } catch (err) {
    console.error('[emailService] Failed to init transporter:', err.message);
    transporter = null;
    return null;
  }
};

const sendEmail = async ({ to, subject, html, text }) => {
  if (isDisabled()) {
    console.log(`[emailService] EMAIL_ENABLED=false — skipping "${subject}" → ${to}`);
    return { skipped: true, to, subject };
  }

  if (!to || !subject) {
    console.warn('[emailService] sendEmail called without to/subject');
    return { skipped: true, reason: 'missing to/subject' };
  }

  const t = loadTransporter();
  const from =
    process.env.EMAIL_FROM || '"Wealth Financial Empowerment Academy" <no-reply@diasporawealthacademy.com>';

  if (!t) {
    console.log(
      `[emailService] DRY RUN — would send:\n` +
        `  from: ${from}\n` +
        `  to:   ${to}\n` +
        `  subj: ${subject}\n` +
        `  html: ${(html || '').length} chars\n` +
        `  ----- TEXT BODY -----\n` +
        `${text || '(none)'}\n` +
        `  ----- END TEXT -----`
    );
    return { dryRun: true, to, subject };
  }

  try {
    const info = await t.sendMail({ from, to, subject, html, text });
    console.log(`[emailService] Sent "${subject}" → ${to} (id: ${info.messageId})`);
    return { sent: true, messageId: info.messageId, to, subject };
  } catch (err) {
    console.error(`[emailService] FAILED "${subject}" → ${to}: ${err.message}`);
    return { error: err.message, to, subject };
  }
};

const sendEmailAsync = (payload) => {
  sendEmail(payload).catch((err) => {
    console.error('[emailService] async send failed:', err.message);
  });
};

module.exports = { sendEmail, sendEmailAsync, isDryRun, isDisabled };
