const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    itemType: {
      type: String,
      enum: ['course', 'membership', 'session'],
      required: true
    },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course'
    },
    planCode: {
      type: String,
      enum: ['individual_session', 'monthly', 'six_month', 'annual', null],
      default: null
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [1, 'Amount must be greater than 0']
    },
    currency: {
      type: String,
      default: 'KES'
    },
    phoneNumber: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true
    },
    paymentMethod: {
      type: String,
      enum: ['mpesa', 'manual', 'international'],
      default: 'mpesa'
    },
    merchantRequestId: {
      type: String,
      index: true
    },
    // Unique only when a real string is present. Partial filter avoids the
    // null/undefined collision that `sparse` can miss on schema drift.
    checkoutRequestId: {
      type: String,
      trim: true
    },
    mpesaReceiptNumber: {
      type: String,
      trim: true
    },
    transactionDate: Date,
    resultCode: Number,
    resultDesc: String,
    callbackPayload: mongoose.Schema.Types.Mixed,
    status: {
      type: String,
      enum: ['initiated', 'pending', 'success', 'failed', 'cancelled'],
      default: 'initiated'
    },
    failureReason: {
      type: String,
      default: ''
    }
  },
  { timestamps: true }
);

paymentSchema.index(
  { checkoutRequestId: 1 },
  {
    unique: true,
    partialFilterExpression: { checkoutRequestId: { $type: 'string' } }
  }
);

paymentSchema.index({ mpesaReceiptNumber: 1 }, { sparse: true });

module.exports = mongoose.model('Payment', paymentSchema);
