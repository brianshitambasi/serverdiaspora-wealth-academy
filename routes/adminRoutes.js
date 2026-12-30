const express = require('express');
const router = express.Router();

const { protect, adminOnly } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const {
  courseValidators, courseUpdateValidators,
  moduleValidators, moduleUpdateValidators,
  lessonValidators, lessonUpdateValidators,
  pricingValidators,
  announcementValidators, announcementUpdateValidators,
  liveClassValidators, liveClassUpdateValidators,
  enrollmentValidators,
  studentStatusValidators,
  certificateIssueValidators,
  idParam
} = require('../middleware/adminValidators');

const courseCtrl = require('../controllers/adminCourseController');
const pricingCtrl = require('../controllers/adminPricingController');
const userCtrl = require('../controllers/adminUserController');
const enrollmentCtrl = require('../controllers/adminEnrollmentController');
const announcementCtrl = require('../controllers/adminAnnouncementController');
const liveClassCtrl = require('../controllers/adminLiveClassController');
const certificateCtrl = require('../controllers/adminCertificateController');
const analyticsCtrl = require('../controllers/adminAnalyticsController');
const offerCtrl = require('../controllers/adminOfferController');
const paymentCtrl = require('../controllers/paymentController');

router.use(protect, adminOnly);

// ---------- Courses ----------
router.get('/courses', courseCtrl.listCourses);
router.post('/courses', courseValidators, validate, courseCtrl.createCourse);
router.get('/courses/:id', idParam('id'), validate, courseCtrl.getCourse);
router.put('/courses/:id', idParam('id'), courseUpdateValidators, validate, courseCtrl.updateCourse);
router.patch('/courses/:id/publish', idParam('id'), validate, courseCtrl.toggleCoursePublish);
router.delete('/courses/:id', idParam('id'), validate, courseCtrl.deleteCourse);

// ---------- Modules ----------
router.post('/courses/:courseId/modules',
  idParam('courseId'), moduleValidators, validate, courseCtrl.createModule);
router.put('/modules/:id',
  idParam('id'), moduleUpdateValidators, validate, courseCtrl.updateModule);
router.patch('/modules/:id/publish',
  idParam('id'), validate, courseCtrl.toggleModulePublish);
router.delete('/modules/:id',
  idParam('id'), validate, courseCtrl.deleteModule);

// ---------- Lessons ----------
router.post('/modules/:moduleId/lessons',
  idParam('moduleId'), lessonValidators, validate, courseCtrl.createLesson);
router.put('/lessons/:id',
  idParam('id'), lessonUpdateValidators, validate, courseCtrl.updateLesson);
router.patch('/lessons/:id/publish',
  idParam('id'), validate, courseCtrl.toggleLessonPublish);
router.delete('/lessons/:id',
  idParam('id'), validate, courseCtrl.deleteLesson);

// ---------- Pricing ----------
router.get('/pricing', pricingCtrl.listPricing);
router.put('/pricing/:planCode', pricingValidators, validate, pricingCtrl.updatePricing);
router.post('/pricing/seed-defaults', pricingCtrl.seedDefaultPricing);

// ---------- Students ----------
router.get('/students', userCtrl.listStudents);
router.get('/students/:id', idParam('id'), validate, userCtrl.getStudent);
router.patch('/students/:id/status',
  idParam('id'), studentStatusValidators, validate, userCtrl.updateStudentStatus);

// ---------- Enrollments ----------
router.get('/enrollments', enrollmentCtrl.listEnrollments);
router.post('/enrollments',
  enrollmentValidators, validate, enrollmentCtrl.manualEnroll);
router.delete('/enrollments/:id',
  idParam('id'), validate, enrollmentCtrl.revokeEnrollment);

// ---------- Announcements ----------
router.get('/announcements', announcementCtrl.listAnnouncements);
router.post('/announcements',
  announcementValidators, validate, announcementCtrl.createAnnouncement);
router.get('/announcements/:id',
  idParam('id'), validate, announcementCtrl.getAnnouncement);
router.put('/announcements/:id',
  idParam('id'), announcementUpdateValidators, validate, announcementCtrl.updateAnnouncement);
router.delete('/announcements/:id', idParam('id'), validate, announcementCtrl.deleteAnnouncement);
router.post('/announcements/:id/broadcast', idParam('id'), validate, announcementCtrl.broadcastAnnouncement);

// ---------- Live classes ----------
router.get('/live-classes', liveClassCtrl.listLiveClasses);
router.post('/live-classes',
  liveClassValidators, validate, liveClassCtrl.createLiveClass);
router.get('/live-classes/:id',
  idParam('id'), validate, liveClassCtrl.getLiveClass);
router.put('/live-classes/:id',
  idParam('id'), liveClassUpdateValidators, validate, liveClassCtrl.updateLiveClass);
router.delete('/live-classes/:id',
  idParam('id'), validate, liveClassCtrl.deleteLiveClass);

// ---------- Certificates ----------
router.get('/certificates', certificateCtrl.listCertificates);
router.post('/certificates',
  certificateIssueValidators, validate, certificateCtrl.issueCertificate);

// ---------- Analytics ----------
router.get('/analytics/overview', analyticsCtrl.overview);

// Offer Cards
router.get('/offers', offerCtrl.listOffers);
router.post('/offers', offerCtrl.createOffer);
router.put('/offers/:id', offerCtrl.updateOffer);
router.patch('/offers/:id/toggle', offerCtrl.toggleOffer);
router.delete('/offers/:id', offerCtrl.deleteOffer);

// Payments
router.get('/payments', paymentCtrl.listAllPayments);

module.exports = router;
