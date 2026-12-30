const express = require('express');
const router = express.Router();

const { protect } = require('../middleware/authMiddleware');
const { initiatePaymentValidators } = require('../middleware/paymentValidators');
const validate = require('../middleware/validate');
const paymentCtrl = require('../controllers/paymentController');

// NOTE: The Safaricom callback endpoint is mounted DIRECTLY in server.js
// (before the rate limiter) so Safaricom's aggressive retries don't hit
// 429s. Two paths are supported:
//   POST /api/mpesa/callback         (matches your CALLBACK_URL)
//   POST /api/payments/mpesa/callback (internal/backwards-compat)

router.post('/initiate', protect, initiatePaymentValidators, validate, paymentCtrl.initiatePayment);
router.get('/status/:checkoutRequestId', protect, paymentCtrl.getPaymentStatus);
router.get('/', protect, paymentCtrl.listMyPayments);

module.exports = router;
