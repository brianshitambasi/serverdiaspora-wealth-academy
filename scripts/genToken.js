require('dotenv').config({ quiet: true });

const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const generateToken = require('../utils/generateToken');

/**
 * Usage: node scripts/genToken.js <email>
 * Prints ONLY the JWT to stdout — safe for shell capture:
 *   TOKEN=$(node scripts/genToken.js someone@example.com)
 */
(async () => {
  const email = (process.argv[2] || '').trim().toLowerCase();

  if (!email) {
    console.error('Usage: node scripts/genToken.js <email>');
    process.exit(1);
  }

  await connectDB({ silent: true });

  const user = await User.findOne({ email });
  if (!user) {
    console.error(`User not found: ${email}`);
    process.exit(1);
  }

  const token = generateToken(user._id, user.role);
  process.stdout.write(token + '\n');

  await mongoose.connection.close();
  process.exit(0);
})().catch((err) => {
  console.error('genToken failed:', err.message);
  process.exit(1);
});
