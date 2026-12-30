require('dotenv').config({ quiet: true });

const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Course = require('../models/Course');
const Module = require('../models/Module');
const Lesson = require('../models/Lesson');
const PricingConfig = require('../models/PricingConfig');
const slugify = require('../utils/slugify');

const sevenCourses = [
  {
    code: 'DWA-C1',
    title: 'Financial Readiness Before Travelling Abroad',
    shortDescription: 'Prepare your finances, documents, mindset and safety net before leaving Kenya.',
    description: 'A practical pre-departure programme for Kenyans preparing to work abroad. Build an emergency fund, understand migration costs, avoid predatory fees and land ready to earn and save.',
    learningObjectives: [
      'Build a realistic pre-departure budget',
      'Set up an emergency savings buffer',
      'Understand legal remittance channels and avoid scams',
      'Create a financial plan for your first 90 days abroad'
    ],
    duration: '4 weeks', price: 4500, level: 'Beginner', isFlagship: true, order: 1,
    modules: [
      { title: 'Module 1: Pre-Departure Financial Planning', description: 'Foundations before you fly', order: 1,
        lessons: [
          { title: 'Welcome to the Programme', description: 'Orientation and roadmap for your journey abroad', type: 'video', durationMinutes: 12, order: 1, isPreview: true },
          { title: 'Your Pre-Departure Checklist', description: 'Printable financial & document checklist', type: 'pdf', durationMinutes: 8, order: 2, isPreview: true },
          { title: 'Emergency Fund Worksheet', description: 'Calculate your safety-net target', type: 'worksheet', durationMinutes: 15, order: 3 }
        ]
      }
    ]
  },
  {
    code: 'DWA-C2',
    title: 'Money Management for Migrant Workers',
    shortDescription: 'Control your foreign income, plug leaks, and send money home smartly.',
    description: 'Learn how to budget on an irregular or foreign income, track spending across currencies, manage remittances and build discipline while working abroad.',
    learningObjectives: [
      'Budget effectively on a foreign salary',
      'Track spending and eliminate money leaks',
      'Choose cost-effective remittance channels',
      'Coordinate household spending with family back home'
    ],
    duration: '3 weeks', price: 3500, level: 'Beginner', order: 2,
    modules: [
      { title: 'Module 1: Budgeting on a Foreign Income', description: 'Core money systems for migrant workers', order: 1,
        lessons: [
          { title: 'Building Your First Migrant Budget', type: 'video', durationMinutes: 14, order: 1, isPreview: true },
          { title: 'The 50/30/20 Rule Adapted for Migrants', type: 'text', durationMinutes: 6, order: 2,
            content: 'A written guide to adapting the 50/30/20 budgeting rule to foreign income and remittances.' }
        ]
      }
    ]
  },
  {
    code: 'DWA-C3',
    title: 'International Banking and Financial Security',
    shortDescription: 'Open accounts, protect your earnings, and avoid international scams.',
    description: 'Understand international banking, multi-currency accounts, exchange-rate fees and fraud protection strategies tailored for East African migrant workers.',
    learningObjectives: [
      'Compare international and multi-currency account options',
      'Understand FX spreads and transfer fees',
      'Protect accounts and mobile money from fraud',
      'Recognise scams targeting migrant workers'
    ],
    duration: '3 weeks', price: 3500, level: 'Beginner', order: 3,
    modules: [
      { title: 'Module 1: Banking Across Borders', description: 'Accounts, security and fees', order: 1,
        lessons: [
          { title: 'Choosing the Right International Account', type: 'video', durationMinutes: 15, order: 1, isPreview: true }
        ]
      }
    ]
  },
  {
    code: 'DWA-C4',
    title: 'Savings, Investments and Wealth Creation',
    shortDescription: 'Turn foreign income into long-term wealth and diversified assets.',
    description: 'A practical course on savings discipline, investment fundamentals, risk management, and building wealth back home while working abroad.',
    learningObjectives: [
      'Set clear savings and investment targets',
      'Compare treasury bills, MMFs, SACCOs, real estate and equities',
      'Avoid ponzi schemes and unregulated investments',
      'Build a diversified long-term portfolio'
    ],
    duration: '4 weeks', price: 5500, level: 'Intermediate', order: 4,
    modules: [
      { title: 'Module 1: Wealth Mindset & Investment Basics', description: 'Foundations of investing from abroad', order: 1,
        lessons: [
          { title: 'Why Wealth Matters & Compounding Basics', type: 'video', durationMinutes: 15, order: 1, isPreview: true }
        ]
      }
    ]
  },
  {
    code: 'DWA-C5',
    title: 'Entrepreneurship and Business Development',
    shortDescription: 'Launch and grow a business back home while working abroad.',
    description: 'Learn how to evaluate business ideas, structure partnerships, manage remote operations and avoid common startup pitfalls in Kenya and East Africa.',
    learningObjectives: [
      'Validate business ideas before investing',
      'Structure and register a business properly',
      'Manage remote partners and employees',
      'Avoid common business failure traps'
    ],
    duration: '4 weeks', price: 6000, level: 'Intermediate', order: 5,
    modules: [
      { title: 'Module 1: From Idea to Validated Business', order: 1,
        lessons: [
          { title: 'Evaluating Business Ideas Back Home', type: 'video', durationMinutes: 16, order: 1, isPreview: true }
        ]
      }
    ]
  },
  {
    code: 'DWA-C6',
    title: 'Financial Planning for Returning Migrants',
    shortDescription: 'Prepare for a smooth, prosperous return and reintegration.',
    description: 'Plan your exit from abroad with confidence: retirement/return capital, housing, business transition, healthcare and sustaining income after returning.',
    learningObjectives: [
      'Calculate your return capital target',
      'Plan housing and business reinvestment',
      'Avoid lifestyle inflation after returning',
      'Build sustainable income streams back home'
    ],
    duration: '3 weeks', price: 5000, level: 'Intermediate', order: 6,
    modules: [
      { title: 'Module 1: Planning Your Return Roadmap', order: 1,
        lessons: [
          { title: 'The Returning Migrant Financial Roadmap', type: 'video', durationMinutes: 14, order: 1, isPreview: true }
        ]
      }
    ]
  },
  {
    code: 'DWA-C7',
    title: 'Family Financial Education and Wealth Preservation',
    shortDescription: 'Align your family, protect your legacy, and preserve wealth across generations.',
    description: 'Helps migrant workers and their families communicate about money, set collective goals, protect assets and avoid financial conflict.',
    learningObjectives: [
      'Set family financial rules and boundaries',
      'Communicate about remittances without conflict',
      'Protect assets through insurance, wills and trusts',
      'Preserve wealth across generations'
    ],
    duration: '3 weeks', price: 4000, level: 'Beginner', order: 7,
    modules: [
      { title: 'Module 1: Family Money Alignment', order: 1,
        lessons: [
          { title: 'Aligning Family Expectations & Remittances', type: 'video', durationMinutes: 13, order: 1, isPreview: true }
        ]
      }
    ]
  }
];

