const express = require('express');
const router = express.Router();

const { register, login, getMe, forgotPassword, resetPassword } = require('../controllers/authController');
const { registerValidators, loginValidators } = require('../middleware/authValidators');
const {
  forgotPasswordValidators,
  resetPasswordValidators
} = require('../middleware/passwordResetValidators');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/authMiddleware');
const { authLimiter } = require('../middleware/rateLimiters');

router.post('/register', authLimiter, registerValidators, validate, register);
router.post('/login', authLimiter, loginValidators, validate, login);
router.get('/me', protect, getMe);

router.post('/forgot-password', authLimiter, forgotPasswordValidators, validate, forgotPassword);
router.post('/reset-password/:token', authLimiter, resetPasswordValidators, validate, resetPassword);

module.exports = router;
