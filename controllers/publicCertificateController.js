const Certificate = require('../models/Certificate');
const asyncHandler = require('../utils/asyncHandler');

/**
 * GET /api/certificates/verify/:verificationCode
 * Public verification endpoint. No auth required. Rate-limited at route level.
 *
 * Returns minimal info needed to validate authenticity — NO email, phone,
 * or other PII. Employers/institutions only need to confirm the person
 * and course.
 */
const verifyCertificate = asyncHandler(async (req, res) => {
  const { verificationCode } = req.params;

  if (!verificationCode || verificationCode.length < 8) {
    res.status(400);
    throw new Error('Verification code is required');
  }

  const cert = await Certificate.findOne({ verificationCode }).lean();

  if (!cert) {
    res.status(404);
    throw new Error('Certificate not found');
  }

  res.status(200).json({
    success: true,
    valid: true,
    certificate: {
      certificateNumber: cert.certificateNumber,
      studentName: cert.studentName,
      courseTitle: cert.courseTitle,
      issuedAt: cert.issuedAt
    }
  });
});

module.exports = { verifyCertificate };
