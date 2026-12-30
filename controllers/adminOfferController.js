const OfferCard = require('../models/OfferCard');
const Course = require('../models/Course');
const asyncHandler = require('../utils/asyncHandler');

const listOffers = asyncHandler(async (req, res) => {
  const offers = await OfferCard.find().sort({ order: 1, createdAt: -1 }).populate('course', 'title code price').lean();
  res.status(200).json({ success: true, count: offers.length, offers });
});

const createOffer = asyncHandler(async (req, res) => {
  const b = req.body;
  if (!b.title) { res.status(400); throw new Error('Title is required'); }
  const offer = await OfferCard.create({
    title: b.title.trim(),
    description: b.description || '',
    badge: b.badge || 'Limited Offer',
    targetType: b.targetType || 'general',
    course: b.course || undefined,
    planCode: b.planCode || null,
    originalPrice: Number(b.originalPrice) || 0,
    offerPrice: Number(b.offerPrice) || 0,
    validUntil: b.validUntil ? new Date(b.validUntil) : undefined,
    isActive: b.isActive !== undefined ? !!b.isActive : true,
    order: Number(b.order) || 0,
    createdBy: req.user._id
  });
  res.status(201).json({ success: true, message: 'Offer card created', offer });
});

const updateOffer = asyncHandler(async (req, res) => {
  const offer = await OfferCard.findById(req.params.id);
  if (!offer) { res.status(404); throw new Error('Offer not found'); }
  const b = req.body;
  ['title','description','badge','targetType','planCode'].forEach(k => { if (b[k] !== undefined) offer[k] = b[k]; });
  if (b.course !== undefined) offer.course = b.course || undefined;
  if (b.originalPrice !== undefined) offer.originalPrice = Number(b.originalPrice) || 0;
  if (b.offerPrice !== undefined) offer.offerPrice = Number(b.offerPrice) || 0;
  if (b.validUntil !== undefined) offer.validUntil = b.validUntil ? new Date(b.validUntil) : undefined;
  if (b.isActive !== undefined) offer.isActive = !!b.isActive;
  if (b.order !== undefined) offer.order = Number(b.order) || 0;
  await offer.save();
  res.status(200).json({ success: true, message: 'Offer updated', offer });
});

const toggleOffer = asyncHandler(async (req, res) => {
  const offer = await OfferCard.findById(req.params.id);
  if (!offer) { res.status(404); throw new Error('Offer not found'); }
  offer.isActive = !offer.isActive;
  await offer.save();
  res.status(200).json({ success: true, isActive: offer.isActive });
});

const deleteOffer = asyncHandler(async (req, res) => {
  const offer = await OfferCard.findById(req.params.id);
  if (!offer) { res.status(404); throw new Error('Offer not found'); }
  await offer.deleteOne();
  res.status(200).json({ success: true, message: 'Offer deleted' });
});

module.exports = { listOffers, createOffer, updateOffer, toggleOffer, deleteOffer };
