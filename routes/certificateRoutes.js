const express = require('express');
const router = express.Router();

const { verifyCertificate } = require('../controllers/publicCertificateController');
const { verifyLimiter } = require('../middleware/rateLimiters');

// Public verification — no auth, tighter rate limit
router.get('/verify/:verificationCode', verifyLimiter, verifyCertificate);

module.exports = router;
