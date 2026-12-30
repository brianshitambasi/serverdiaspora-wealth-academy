const express = require('express');
const router = express.Router();

const {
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
} = require('../controllers/studentController');

const { listMyCertificates, getMyCertificate } = require('../controllers/studentCertificateController');
const { protect } = require('../middleware/authMiddleware');
const { profileUpdateValidators } = require('../middleware/studentValidators');
const { uploadAvatar } = require('../middleware/uploadMiddleware');
const validate = require('../middleware/validate');

router.use(protect);

router.get('/dashboard', getDashboard);
router.get('/courses', getMyCourses);
router.get('/courses/:courseId', getCourseContent);
router.post('/lessons/:lessonId/complete', markLessonComplete);
router.get('/progress', getProgress);
router.get('/live-classes', getLiveClasses);
router.get('/announcements', getAnnouncements);

// Profile
router.get('/profile', getProfile);
router.put('/profile', profileUpdateValidators, validate, updateProfile);
router.post('/profile/avatar', uploadAvatar, uploadProfileAvatar);

// Certificates
router.get('/certificates', listMyCertificates);
router.get('/certificates/:id', getMyCertificate);

module.exports = router;
