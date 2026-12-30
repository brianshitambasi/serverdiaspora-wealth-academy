const express = require('express');
const router = express.Router();
const { protect, adminOnly } = require('../middleware/authMiddleware');

/**
 * GET /api/system/protected-ping
 * Requires any valid logged-in user (student or admin).
 */
router.get('/protected-ping', protect, (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Protected route accessible',
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role
    }
  });
});

/**
 * GET /api/system/admin-ping
 * Requires an authenticated admin.
 */
router.get('/admin-ping', protect, adminOnly, (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Admin route accessible',
    admin: req.user.email
  });
});

module.exports = router;
