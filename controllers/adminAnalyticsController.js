const User = require('../models/User');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const Payment = require('../models/Payment');
const Certificate = require('../models/Certificate');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/admin/analytics/overview
const overview = asyncHandler(async (req, res) => {
  const [
    totalStudents,
    activeStudents,
    totalCourses,
    publishedCourses,
    totalEnrollments,
    activeEnrollments,
    completedEnrollments,
    totalCertificates
  ] = await Promise.all([
    User.countDocuments({ role: 'student' }),
    User.countDocuments({ role: 'student', isActive: true }),
    Course.countDocuments(),
    Course.countDocuments({ isPublished: true }),
    Enrollment.countDocuments(),
    Enrollment.countDocuments({ status: 'active' }),
    Enrollment.countDocuments({ status: 'completed' }),
    Certificate.countDocuments()
  ]);

  const revenueAgg = await Payment.aggregate([
    { $match: { status: 'success' } },
    { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } }
  ]);
  const revenue = revenueAgg[0] ? revenueAgg[0].total : 0;
  const paidTransactions = revenueAgg[0] ? revenueAgg[0].count : 0;

  const [recentStudents, recentEnrollments, recentPayments] = await Promise.all([
    User.find({ role: 'student' })
      .select('-password')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
    Enrollment.find()
      .sort({ enrolledAt: -1 })
      .limit(5)
      .populate('student', 'name email')
      .populate('course', 'title code')
      .lean(),
    Payment.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('user', 'name email')
      .populate('course', 'title code')
      .lean()
  ]);

  const topAgg = await Enrollment.aggregate([
    { $group: { _id: '$course', enrollments: { $sum: 1 } } },
    { $sort: { enrollments: -1 } },
    { $limit: 5 }
  ]);
  const topIds = topAgg.map((t) => t._id);
  const topDocs = await Course.find({ _id: { $in: topIds } })
    .select('title code isPublished')
    .lean();
  const docMap = new Map(topDocs.map((c) => [c._id.toString(), c]));
  const topCourses = topAgg.map((t) => ({
    courseId: t._id,
    enrollments: t.enrollments,
    ...(docMap.get(t._id.toString()) || {})
  }));

  res.status(200).json({
    success: true,
    summary: {
      totalStudents,
      activeStudents,
      totalCourses,
      publishedCourses,
      totalEnrollments,
      activeEnrollments,
      completedEnrollments,
      totalCertificates,
      revenue,
      paidTransactions
    },
    recent: {
      students: recentStudents,
      enrollments: recentEnrollments,
      payments: recentPayments
    },
    topCourses
  });
});

module.exports = { overview };
