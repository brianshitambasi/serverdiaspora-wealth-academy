const Certificate = require('../models/Certificate');
const Enrollment = require('../models/Enrollment');
const User = require('../models/User');
const Course = require('../models/Course');
const { generateCertificateNumber, generateVerificationCode } = require('./certificate');
const { sendEmailAsync } = require('../services/emailService');
const { certificateIssuedEmail } = require('../services/emailTemplates');

/**
 * Issue a certificate for an enrollment. Idempotent: if a certificate
 * already exists for (student, course), returns the existing one.
 *
 * @param {ObjectId} enrollmentId
 * @param {object} opts
 *   @param {ObjectId} opts.issuedBy       - admin user id (optional)
 *   @param {boolean}  opts.force          - issue even if enrollment not completed
 *   @param {boolean}  opts.sendEmail      - send certificate-issued email (default: true)
 *
 * @returns {Promise<{ certificate, created: boolean }>}
 */
const issueCertificateForEnrollment = async (enrollmentId, opts = {}) => {
  const { issuedBy, force = false, sendEmail = true } = opts;

  const enrollment = await Enrollment.findById(enrollmentId);
  if (!enrollment) throw new Error('Enrollment not found');

  // Existing certificate? Return it (idempotent)
  const existing = await Certificate.findOne({
    student: enrollment.student,
    course: enrollment.course
  });
  if (existing) {
    return { certificate: existing, created: false };
  }

  if (enrollment.status !== 'completed' && !force) {
    throw new Error('Enrollment is not completed. Pass force=true to issue manually.');
  }

  const [student, course] = await Promise.all([
    User.findById(enrollment.student),
    Course.findById(enrollment.course)
  ]);
  if (!student) throw new Error('Student not found');
  if (!course) throw new Error('Course not found');

  // Retry on duplicate certificateNumber / verificationCode
  let cert = null;
  let lastErr = null;
  for (let attempt = 0; attempt < 5 && !cert; attempt++) {
    try {
      cert = await Certificate.create({
        student: student._id,
        course: course._id,
        enrollment: enrollment._id,
        studentName: student.name,
        courseTitle: course.title,
        certificateNumber: generateCertificateNumber(),
        verificationCode: generateVerificationCode(),
        issuedBy
      });
    } catch (err) {
      lastErr = err;
      if (err.code !== 11000) throw err;
    }
  }
  if (!cert) {
    throw new Error(`Could not generate a unique certificate: ${lastErr && lastErr.message}`);
  }

  // Reflect on the enrollment
  enrollment.certificateIssued = true;
  if (enrollment.status !== 'completed') {
    enrollment.status = 'completed';
    enrollment.completedAt = enrollment.completedAt || new Date();
  }
  await enrollment.save();

  // Fire-and-forget email
  if (sendEmail) {
    try {
      const tpl = certificateIssuedEmail({ user: student, certificate: cert, course });
      sendEmailAsync({ to: student.email, ...tpl });
    } catch (e) {
      console.error('certificateIssuedEmail template failed:', e.message);
    }
  }

  return { certificate: cert, created: true };
};

module.exports = { issueCertificateForEnrollment };
