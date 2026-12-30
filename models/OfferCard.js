const mongoose = require('mongoose');

const offerCardSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    badge: { type: String, default: 'Limited Offer' },
    targetType: { type: String, enum: ['course', 'membership', 'general'], default: 'general' },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course' },
    planCode: { type: String, enum: ['individual_session', 'monthly', 'six_month', null], default: null },
    originalPrice: { type: Number, default: 0 },
    offerPrice: { type: Number, default: 0 },
    validUntil: { type: Date },
    isActive: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('OfferCard', offerCardSchema);
