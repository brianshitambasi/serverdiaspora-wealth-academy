const BRAND = 'Wealth Financial Empowerment Academy';
const TAGLINE = 'Earn Abroad. Build Wealth. Return Empowered.';
const PRIMARY = '#0d6efd';
const DARK = '#0b1e3b';
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:3000';

const layout = (title, bodyHtml) => `
<!doctype html>
<html>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${title}</title>
  </head>
  <body style="margin:0;padding:0;background:#f5f7fa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1f2937;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f7fa;padding:32px 0;">
      <tr>
        <td align="center">
          <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:10px;overflow:hidden;box-shadow:0 4px 12px rgba(0,0,0,0.05);">
            <tr>
              <td style="background:${DARK};padding:28px 32px;">
                <div style="color:#ffffff;font-size:20px;font-weight:700;letter-spacing:0.3px;">${BRAND}</div>
                <div style="color:${PRIMARY};font-size:13px;margin-top:4px;">${TAGLINE}</div>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                ${bodyHtml}
              </td>
            </tr>
            <tr>
              <td style="padding:20px 32px;background:#f9fafb;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280;">
                <div>This message was sent by ${BRAND}.</div>
                <div style="margin-top:6px;">Questions? Reply to this email or contact us via the website.</div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

const button = (href, label) =>
  `<a href="${href}" style="display:inline-block;background:${PRIMARY};color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:6px;font-weight:600;font-size:15px;">${label}</a>`;

// ---------- Welcome ----------
const welcomeEmail = (user) => {
  const html = layout(
    'Welcome to Wealth Financial Empowerment Academy',
    `
    <h1 style="margin:0 0 16px 0;font-size:22px;color:${DARK};">Welcome, ${user.name}!</h1>
    <p style="font-size:15px;line-height:1.6;margin:0 0 16px 0;">
      Thank you for joining <strong>${BRAND}</strong>. You now have access to financial education designed
      specifically for Kenyans working abroad.
    </p>
    <p style="font-size:15px;line-height:1.6;margin:0 0 16px 0;">
      Your journey to financial freedom starts here. Explore our courses, attend live sessions, and join
      a community of migrant workers building wealth back home.
    </p>
    <p style="margin:24px 0;">${button(`${CLIENT_URL}/login`, 'Access Your Portal')}</p>
    <p style="font-size:14px;line-height:1.6;margin:16px 0 0 0;color:#4b5563;">
      If you have any questions, simply reply to this email. We're here to help.
    </p>
    <p style="font-size:15px;line-height:1.6;margin:16px 0 0 0;">Warm regards,<br><strong>Paul Baraza</strong><br>Founder, ${BRAND}</p>
    `
  );
  const text = `Welcome, ${user.name}!\n\nThank you for joining ${BRAND}.\n\nLog in: ${CLIENT_URL}/login\n\n— Paul Baraza\nFounder, ${BRAND}`;
  return { subject: `Welcome to ${BRAND}`, html, text };
};

// ---------- Payment receipt ----------
const paymentReceiptEmail = ({ user, payment, course }) => {
  const itemLabel =
    payment.itemType === 'course' && course
      ? `${course.code} — ${course.title}`
      : payment.itemType === 'membership'
      ? `Membership: ${payment.planCode}`
      : payment.itemType === 'session'
      ? 'Individual Training Session'
      : payment.itemType;

  const html = layout(
    'Payment Receipt',
    `
    <h1 style="margin:0 0 16px 0;font-size:22px;color:${DARK};">Payment Received ✅</h1>
    <p style="font-size:15px;line-height:1.6;margin:0 0 20px 0;">
      Hi ${user.name}, we've confirmed your payment. Thank you!
    </p>
    <table cellpadding="0" cellspacing="0" style="width:100%;border:1px solid #e5e7eb;border-radius:8px;font-size:14px;">
      <tr><td style="padding:12px 16px;border-bottom:1px solid #f0f0f0;color:#6b7280;">Item</td>
          <td style="padding:12px 16px;border-bottom:1px solid #f0f0f0;font-weight:600;">${itemLabel}</td></tr>
      <tr><td style="padding:12px 16px;border-bottom:1px solid #f0f0f0;color:#6b7280;">Amount</td>
          <td style="padding:12px 16px;border-bottom:1px solid #f0f0f0;font-weight:600;">${payment.currency} ${payment.amount.toLocaleString()}</td></tr>
      <tr><td style="padding:12px 16px;border-bottom:1px solid #f0f0f0;color:#6b7280;">Receipt Number</td>
          <td style="padding:12px 16px;border-bottom:1px solid #f0f0f0;font-family:monospace;font-weight:600;">${payment.mpesaReceiptNumber || '—'}</td></tr>
      <tr><td style="padding:12px 16px;color:#6b7280;">Date</td>
          <td style="padding:12px 16px;">${new Date(payment.transactionDate || payment.updatedAt || Date.now()).toLocaleString()}</td></tr>
    </table>
    <p style="margin:24px 0;">${button(`${CLIENT_URL}/login`, 'Open Your Portal')}</p>
    <p style="font-size:13px;color:#6b7280;margin:16px 0 0 0;">Keep this receipt for your records.</p>
    `
  );
  const text = `Payment received\n\nItem: ${itemLabel}\nAmount: ${payment.currency} ${payment.amount}\nReceipt: ${payment.mpesaReceiptNumber || '—'}`;
  return { subject: `Payment Received — ${BRAND}`, html, text };
};

// ---------- Enrollment confirmation ----------
const enrollmentConfirmationEmail = ({ user, course }) => {
  const html = layout(
    'Enrollment Confirmed',
    `
    <h1 style="margin:0 0 16px 0;font-size:22px;color:${DARK};">You're Enrolled 🎓</h1>
    <p style="font-size:15px;line-height:1.6;margin:0 0 16px 0;">
      Hi ${user.name}, you have been enrolled in:
    </p>
    <div style="padding:16px;background:#f9fafb;border-left:4px solid ${PRIMARY};border-radius:4px;margin:0 0 20px 0;">
      <div style="font-weight:700;font-size:16px;color:${DARK};">${course.title}</div>
      <div style="color:#6b7280;font-size:13px;margin-top:4px;">${course.code} &middot; ${course.duration}</div>
    </div>
    <p style="font-size:15px;line-height:1.6;margin:0 0 16px 0;">
      Start learning right away. Your lessons, worksheets and downloadable materials are ready in your portal.
    </p>
    <p style="margin:24px 0;">${button(`${CLIENT_URL}/student/courses`, 'Start Learning')}</p>
    <p style="font-size:15px;line-height:1.6;margin:16px 0 0 0;">Let's build your wealth together!</p>
    `
  );
  const text = `Enrollment confirmed: ${course.title} (${course.code})\n\nStart: ${CLIENT_URL}/student/courses`;
  return { subject: `Enrolled: ${course.title}`, html, text };
};

// ---------- Password reset ----------
const passwordResetEmail = ({ user, resetUrl, expiresInMinutes }) => {
  const html = layout(
    'Reset your password',
    `
    <h1 style="margin:0 0 16px 0;font-size:22px;color:${DARK};">Reset Your Password</h1>
    <p style="font-size:15px;line-height:1.6;margin:0 0 16px 0;">
      Hi ${user.name}, we received a request to reset your password.
    </p>
    <p style="margin:24px 0;">${button(resetUrl, 'Reset My Password')}</p>
    <p style="font-size:14px;line-height:1.6;margin:16px 0 0 0;color:#4b5563;">
      This link expires in ${expiresInMinutes} minutes. If you didn't request a password reset, you can safely ignore this email — your password won't change.
    </p>
    <p style="font-size:12px;color:#6b7280;margin:16px 0 0 0;word-break:break-all;">
      Or copy this URL into your browser:<br>${resetUrl}
    </p>
    `
  );
  const text = `Reset your password (expires in ${expiresInMinutes} min):\n${resetUrl}\n\nIf you didn't request this, ignore this email.`;
  return { subject: 'Reset Your Password — Wealth Financial Empowerment Academy', html, text };
};

