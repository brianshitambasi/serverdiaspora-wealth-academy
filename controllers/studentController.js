const mongoose = require('mongoose');
const Enrollment = require('../models/Enrollment');
const Course = require('../models/Course');
const Module = require('../models/Module');
const Lesson = require('../models/Lesson');
const LiveClass = require('../models/LiveClass');
const Announcement = require('../models/Announcement');
const Certificate = require('../models/Certificate');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { issueCertificateForEnrollment } = require('../utils/certificateService');
const { uploadAvatarBuffer, isCloudinaryConfigured } = require('../services/cloudinaryService');

const sanitizeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  country: user.country,
  city: user.city,
  whatsappNumber: user.whatsappNumber,
  avatarUrl: user.avatarUrl,
  bio: user.bio,
  isActive: user.isActive,
  createdAt: user.createdAt
});

/**
 * Helper: get list of course IDs the student is actively enrolled in.
 */
const getEnrolledCourseIds = async (studentId) => {
  const enrollments = await Enrollment.find({
    student: studentId,
    status: { $in: ['active', 'completed'] }
  }).select('course');
  return enrollments.map((e) => e.course);
};

/**
 * Recompute progressPercent for an enrollment against current published lessons.
 * Returns { progressPercent, totalLessons, completedCount }.
 */
const computeProgress = async (enrollment) => {
  const totalLessons = await Lesson.countDocuments({
    course: enrollment.course,
    isPublished: true
  });
  const completedCount = enrollment.completedLessons.length;
  const progressPercent =
    totalLessons === 0
      ? 0
      : Math.min(100, Math.round((completedCount / totalLessons) * 100));
  return { progressPercent, totalLessons, completedCount };
};

// @desc    Student dashboard summary
// @route   GET /api/student/dashboard
// @access  Private (any authenticated user; returns student-scoped data)
const getDashboard = asyncHandler(async (req, res) => {
  const studentId = req.user._id;

  const enrollments = await Enrollment.find({
    student: studentId,
    status: { $in: ['active', 'completed'] }
  });

  const enrolledCourses = enrollments.length;
  const completedCourses = enrollments.filter((e) => e.status === 'completed').length;
  const totalLessonsCompleted = enrollments.reduce(
    (sum, e) => sum + e.completedLessons.length,
    0
  );
  const overallProgressPercent =
    enrollments.length === 0
      ? 0
      : Math.round(
          enrollments.reduce((sum, e) => sum + (e.progressPercent || 0), 0) /
            enrollments.length
        );

  const certificates = await Certificate.countDocuments({ student: studentId });

  const courseIds = enrollments.map((e) => e.course);
  const now = new Date();

  const upcomingLiveClasses = await LiveClass.countDocuments({
    isPublished: true,
    scheduledAt: { $gte: now },
    $or: [{ course: { $exists: false } }, { course: null }, { course: { $in: courseIds } }]
  });

  const nextLiveClass = await LiveClass.findOne({
    isPublished: true,
    scheduledAt: { $gte: now },
    $or: [{ course: { $exists: false } }, { course: null }, { course: { $in: courseIds } }]
  })
    .sort({ scheduledAt: 1 })
    .populate('course', 'title code');

  const announcementsFilter = {
    $or: [
      { audience: 'all' },
      { audience: 'students' },
      { audience: 'course', course: { $in: courseIds } }
    ]
  };

  const recentAnnouncements = await Announcement.find(announcementsFilter)
    .sort({ isPinned: -1, publishedAt: -1 })
    .limit(3)
    .populate('course', 'title code');

  res.status(200).json({
    success: true,
    summary: {
      enrolledCourses,
      completedCourses,
      totalLessonsCompleted,
      overallProgressPercent,
      certificates,
      upcomingLiveClasses
    },
    nextLiveClass: nextLiveClass || null,
    recentAnnouncements
  });
});

// @desc    My courses (enrollments with course info + progress)
// @route   GET /api/student/courses
// @access  Private
const getMyCourses = asyncHandler(async (req, res) => {
  const enrollments = await Enrollment.find({
    student: req.user._id,
    status: { $in: ['active', 'completed'] }
  })
    .populate({
      path: 'course',
      select: 'title slug code shortDescription duration thumbnailUrl level price currency isFlagship'
    })
    .sort({ enrolledAt: -1 });

  const courseIds = enrollments.map((e) => e.course && e.course._id).filter(Boolean);

  // Lesson counts per course in one aggregation
  const lessonCounts = await Lesson.aggregate([
    { $match: { course: { $in: courseIds }, isPublished: true } },
    { $group: { _id: '$course', total: { $sum: 1 } } }
  ]);
  const totalMap = new Map(lessonCounts.map((c) => [c._id.toString(), c.total]));

  const result = enrollments
    .filter((e) => e.course)
    .map((e) => {
      const totalLessons = totalMap.get(e.course._id.toString()) || 0;
      const completedLessons = e.completedLessons.length;
      const progressPercent =
        totalLessons === 0
          ? 0
          : Math.min(100, Math.round((completedLessons / totalLessons) * 100));

      return {
        enrollmentId: e._id,
        course: e.course,
        status: e.status,
        progressPercent,
        completedLessons,
        totalLessons,
        enrolledAt: e.enrolledAt,
        lastAccessedAt: e.lastAccessedAt,
        certificateIssued: e.certificateIssued
      };
    });

  res.status(200).json({
    success: true,
    count: result.length,
    courses: result
  });
});

