require('dotenv').config({ quiet: true });

const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Enrollment = require('../models/Enrollment');
const Certificate = require('../models/Certificate');
const Payment = require('../models/Payment');

/**
 * Usage:
 *   node scripts/deleteStudents.js
 *     → deletes ALL users with role='student' and their enrollments/certificates/payments
 *
 * Optional: keep one email
 *   KEEP=student.demo@example.com node scripts/deleteStudents.js
 */
(async () => {
  try {
    await connectDB({ silent: true });

    const keepEmail = (process.env.KEEP || '').trim().toLowerCase();

    const filter = { role: 'student' };
    if (keepEmail) filter.email = { $ne: keepEmail };

    const students = await User.find(filter).select('_id name email').lean();
    console.log(`Found ${students.length} student account(s) to delete${keepEmail ? ` (keeping ${keepEmail})` : ''}:`);
    students.forEach((s) => console.log(`  - ${s.email} (${s.name})`));

    if (students.length === 0) {
      console.log('Nothing to delete.');
      await mongoose.connection.close();
      process.exit(0);
    }

    const ids = students.map((s) => s._id);

    const [enrRes, certRes, payRes] = await Promise.all([
      Enrollment.deleteMany({ student: { $in: ids } }),
      Certificate.deleteMany({ student: { $in: ids } }),
      Payment.deleteMany({ user: { $in: ids } })
    ]);

    const userRes = await User.deleteMany({ _id: { $in: ids } });

    console.log(`\nDeleted:`);
    console.log(`  Students:      ${userRes.deletedCount}`);
    console.log(`  Enrollments:   ${enrRes.deletedCount}`);
    console.log(`  Certificates:  ${certRes.deletedCount}`);
    console.log(`  Payments:      ${payRes.deletedCount}`);

    await mongoose.connection.close();
    process.exit(0);
  } catch (err) {
    console.error('deleteStudents failed:', err.message);
    try { await mongoose.connection.close(); } catch (_) {}
    process.exit(1);
  }
})();