// ---------- Announcement ----------
const announcementEmail = ({ announcement, user }) => {
  const html = layout(
    announcement.title,
    `
    <h1 style="margin:0 0 16px 0;font-size:22px;color:${DARK};">${announcement.title}</h1>
    <p style="font-size:15px;line-height:1.6;margin:0 0 16px 0;">Hi ${user.name},</p>
    <div style="font-size:15px;line-height:1.6;color:#374151;white-space:pre-wrap;">${announcement.content}</div>
    <p style="margin:24px 0;">${button(`${CLIENT_URL}/login`, 'Open Portal')}</p>
    `
  );
  const text = `${announcement.title}\n\n${announcement.content}`;
  return { subject: `Announcement: ${announcement.title}`, html, text };
};


// ---------- Certificate Issued ----------
const certificateIssuedEmail = ({ user, certificate, course }) => {
  const verificationUrl = `${CLIENT_URL}/verify/${certificate.verificationCode}`;
  const html = layout(
    'Certificate Issued',
    `
    <h1 style="margin:0 0 16px 0;font-size:22px;color:${DARK};">🎓 Certificate Issued!</h1>
    <p style="font-size:15px;line-height:1.6;margin:0 0 16px 0;">
      Hi ${user.name}, congratulations on completing <strong>${course.title}</strong>!
    </p>
    <p style="font-size:15px;line-height:1.6;margin:0 0 16px 0;">
      Your certificate is ready. You can view and share it from your portal.
    </p>
    <table cellpadding="0" cellspacing="0" style="width:100%;border:1px solid #e5e7eb;border-radius:8px;font-size:14px;margin:16px 0;">
      <tr><td style="padding:12px 16px;border-bottom:1px solid #f0f0f0;color:#6b7280;">Certificate #</td>
          <td style="padding:12px 16px;border-bottom:1px solid #f0f0f0;font-family:monospace;font-weight:600;">${certificate.certificateNumber}</td></tr>
      <tr><td style="padding:12px 16px;border-bottom:1px solid #f0f0f0;color:#6b7280;">Course</td>
          <td style="padding:12px 16px;border-bottom:1px solid #f0f0f0;font-weight:600;">${course.title}</td></tr>
      <tr><td style="padding:12px 16px;color:#6b7280;">Issued on</td>
          <td style="padding:12px 16px;">${new Date(certificate.issuedAt).toLocaleDateString()}</td></tr>
    </table>
    <p style="margin:24px 0;">${button(verificationUrl, 'Verify Certificate')}</p>
    <p style="font-size:13px;color:#6b7280;margin:16px 0 0 0;">Share the verification link with employers or institutions.</p>
    `
  );
  const text = `Congratulations ${user.name}!\n\nCertificate issued for ${course.title}\nCertificate #: ${certificate.certificateNumber}\nVerify: ${verificationUrl}`;
  return { subject: `Certificate Issued — ${course.title}`, html, text };
};

module.exports = {
  welcomeEmail,
  paymentReceiptEmail,
  enrollmentConfirmationEmail,
  passwordResetEmail,
  announcementEmail,
  certificateIssuedEmail
};
