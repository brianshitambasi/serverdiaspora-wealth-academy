const Course = require('../models/Course');
const Module = require('../models/Module');
const Lesson = require('../models/Lesson');
const PricingConfig = require('../models/PricingConfig');
const OfferCard = require('../models/OfferCard');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/public/courses
const getPublicCourses = asyncHandler(async (req, res) => {
  const courses = await Course.find({ isPublished: true })
    .sort({ order: 1, createdAt: 1 })
    .select(
      'title slug code shortDescription description learningObjectives duration price currency level thumbnailUrl isFlagship order offerPrice offerLabel isOfferActive'
    )
    .lean();

  res.status(200).json({ success: true, count: courses.length, courses });
});

// GET /api/public/courses/:slug
const getPublicCourseBySlug = asyncHandler(async (req, res) => {
  const { slug } = req.params;

  const course = await Course.findOne({ slug, isPublished: true }).lean();
  if (!course) {
    res.status(404);
    throw new Error('Course not found');
  }

  const modules = await Module.find({ course: course._id, isPublished: true })
    .sort({ order: 1, createdAt: 1 })
    .lean();

  const lessons = await Lesson.find({ course: course._id, isPublished: true })
    .sort({ order: 1, createdAt: 1 })
    .lean();

  const lessonsByModule = new Map();
  lessons.forEach((l) => {
    const key = String(l.module);
    if (!lessonsByModule.has(key)) lessonsByModule.set(key, []);
    lessonsByModule.get(key).push({
      _id: l._id,
      title: l.title,
      description: l.description,
      type: l.type,
      durationMinutes: l.durationMinutes,
      order: l.order,
      isPreview: !!l.isPreview,
      videoUrl: l.isPreview ? l.videoUrl : '',
      resourceUrl: l.isPreview ? l.resourceUrl : '',
      content: l.isPreview ? l.content : ''
    });
  });

  const shapedModules = modules.map((m) => ({
    _id: m._id,
    title: m.title,
    description: m.description,
    order: m.order,
    lessons: lessonsByModule.get(String(m._id)) || []
  }));

  res.status(200).json({ success: true, course, modules: shapedModules });
});

// GET /api/public/pricing
const getPublicPricing = asyncHandler(async (req, res) => {
  const plans = await PricingConfig.find({ isActive: true })
    .sort({ order: 1 })
    .lean();

  res.status(200).json({ success: true, count: plans.length, plans });
});

// GET /api/public/offers
const getPublicOffers = asyncHandler(async (req, res) => {
  const now = new Date();

  const offers = await OfferCard.find({
    isActive: true,
    $or: [
      { validUntil: { $exists: false } },
      { validUntil: null },
      { validUntil: { $gte: now } }
    ]
  })
    .sort({ order: 1, createdAt: -1 })
    .populate('course', 'title code slug price offerPrice')
    .lean();

  res.status(200).json({ success: true, count: offers.length, offers });
});

// POST /api/public/contact
const submitContactMessage = asyncHandler(async (req, res) => {
  const { name, email, phone, subject, message } = req.body || {};
  if (!name || !email || !message) {
    res.status(400);
    throw new Error('Name, email and message are required');
  }

  const { sendEmailAsync } = require('../services/emailService');
  const to =
    process.env.CONTACT_INBOX ||
    process.env.ADMIN_EMAIL ||
    process.env.EMAIL_FROM ||
    '';

  if (to) {
    sendEmailAsync({
      to,
      subject: `Contact form: ${subject || 'Website enquiry'}`,
      text: `From: ${name} <${email}> ${phone ? '(' + phone + ')' : ''}\n\n${message}`,
      html: `<p><strong>From:</strong> ${name} &lt;${email}&gt; ${
        phone ? '(' + phone + ')' : ''
      }</p><p>${String(message).replace(/</g, '&lt;')}</p>`
    });
  }

  res.status(200).json({
    success: true,
    message: 'Thank you — your message has been received. We will reply shortly.'
  });
});

module.exports = {
  getPublicCourses,
  getPublicCourseBySlug,
  getPublicPricing,
  getPublicOffers,
  submitContactMessage
};
