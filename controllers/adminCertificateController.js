const Certificate = require('../models/Certificate');
const Enrollment = require('../models/Enrollment');
const User = require('../models/User');
const Course = require('../models/Course');
const asyncHandler = require('../utils/asyncHandler');
const {
  generateCertificateNumber,
  generateVerificationCode
} = require('../utils/certificate');

// GET /api/admin/certificates
const listCertificates = asyncHandler(async (req, res) => {
  const certificates = await Certificate.find()
    .sort({ issuedAt: -1 })
    .populate('student', 'name email')
    .populate('course', 'title code')
    .lean();

  res.status(200).json({
    success: true,
    count: certificates.length,
    certificates
  });
});

// POST /api/admin/certificates  body: { studentId, courseId, force? }
const issueCertificate = asyncHandler(async (req, res) => {
  const { studentId, courseId, force } = req.body;

  const [student, course] = await Promise.all([
    User.findOne({ _id: studentId, role: 'student' }),
    Course.findById(courseId)
  ]);
  if (!student) {
    res.status(404);
    throw new Error('Student not found');
  }
  if (!course) {
    res.status(404);
    throw new Error('Course not found');
  }

  const enrollment = await Enrollment.findOne({ student: student._id, course: course._id });
  if (!enrollment) {
    res.status(400);
    throw new Error('Student is not enrolled in this course');
  }

  const already = await Certificate.findOne({
    student: student._id,
    course: course._id
  });
  if (already) {
    res.status(409);
    throw new Error('Certificate already issued for this student/course');
  }

  if (enrollment.status !== 'completed' && !force) {
    res.status(400);
    throw new Error(
      'Enrollment is not completed. Pass force=true to issue manually.'
    );
  }

  let cert = null;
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
        issuedBy: req.user._id
      });
    } catch (err) {
      if (err.code !== 11000) throw err;
    }
  }
  if (!cert) {
    res.status(500);
    throw new Error('Could not generate a unique certificate. Please retry.');
  }

  enrollment.certificateIssued = true;
  if (enrollment.status !== 'completed') {
    enrollment.status = 'completed';
    enrollment.completedAt = enrollment.completedAt || new Date();
  }
  await enrollment.save();

  res.status(201).json({
    success: true,
    message: 'Certificate issued',
    certificate: cert
  });
});

module.exports = { listCertificates, issueCertificate };
