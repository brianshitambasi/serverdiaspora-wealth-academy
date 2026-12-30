const crypto = require('crypto');
const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const asyncHandler = require('../utils/asyncHandler');
const { sendEmailAsync } = require('../services/emailService');
const { welcomeEmail, passwordResetEmail } = require('../services/emailTemplates');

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

// @desc    Register a new student
// @route   POST /api/auth/register
// @access  Public
const register = asyncHandler(async (req, res) => {
  const { name, email, phone, password, country, city, whatsappNumber } = req.body;
  const normalizedEmail = email.trim().toLowerCase();

  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    res.status(400);
    throw new Error('Email is already registered');
  }

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    phone: phone.trim(),
    password,
    role: 'student',
    country: country ? country.trim() : undefined,
    city: city ? city.trim() : undefined,
    whatsappNumber: whatsappNumber ? whatsappNumber.trim() : undefined
  });

  const token = generateToken(user._id, user.role);

  // Fire-and-forget welcome email
  try {
    const tpl = welcomeEmail(user);
    sendEmailAsync({ to: user.email, ...tpl });
  } catch (e) {
    console.error('welcomeEmail template failed:', e.message);
  }

  res.status(201).json({
    success: true,
    message: 'Registration successful. Welcome to Wealth Financial Empowerment Academy!',
    token,
    user: sanitizeUser(user)
  });
});

// @desc    Login (student or admin)
// @route   POST /api/auth/login
// @access  Public
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const normalizedEmail = email.trim().toLowerCase();

  const user = await User.findOne({ email: normalizedEmail }).select('+password');

  if (!user || !(await user.matchPassword(password))) {
    res.status(401);
    throw new Error('Invalid email or password');
  }

  if (!user.isActive) {
    res.status(403);
    throw new Error('Account is deactivated. Please contact support.');
  }

  const token = generateToken(user._id, user.role);

  res.status(200).json({
    success: true,
    message: 'Login successful',
    token,
    user: sanitizeUser(user)
  });
});

// @desc    Get currently logged-in user
// @route   GET /api/auth/me
// @access  Private
const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({ success: true, user: sanitizeUser(req.user) });
});

// @desc    Request password reset email
// @route   POST /api/auth/forgot-password
// @access  Public
const forgotPassword = asyncHandler(async (req, res) => {
  const email = req.body.email.trim().toLowerCase();
  const user = await User.findOne({ email });

  // Always return 200 — don't leak whether an email exists
  if (!user) {
    return res.status(200).json({
      success: true,
      message: 'If that email is registered, a reset link has been sent.'
    });
  }

  // Generate raw token (sent in email) + store hashed version
  const rawToken = crypto.randomBytes(32).toString('hex');
  const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

  const expiresMinutes = 60;
  user.resetPasswordToken = hashedToken;
  user.resetPasswordExpire = new Date(Date.now() + expiresMinutes * 60 * 1000);
  await user.save({ validateBeforeSave: false });

  const clientUrl = process.env.CLIENT_URL || 'http://localhost:3000';
  const resetUrl = `${clientUrl}/reset-password/${rawToken}`;

  try {
    const tpl = passwordResetEmail({ user, resetUrl, expiresInMinutes: expiresMinutes });
    sendEmailAsync({ to: user.email, ...tpl });
  } catch (e) {
    console.error('passwordResetEmail template failed:', e.message);
  }

  res.status(200).json({
    success: true,
    message: 'If that email is registered, a reset link has been sent.'
  });
});

// @desc    Complete password reset
// @route   POST /api/auth/reset-password/:token
// @access  Public
const resetPassword = asyncHandler(async (req, res) => {
  const { token } = req.params;
  const { password } = req.body;

  if (!token || token.length < 32) {
    res.status(400);
    throw new Error('Invalid or missing reset token');
  }

  const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

  const user = await User.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordExpire: { $gt: new Date() }
  }).select('+password');

  if (!user) {
    res.status(400);
    throw new Error('Reset token is invalid or has expired');
  }

  user.password = password;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpire = undefined;
  await user.save();

  const jwt = generateToken(user._id, user.role);

  res.status(200).json({
    success: true,
    message: 'Password has been reset. You can now log in.',
    token: jwt,
    user: sanitizeUser(user)
  });
});

module.exports = { register, login, getMe, forgotPassword, resetPassword };
