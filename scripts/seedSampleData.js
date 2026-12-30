require('dotenv').config({ quiet: true });

const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Course = require('../models/Course');
const Module = require('../models/Module');
const Lesson = require('../models/Lesson');
const Enrollment = require('../models/Enrollment');
const LiveClass = require('../models/LiveClass');
const Announcement = require('../models/Announcement');

const DEMO_STUDENT_EMAIL = (process.argv[2] || 'student.demo@example.com')
  .trim()
  .toLowerCase();
const DEMO_STUDENT_PASSWORD = 'DemoPass123!';

const coursesData = [
  {
    code: 'DWA-C1',
    title: 'Financial Readiness Before Travelling Abroad',
    slug: 'financial-readiness-before-travelling-abroad',
    shortDescription:
      'Prepare your finances, documents and mindset before leaving Kenya.',
    description:
      'A practical programme for Kenyans preparing to work abroad. Build a financial safety net, avoid scams and land ready.',
    learningObjectives: [
      'Build a pre-departure financial plan',
      'Set up emergency savings',
      'Recognise common financial traps'
    ],
    duration: '4 weeks',
    price: 4500,
    isFlagship: true,
    isPublished: true,
    order: 1,
    modules: [
      {
        title: 'Module 1: Pre-departure Financial Planning',
        description: 'Foundations before you fly',
        order: 1,
        lessons: [
          {
            title: 'Welcome to the Programme',
            description: 'Orientation and what to expect',
            type: 'video',
            durationMinutes: 12,
            order: 1,
            videoUrl: 'https://example.com/video1.mp4'
          },
          {
            title: 'Your Pre-Departure Checklist',
            description: 'A printable checklist',
            type: 'pdf',
            durationMinutes: 8,
            order: 2,
            resourceUrl: 'https://example.com/checklist.pdf'
          },
          {
            title: 'Emergency Fund Worksheet',
            description: 'Set your safety-net target',
            type: 'worksheet',
            durationMinutes: 15,
            order: 3,
            resourceUrl: 'https://example.com/worksheet.pdf'
          }
        ]
      }
    ]
  },
  {
    code: 'DWA-C2',
    title: 'Money Management for Migrant Workers',
    slug: 'money-management-for-migrant-workers',
    shortDescription:
      'Control your income, cut leaks, and send money home smartly.',
    description:
      'Learn how to budget on a foreign income, track spending, and manage remittances without losing momentum.',
    learningObjectives: [
      'Budget with irregular income',
      'Track spending habits',
      'Remit money safely'
    ],
    duration: '3 weeks',
    price: 3500,
    isPublished: true,
    order: 2,
    modules: [
      {
        title: 'Module 1: Budgeting on a Foreign Income',
        order: 1,
        lessons: [
          {
            title: 'Building Your First Budget',
            type: 'video',
            durationMinutes: 14,
            order: 1,
            videoUrl: 'https://example.com/video2.mp4'
          },
          {
            title: 'The 50/30/20 Rule for Migrants',
            type: 'text',
            durationMinutes: 6,
            order: 2,
            content: 'A written explanation of the 50/30/20 rule adapted for migrant workers.'
          }
        ]
      }
    ]
  },
  {
    code: 'DWA-C3',
    title: 'International Banking and Financial Security',
    slug: 'international-banking-and-financial-security',
    shortDescription:
      'Open accounts, protect your money, and avoid international scams.',
    description:
      'Understand international banking options, multi-currency accounts, and how to protect your earnings.',
    learningObjectives: [
      'Compare international account options',
      'Understand FX and transfer fees',
      'Spot scams targeting migrants'
    ],
    duration: '3 weeks',
    price: 3500,
    isPublished: true,
    order: 3,
    modules: [] // no modules — tests empty-state
  }
];

