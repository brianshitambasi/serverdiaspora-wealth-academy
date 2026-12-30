require('dotenv').config({ quiet: true });

const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Course = require('../models/Course');

(async () => {
  try {
    await connectDB({ silent: true });

    const list = await Course.find()
      .select('_id code title isPublished')
      .lean();

    console.log(`All courses (${list.length}):`);
    list.forEach((c) => {
      console.log(
        `  ${String(c._id)} | code=${JSON.stringify(c.code)} | title=${JSON.stringify(c.title)} | published=${c.isPublished}`
      );
    });

    const res = await Course.deleteMany({
      $or: [{ code: '' }, { code: null }, { code: { $exists: false } }]
    });
    console.log(`Deleted stray courses: ${res.deletedCount}`);

    const after = await Course.find().select('_id code title').lean();
    console.log(`Remaining courses (${after.length}):`);
    after.forEach((c) => {
      console.log(`  ${String(c._id)} | code=${c.code} | title=${c.title}`);
    });
  } catch (err) {
    console.error('cleanupCourses failed:', err.message);
    process.exitCode = 1;
  } finally {
    try {
      await mongoose.connection.close();
    } catch (_) {}
    process.exit(process.exitCode || 0);
  }
})();
