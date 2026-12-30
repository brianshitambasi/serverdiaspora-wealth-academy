require('dotenv').config({ quiet: true });
const { sendEmail } = require('../services/emailService');

/**
 * Usage: node scripts/testEmail.js <to@example.com>
 * Sends a one-off test email (or logs it in dry-run mode).
 */
(async () => {
  const [, , to] = process.argv;
  if (!to) {
    console.error('Usage: node scripts/testEmail.js <to@example.com>');
    process.exit(1);
  }

  const result = await sendEmail({
    to,
    subject: 'DWA email test — Phase 12 sanity check',
    text: 'If you received this, the SMTP pipeline works.',
    html: '<p>If you received this, the <strong>WFEA</strong> SMTP pipeline works.</p>'
  });

  console.log('Result:', JSON.stringify(result, null, 2));
})();