const upsertCourse = async (data, createdBy) => {
  const { modules = [], ...fields } = data;
  const course = await Course.findOneAndUpdate(
    { code: fields.code },
    { $setOnInsert: { ...fields, createdBy } },
    { new: true, upsert: true }
  );

  let moduleCount = 0;
  let lessonCount = 0;

  for (const m of modules) {
    const mod = await Module.findOneAndUpdate(
      { course: course._id, title: m.title },
      { $setOnInsert: { ...m, course: course._id } },
      { new: true, upsert: true }
    );
    moduleCount++;

    for (const l of m.lessons) {
      await Lesson.findOneAndUpdate(
        { course: course._id, module: mod._id, title: l.title },
        { $setOnInsert: { ...l, course: course._id, module: mod._id } },
        { new: true, upsert: true }
      );
      lessonCount++;
    }
  }
  return { course, moduleCount, lessonCount };
};

(async () => {
  try {
    await connectDB({ silent: true });

    const admin = await User.findOne({ role: 'admin' }).select('_id');

    // Courses
    const courses = [];
    for (const c of coursesData) {
      const r = await upsertCourse(c, admin ? admin._id : undefined);
      courses.push(r.course);
      console.log(
        `Course ${r.course.code}: ${r.course.title} (modules: ${r.moduleCount}, lessons: ${r.lessonCount})`
      );
    }

    // Demo student
    let student = await User.findOne({ email: DEMO_STUDENT_EMAIL });
    if (!student) {
      student = await User.create({
        name: 'Demo Student',
        email: DEMO_STUDENT_EMAIL,
        phone: '+254700000001',
        password: DEMO_STUDENT_PASSWORD,
        role: 'student',
        country: 'Saudi Arabia',
        city: 'Riyadh'
      });
      console.log(`Demo student created: ${student.email}`);
    } else {
      console.log(`Demo student exists: ${student.email}`);
    }

    // Enroll demo student in DWA-C1 only
    const c1 = courses.find((c) => c.code === 'DWA-C1');
    if (c1) {
      const e = await Enrollment.findOneAndUpdate(
        { student: student._id, course: c1._id },
        { $setOnInsert: { status: 'active' } },
        { new: true, upsert: true }
      );
      console.log(`Enrollment ensured for ${student.email} → ${c1.code}`);
    }

    // Live classes
    const now = Date.now();
    const liveSeeds = [
      {
        title: 'Monthly Q&A: Managing Your First Paycheck Abroad',
        description: 'Bring your questions, leave with a plan.',
        course: c1 ? c1._id : undefined,
        scheduledAt: new Date(now + 3 * 24 * 60 * 60 * 1000),
        durationMinutes: 90,
        meetingUrl: 'https://zoom.example.com/meeting1',
        isPublished: true
      },
      {
        title: 'Open Office Hours with Paul Baraza',
        description: 'Open to all students.',
        scheduledAt: new Date(now + 10 * 24 * 60 * 60 * 1000),
        durationMinutes: 60,
        meetingUrl: 'https://zoom.example.com/meeting2',
        isPublished: true
      }
    ];

    for (const lc of liveSeeds) {
      await LiveClass.findOneAndUpdate(
        { title: lc.title },
        { $setOnInsert: { ...lc, createdBy: admin ? admin._id : undefined } },
        { new: true, upsert: true }
      );
    }
    console.log(`Live classes ensured: ${liveSeeds.length}`);

    // Announcements
    const annSeeds = [
      {
        title: 'Welcome to Wealth Financial Empowerment Academy',
        content:
          'We are delighted to have you join. Start with your first course and reach out any time.',
        audience: 'all',
        isPinned: true
      },
      {
        title: 'New live session schedule released',
        content:
          'Check the Live Classes section in your portal for the upcoming session dates.',
        audience: 'students',
        isPinned: false
      }
    ];

    for (const a of annSeeds) {
      await Announcement.findOneAndUpdate(
        { title: a.title },
        { $setOnInsert: { ...a, createdBy: admin ? admin._id : undefined } },
        { new: true, upsert: true }
      );
    }
    console.log(`Announcements ensured: ${annSeeds.length}`);

    console.log('\n--- Demo login credentials ---');
    console.log(`Email:    ${DEMO_STUDENT_EMAIL}`);
    console.log(`Password: ${DEMO_STUDENT_PASSWORD}`);

    await mongoose.connection.close();
    process.exit(0);
  } catch (err) {
    console.error('Seed sample failed:', err.message);
    try {
      await mongoose.connection.close();
    } catch (_) {}
    process.exit(1);
  }
})();
