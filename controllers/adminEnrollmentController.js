const mongoose = require('mongoose');
const Enrollment = require('../models/Enrollment');
const User = require('../models/User');
const Course = require('../models/Course');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/admin/enrollments?student=&course=&status=&page=&limit=
const listEnrollments = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));

  const filter = {};
  if (req.query.student && mongoose.Types.ObjectId.isValid(req.query.student)) {
    filter.student = req.query.student;
  }
  if (req.query.course && mongoose.Types.ObjectId.isValid(req.query.course)) {
    filter.course = req.query.course;
  }
  if (req.query.status) filter.status = req.query.status;

  const [items, total] = await Promise.all([
    Enrollment.find(filter)
      .populate('student', 'name email phone')
      .populate('course', 'title code price')
      .sort({ enrolledAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Enrollment.countDocuments(filter)
  ]);

  res.status(200).json({
    success: true,
    page,
    limit,
    total,
    count: items.length,
    enrollments: items
  });
});

// POST /api/admin/enrollments  body: { studentId, courseId }
const manualEnroll = asyncHandler(async (req, res) => {
  const { studentId, courseId } = req.body;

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

  const existing = await Enrollment.findOne({
    student: student._id,
    course: course._id
  });
  if (existing && !['cancelled'].includes(existing.status)) {
    res.status(409);
    throw new Error(`Student is already enrolled (status: ${existing.status})`);
  }

  let enrollment;
  if (existing) {
    existing.status = 'active';
    existing.enrolledAt = new Date();
    existing.completedAt = undefined;
    await existing.save();
    enrollment = existing;
  } else {
    enrollment = await Enrollment.create({
      student: student._id,
      course: course._id,
      status: 'active',
      enrolledAt: new Date()
    });
  }

  res.status(201).json({
    success: true,
    message: 'Enrollment created (manual)',
    enrollment
  });
});

// DELETE /api/admin/enrollments/:id
const revokeEnrollment = asyncHandler(async (req, res) => {
  const enrollment = await Enrollment.findById(req.params.id);
  if (!enrollment) {
    res.status(404);
    throw new Error('Enrollment not found');
  }
  await enrollment.deleteOne();
  res.status(200).json({ success: true, message: 'Enrollment revoked' });
});

module.exports = { listEnrollments, manualEnroll, revokeEnrollment };
