const PricingConfig = require('../models/PricingConfig');
const asyncHandler = require('../utils/asyncHandler');

const DEFAULT_PLANS = [
  {
    planCode: 'individual_session',
    name: 'Individual Training Session',
    price: 850,
    currency: 'KES',
    durationDays: 1,
    description: 'One live training session',
    features: ['One live session', 'Session recording', 'Q&A'],
    order: 1,
    isActive: true
  },
  {
    planCode: 'monthly',
    name: 'Monthly Membership',
    price: 3000,
    currency: 'KES',
    durationDays: 30,
    description: 'Full portal access for 30 days',
    features: ['All courses', 'Live classes', 'Community'],
    order: 2,
    isActive: true
  },
  {
    planCode: 'six_month',
    name: 'Six-Month Membership',
    price: 16500,
    currency: 'KES',
    durationDays: 180,
    description: 'Full portal access for 6 months',
    features: ['All courses', 'Live classes', 'Community', 'Priority support'],
    order: 3,
    isActive: true
  },
  
];

// GET /api/admin/pricing
const listPricing = asyncHandler(async (req, res) => {
  const plans = await PricingConfig.find().sort({ order: 1 });
  res.status(200).json({ success: true, count: plans.length, plans });
});

// PUT /api/admin/pricing/:planCode
const updatePricing = asyncHandler(async (req, res) => {
  const { planCode } = req.params;
  const plan = await PricingConfig.findOne({ planCode });
  if (!plan) {
    res.status(404);
    throw new Error(`Pricing plan '${planCode}' not found. Seed defaults first.`);
  }

  const b = req.body;
  if (b.name !== undefined) plan.name = b.name;
  if (b.price !== undefined) plan.price = Number(b.price);
  if (b.durationDays !== undefined) plan.durationDays = Number(b.durationDays);
  if (b.description !== undefined) plan.description = b.description;
  if (b.features !== undefined) plan.features = b.features;
  if (b.isActive !== undefined) plan.isActive = !!b.isActive;
  if (b.order !== undefined) plan.order = Number(b.order);

  await plan.save();
  res.status(200).json({ success: true, message: 'Pricing updated', plan });
});

// POST /api/admin/pricing/seed-defaults
const seedDefaultPricing = asyncHandler(async (req, res) => {
  let created = 0;
  for (const p of DEFAULT_PLANS) {
    const exists = await PricingConfig.findOne({ planCode: p.planCode });
    if (!exists) {
      await PricingConfig.create(p);
      created++;
    }
  }
  const plans = await PricingConfig.find().sort({ order: 1 });
  res.status(200).json({
    success: true,
    message: `Seeded ${created} new plan(s)`,
    created,
    plans
  });
});

module.exports = { listPricing, updatePricing, seedDefaultPricing };