// @desc    Get full course content for enrolled student
// @route   GET /api/student/courses/:courseId
// @access  Private
const getCourseContent = asyncHandler(async (req, res) => {
  const { courseId } = req.params;

  if (!mongoose.Types.ObjectId.isValid(courseId)) {
    res.status(400);
    throw new Error('Invalid course ID');
  }

  const enrollment = await Enrollment.findOne({
    student: req.user._id,
    course: courseId
  });

  if (!enrollment || ['cancelled', 'pending'].includes(enrollment.status)) {
    res.status(403);
    throw new Error('You are not enrolled in this course');
  }

  const course = await Course.findById(courseId);
  if (!course) {
    res.status(404);
    throw new Error('Course not found');
  }

  const modules = await Module.find({ course: courseId, isPublished: true }).sort({
    order: 1,
    createdAt: 1
  });
  const lessons = await Lesson.find({ course: courseId, isPublished: true }).sort({
    order: 1,
    createdAt: 1
  });

  const lessonsByModule = new Map();
  lessons.forEach((l) => {
    const key = l.module.toString();
    if (!lessonsByModule.has(key)) lessonsByModule.set(key, []);
    lessonsByModule.get(key).push(l);
  });

  const completedSet = new Set(
    enrollment.completedLessons.map((c) => c.lesson.toString())
  );

  const shapedModules = modules.map((m) => ({
    _id: m._id,
    title: m.title,
    description: m.description,
    order: m.order,
    lessons: (lessonsByModule.get(m._id.toString()) || []).map((l) => ({
      _id: l._id,
      title: l.title,
      description: l.description,
      type: l.type,
      durationMinutes: l.durationMinutes,
      order: l.order,
      videoUrl: l.videoUrl,
      vimeoId: l.vimeoId,
      resourceUrl: l.resourceUrl,
      content: l.content,
      isPreview: l.isPreview,
      isCompleted: completedSet.has(l._id.toString())
    }))
  }));

  const { progressPercent, totalLessons, completedCount } =
    await computeProgress(enrollment);

  enrollment.lastAccessedAt = new Date();
  if (progressPercent !== enrollment.progressPercent) {
    enrollment.progressPercent = progressPercent;
  }
  await enrollment.save();

  res.status(200).json({
    success: true,
    course,
    enrollment: {
      enrollmentId: enrollment._id,
      status: enrollment.status,
      progressPercent,
      completedLessons: completedCount,
      totalLessons,
      enrolledAt: enrollment.enrolledAt,
      lastAccessedAt: enrollment.lastAccessedAt
    },
    modules: shapedModules
  });
});

// @desc    Mark a lesson complete
// @route   POST /api/student/lessons/:lessonId/complete
// @access  Private
const markLessonComplete = asyncHandler(async (req, res) => {
  const { lessonId } = req.params;

  if (!mongoose.Types.ObjectId.isValid(lessonId)) {
    res.status(400);
    throw new Error('Invalid lesson ID');
  }

  const lesson = await Lesson.findById(lessonId);
  if (!lesson) {
    res.status(404);
    throw new Error('Lesson not found');
  }

  const enrollment = await Enrollment.findOne({
    student: req.user._id,
    course: lesson.course
  });

  if (!enrollment || ['cancelled', 'pending'].includes(enrollment.status)) {
    res.status(403);
    throw new Error('You are not enrolled in this course');
  }

  const already = enrollment.completedLessons.some(
    (c) => c.lesson.toString() === lessonId
  );

  if (!already) {
    enrollment.completedLessons.push({ lesson: lesson._id, completedAt: new Date() });
  }

  const { progressPercent, totalLessons, completedCount } =
    await computeProgress(enrollment);

  enrollment.progressPercent = progressPercent;
  enrollment.lastAccessedAt = new Date();

  if (progressPercent >= 100 && enrollment.status !== 'completed') {
    enrollment.status = 'completed';
    enrollment.completedAt = new Date();
  } else if (progressPercent < 100 && enrollment.status === 'completed') {
    // Downgrade if a new lesson was added
    enrollment.status = 'active';
    enrollment.completedAt = undefined;
  }

  await enrollment.save();

  // Auto-issue certificate when progress reaches 100% (idempotent)
  if (progressPercent >= 100 && !enrollment.certificateIssued) {
    try {
      await issueCertificateForEnrollment(enrollment._id, { sendEmail: true });
    } catch (e) {
      console.error('Auto certificate issue failed:', e.message);
    }
  }

  res.status(200).json({
    success: true,
    message: already ? 'Lesson already marked complete' : 'Lesson completed',
    progressPercent,
    completedLessons: completedCount,
    totalLessons,
    status: enrollment.status
  });
});

