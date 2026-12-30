const { rateLimit } = require('express-rate-limit');

const isProd = process.env.NODE_ENV === 'production';

// Strict limiter for login/register endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: isProd ? 10 : 100,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again in 15 minutes.'
  }
});

// General API limiter
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: isProd ? 300 : 1000,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests. Please try again later.'
  }
});


// Public certificate verification — unauthenticated, so tighter
const verifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: isProd ? 60 : 200,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many verification requests. Please try again later.'
  }
});

module.exports = { authLimiter, apiLimiter, verifyLimiter };
