require('dotenv').config({ quiet: true });

const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');

const seedAdmin = async () => {
  try {
    await connectDB();

    const name = (process.env.ADMIN_NAME || 'DWA Administrator').trim();
    const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const phone = (process.env.ADMIN_PHONE || '+254700000000').trim();
    const password = process.env.ADMIN_PASSWORD || '';
    const resetPassword = process.env.ADMIN_RESET_PASSWORD === 'true';

    if (!email || !password) {
      throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD must be set in .env');
    }

    let admin = await User.findOne({ email });

    if (!admin) {
      admin = await User.create({
        name,
        email,
        phone,
        password,
        role: 'admin',
        isActive: true
      });
      console.log(`Admin created: ${admin.email}`);
    } else {
      let changed = false;

      if (admin.role !== 'admin') {
        admin.role = 'admin';
        changed = true;
      }
      if (!admin.isActive) {
        admin.isActive = true;
        changed = true;
      }
      if (resetPassword) {
        admin.password = password; // pre-save hook will hash it
        changed = true;
      }

      if (changed) await admin.save();

      console.log(
        `Admin already exists: ${admin.email} (role ensured: admin${
          resetPassword ? ', password reset' : ''
        })`
      );
    }

    await mongoose.connection.close();
    process.exit(0);
  } catch (err) {
    console.error('Seed admin failed:', err.message);
    try {
      await mongoose.connection.close();
    } catch (_) {}
    process.exit(1);
  }
};

seedAdmin();
