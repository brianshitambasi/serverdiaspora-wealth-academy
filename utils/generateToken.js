const jwt = require('jsonwebtoken');

/**
 * Sign a JWT for a user.
 * @param {string|object} userId - Mongo _id of the user
 * @param {string} role - 'student' | 'admin'
 * @returns {string} signed JWT
 */
const generateToken = (userId, role) => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not defined in environment variables');
  }

  return jwt.sign(
    { id: userId, role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

module.exports = generateToken;