const defaultPricing = [
  { planCode: 'individual_session', name: 'Individual Training Session', price: 850, currency: 'KES', durationDays: 1, description: 'One live training session with practical takeaways', features: ['One live session', 'Session recording', 'Q&A access'], order: 1, isActive: true },
  { planCode: 'monthly', name: 'Monthly Membership', price: 3000, currency: 'KES', durationDays: 30, description: 'Full portal access for 30 days', features: ['All courses', 'Live classes', 'WhatsApp community'], order: 2, isActive: true },
  { planCode: 'six_month', name: 'Six-Month Membership', price: 16500, currency: 'KES', durationDays: 180, description: 'Full portal access for 6 months', features: ['All courses', 'Live classes', 'WhatsApp community', 'Priority support'], order: 3, isActive: true },
  ];

(async () => {
  try {
    await connectDB({ silent: true });
    const admin = await User.findOne({ role: 'admin' }).select('_id');
    let created = 0, updated = 0;

    for (const c of sevenCourses) {
      const slug = slugify(c.title);
      const existing = await Course.findOne({ code: c.code });
      const fields = {
        title: c.title, slug, code: c.code,
        shortDescription: c.shortDescription, description: c.description,
        learningObjectives: c.learningObjectives, duration: c.duration,
        price: c.price, currency: 'KES', level: c.level,
        isFlagship: !!c.isFlagship, isPublished: true, order: c.order,
        createdBy: admin ? admin._id : undefined
      };

      let course;
      if (existing) { course = await Course.findByIdAndUpdate(existing._id, fields, { new: true }); updated++; }
      else { course = await Course.create(fields); created++; }

      const moduleCount = await Module.countDocuments({ course: course._id });
      if (moduleCount === 0 && Array.isArray(c.modules)) {
        for (const m of c.modules) {
          const mod = await Module.create({ course: course._id, title: m.title, description: m.description, order: m.order || 1, isPublished: true });
          for (const l of m.lessons || []) {
            await Lesson.create({
              course: course._id, module: mod._id, title: l.title,
              description: l.description || '', type: l.type || 'video',
              content: l.content || '', durationMinutes: l.durationMinutes || 0,
              order: l.order || 1, isPreview: !!l.isPreview, isPublished: true
            });
          }
        }
      }
      console.log(`✓ ${course.code} — ${course.title}`);
    }

    let pricingCreated = 0;
    for (const p of defaultPricing) {
      const exists = await PricingConfig.findOne({ planCode: p.planCode });
      if (!exists) { await PricingConfig.create(p); pricingCreated++; }
    }

    console.log(`\nCourses: created=${created}, updated=${updated}`);
    console.log(`Pricing plans created: ${pricingCreated}`);

    await mongoose.connection.close();
    process.exit(0);
  } catch (err) {
    console.error('seedSevenCourses failed:', err.message);
    try { await mongoose.connection.close(); } catch (_) {}
    process.exit(1);
  }
})();
