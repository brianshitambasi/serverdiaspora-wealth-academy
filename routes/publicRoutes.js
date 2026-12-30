const express = require('express');
const router = express.Router();

const {
  getPublicCourses,
  getPublicCourseBySlug,
  getPublicPricing,
  getPublicOffers,
  submitContactMessage
} = require('../controllers/publicController');

router.get('/courses', getPublicCourses);
router.get('/courses/:slug', getPublicCourseBySlug);
router.get('/pricing', getPublicPricing);
router.get('/offers', getPublicOffers);
router.post('/contact', submitContactMessage);

module.exports = router;
