require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const connectDB = require('../config/db');

(async () => {
  const [, , kind, value] = process.argv;
  if (!kind || !value) {
    console.error('Usage: node scripts/printId.js <course|lesson> <code|title>');
    process.exit(1);
  }
  await connectDB({ silent: true });

  const Model =
    kind === 'course' ? require('../models/Course') :
    kind === 'lesson' ? require('../models/Lesson') : null;

  if (!Model) {
    console.error('Unknown kind. Use "course" or "lesson".');
    process.exit(1);
  }

  const filter = kind === 'course' ? { code: value } : { title: value };
  const doc = await Model.findOne(filter).select('_id');
  if (!doc) {
    console.error(`${kind} not found: ${value}`);
    process.exit(1);
  }

  process.stdout.write(String(doc._id));
  await mongoose.connection.close();
  process.exit(0);
})().catch((err) => {
  console.error('printId failed:', err.message);
  process.exit(1);
});