// @desc    Detailed progress per course
// @route   GET /api/student/progress
// @access  Private
const getProgress = asyncHandler(async (req, res) => {
  const enrollments = await Enrollment.find({
    student: req.user._id,
    status: { $in: ['active', 'completed'] }
  })
    .populate('course', 'title code slug')
    .sort({ enrolledAt: -1 });

  const courseIds = enrollments.map((e) => e.course && e.course._id).filter(Boolean);

  const lessonCounts = await Lesson.aggregate([
    { $match: { course: { $in: courseIds }, isPublished: true } },
    { $group: { _id: '$course', total: { $sum: 1 } } }
  ]);
  const totalMap = new Map(lessonCounts.map((c) => [c._id.toString(), c.total]));

  const courses = enrollments
    .filter((e) => e.course)
    .map((e) => {
      const totalLessons = totalMap.get(e.course._id.toString()) || 0;
      const completedLessons = e.completedLessons.length;
      const progressPercent =
        totalLessons === 0
          ? 0
          : Math.min(100, Math.round((completedLessons / totalLessons) * 100));
      return {
        courseId: e.course._id,
        courseTitle: e.course.title,
        courseCode: e.course.code,
        progressPercent,
        completedLessons,
        totalLessons,
        status: e.status,
        certificateIssued: e.certificateIssued,
        enrolledAt: e.enrolledAt,
        completedAt: e.completedAt || null
      };
    });

  res.status(200).json({
    success: true,
    count: courses.length,
    courses
  });
});

// @desc    Live classes visible to the student
// @route   GET /api/student/live-classes
// @access  Private
const getLiveClasses = asyncHandler(async (req, res) => {
  const courseIds = await getEnrolledCourseIds(req.user._id);
  const now = new Date();

  const visibility = {
    isPublished: true,
    $or: [
      { course: { $exists: false } },
      { course: null },
      { course: { $in: courseIds } }
    ]
  };

  const upcoming = await LiveClass.find({
    ...visibility,
    scheduledAt: { $gte: now }
  })
    .sort({ scheduledAt: 1 })
    .populate('course', 'title code');

  const past = await LiveClass.find({
    ...visibility,
    scheduledAt: { $lt: now }
  })
    .sort({ scheduledAt: -1 })
    .limit(20)
    .populate('course', 'title code');

  res.status(200).json({
    success: true,
    upcoming,
    past
  });
});

// @desc    Announcements visible to the student
// @route   GET /api/student/announcements
// @access  Private
const getAnnouncements = asyncHandler(async (req, res) => {
  const courseIds = await getEnrolledCourseIds(req.user._id);

  const filter = {
    $or: [
      { audience: 'all' },
      { audience: 'students' },
      { audience: 'course', course: { $in: courseIds } }
    ]
  };

  const announcements = await Announcement.find(filter)
    .sort({ isPinned: -1, publishedAt: -1 })
    .limit(50)
    .populate('course', 'title code');

  res.status(200).json({
    success: true,
    count: announcements.length,
    announcements
  });
});

// @desc    Get student profile
// @route   GET /api/student/profile
// @access  Private
const getProfile = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    user: sanitizeUser(req.user)
  });
});

// @desc    Update student profile (safe fields only)
// @route   PUT /api/student/profile
// @access  Private
const updateProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  const { name, phone, country, city, whatsappNumber, bio, avatarUrl } = req.body;

  if (name !== undefined) user.name = name.trim();
  if (phone !== undefined) user.phone = phone.trim();
  if (country !== undefined) user.country = country.trim();
  if (city !== undefined) user.city = city.trim();
  if (whatsappNumber !== undefined) user.whatsappNumber = whatsappNumber.trim();
  if (bio !== undefined) user.bio = bio.trim();
  if (avatarUrl !== undefined) user.avatarUrl = avatarUrl.trim();

  await user.save();

  res.status(200).json({
    success: true,
    message: 'Profile updated',
    user: sanitizeUser(user)
  });
});


// @desc    Upload / replace profile photo (Cloudinary)
// @route   POST /api/student/profile/avatar
// @access  Private
const uploadProfileAvatar = asyncHandler(async (req, res) => {
  if (!req.file) {
    res.status(400);
    throw new Error('No image uploaded. Use form field name "avatar".');
  }
  if (!isCloudinaryConfigured()) {
    res.status(503);
    throw new Error(
      'Photo upload is not configured yet. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET to server environment variables.'
    );
  }

  const result = await uploadAvatarBuffer(req.file.buffer, req.user._id);

  const user = await User.findById(req.user._id);
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  user.avatarUrl = result.secure_url;
  await user.save();

  res.status(200).json({
    success: true,
    message: 'Profile photo updated',
    avatarUrl: result.secure_url,
    user: sanitizeUser(user)
  });
});

module.exports = {
  getDashboard,
  getMyCourses,
  getCourseContent,
  markLessonComplete,
  getProgress,
  getLiveClasses,
  getAnnouncements,
  getProfile,
  updateProfile,
  uploadProfileAvatar
};
