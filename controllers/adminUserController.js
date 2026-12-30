const User = require('../models/User');
const Enrollment = require('../models/Enrollment');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/admin/students?page=&limit=&search=
const listStudents = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const search = (req.query.search || '').trim();

  const filter = { role: 'student' };
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rx = new RegExp(escaped, 'i');
    filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
  }

  const [items, total] = await Promise.all([
    User.find(filter)
      .select('-password')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    User.countDocuments(filter)
  ]);

  const ids = items.map((u) => u._id);
  const enrollAgg = await Enrollment.aggregate([
    { $match: { student: { $in: ids } } },
    { $group: { _id: '$student', total: { $sum: 1 } } }
  ]);
  const enrollMap = new Map(enrollAgg.map((e) => [e._id.toString(), e.total]));

  const students = items.map((u) => ({
    ...u,
    enrollmentCount: enrollMap.get(u._id.toString()) || 0
  }));

  res.status(200).json({
    success: true,
    page,
    limit,
    total,
    count: students.length,
    students
  });
});

// GET /api/admin/students/:id
const getStudent = asyncHandler(async (req, res) => {
  const student = await User.findOne({ _id: req.params.id, role: 'student' }).select('-password');
  if (!student) {
    res.status(404);
    throw new Error('Student not found');
  }

  const enrollments = await Enrollment.find({ student: student._id })
    .populate('course', 'title code price isPublished')
    .sort({ enrolledAt: -1 })
    .lean();

  res.status(200).json({ success: true, student, enrollments });
});

// PATCH /api/admin/students/:id/status  body: { isActive: true|false }
const updateStudentStatus = asyncHandler(async (req, res) => {
  const student = await User.findOne({ _id: req.params.id, role: 'student' });
  if (!student) {
    res.status(404);
    throw new Error('Student not found');
  }
  student.isActive = !!req.body.isActive;
  await student.save();

  res.status(200).json({
    success: true,
    message: student.isActive ? 'Student activated' : 'Student deactivated',
    isActive: student.isActive
  });
});

module.exports = { listStudents, getStudent, updateStudentStatus };
