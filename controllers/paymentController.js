const Payment = require('../models/Payment');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const PricingConfig = require('../models/PricingConfig');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const mpesaService = require('../services/mpesaService');
const { enrollStudentInCourse, activateMembership } = require('../utils/enrollmentService');
const { normalizeKenyanPhone } = require('../utils/phoneUtils');
const { sendEmailAsync } = require('../services/emailService');
const { paymentReceiptEmail, enrollmentConfirmationEmail } = require('../services/emailTemplates');

const parseMpesaDate = (mpesaDate) => {
  const s = String(mpesaDate);
  if (s.length !== 14) return new Date();
  return new Date(
    `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` +
      `T${s.slice(8, 10)}:${s.slice(10, 12)}:${s.slice(12, 14)}+03:00`
  );
};

// POST /api/payments/initiate
const initiatePayment = asyncHandler(async (req, res) => {
  const { itemType, courseId, planCode, phoneNumber } = req.body;
  const userId = req.user._id;

  const normalizedPhone = normalizeKenyanPhone(phoneNumber);
  if (!normalizedPhone) {
    res.status(400);
    throw new Error('Invalid Kenyan phone number');
  }

  let amount, accountReference, transactionDesc;
  let course = null;
  let resolvedPlanCode = null;

  if (itemType === 'course') {
    course = await Course.findById(courseId);
    if (!course) { res.status(404); throw new Error('Course not found'); }
    if (!course.isPublished) { res.status(400); throw new Error('Course is not available for purchase'); }

    const existing = await Enrollment.findOne({
      student: userId, course: course._id, status: { $in: ['active', 'completed'] }
    });
    if (existing) { res.status(409); throw new Error('You are already enrolled in this course'); }

    amount = (course.isOfferActive && Number(course.offerPrice) > 0) ? Number(course.offerPrice) : course.price;
    accountReference = course.code;
    transactionDesc = course.code; // Daraja caps TransactionDesc at 13 chars
  } else if (itemType === 'membership') {
    const plan = await PricingConfig.findOne({ planCode, isActive: true });
    if (!plan) { res.status(404); throw new Error(`Membership plan '${planCode}' not found or inactive`); }
    amount = plan.price;
    accountReference = planCode.toUpperCase();
    transactionDesc = planCode.toUpperCase(); // <= 13 chars (MONTHLY / SIX_MONTH / ANNUAL)
    resolvedPlanCode = planCode;
  } else if (itemType === 'session') {
    const plan = await PricingConfig.findOne({ planCode: 'individual_session', isActive: true });
    if (!plan) { res.status(404); throw new Error('Individual session plan not configured'); }
    amount = plan.price;
    accountReference = 'DWA-SESSION';
    transactionDesc = 'DWA-SESSION';
    resolvedPlanCode = 'individual_session';
  } else {
    res.status(400); throw new Error('Invalid itemType');
  }

  const payment = await Payment.create({
    user: userId,
    itemType,
    course: course ? course._id : undefined,
    planCode: resolvedPlanCode,
    amount,
    currency: 'KES',
    phoneNumber: normalizedPhone,
    paymentMethod: 'mpesa',
    status: 'initiated'
  });

  try {
    const stkRes = await mpesaService.initiateSTKPush({
      phoneNumber: normalizedPhone, amount, accountReference, transactionDesc
    });

    payment.merchantRequestId = stkRes.MerchantRequestID;
    payment.checkoutRequestId = stkRes.CheckoutRequestID;
    payment.status = 'pending';
    await payment.save();

    res.status(200).json({
      success: true,
      message: 'STK Push sent. Please check your phone and enter your M-Pesa PIN to complete payment.',
      checkoutRequestId: stkRes.CheckoutRequestID,
      merchantRequestId: stkRes.MerchantRequestID,
      paymentId: payment._id,
      amount,
      currency: 'KES',
      mockMode: mpesaService.isMockMode()
    });
  } catch (err) {
    // If Daraja returned a duplicate checkoutRequestId, clear it before
    // marking the payment failed so the save doesn't collide again.
    if (err.code === 11000) {
      payment.checkoutRequestId = undefined;
    }
    payment.status = 'failed';
    payment.failureReason =
      (err.response && err.response.data && err.response.data.errorMessage) ||
      err.message || 'STK Push initiation failed';
    try {
      await payment.save();
    } catch (saveErr) {
      console.error('Could not save failed payment state:', saveErr.message);
    }
    res.status(502);
    throw new Error(`Failed to initiate M-Pesa payment: ${payment.failureReason}`);
  }
});

// POST /api/mpesa/callback  AND  POST /api/payments/mpesa/callback
const handleMpesaCallback = asyncHandler(async (req, res) => {
  const callback = mpesaService.parseCallback(req.body);
  if (!callback || !callback.checkoutRequestId) {
    console.warn('Malformed M-Pesa callback received');
    return res.status(200).json({ ResultCode: 0, ResultDesc: 'Received' });
  }

  const payment = await Payment.findOne({ checkoutRequestId: callback.checkoutRequestId });
  if (!payment) {
    console.warn('M-Pesa callback for unknown CheckoutRequestID:', callback.checkoutRequestId);
    return res.status(200).json({ ResultCode: 0, ResultDesc: 'Received' });
  }

  if (['success', 'failed', 'cancelled'].includes(payment.status)) {
    return res.status(200).json({ ResultCode: 0, ResultDesc: 'Already processed' });
  }

  payment.resultCode = callback.resultCode;
  payment.resultDesc = callback.resultDesc;
  payment.callbackPayload = req.body;
  payment.merchantRequestId = payment.merchantRequestId || callback.merchantRequestId;

  if (callback.resultCode === 0) {
    // Amount safety check
    if (callback.amount !== null && Math.abs(callback.amount - payment.amount) > 1) {
      payment.status = 'failed';
      payment.failureReason = `Amount mismatch: expected ${payment.amount}, received ${callback.amount}`;
      await payment.save();
      return res.status(200).json({ ResultCode: 0, ResultDesc: 'Received' });
    }

    // Receipt uniqueness
    if (callback.mpesaReceiptNumber) {
      const dup = await Payment.findOne({
        mpesaReceiptNumber: callback.mpesaReceiptNumber,
        _id: { $ne: payment._id },
        status: 'success'
      });
      if (dup) {
        payment.status = 'failed';
        payment.failureReason = 'Duplicate M-Pesa receipt number';
        await payment.save();
        return res.status(200).json({ ResultCode: 0, ResultDesc: 'Received' });
      }
    }

    payment.mpesaReceiptNumber = callback.mpesaReceiptNumber;
    payment.transactionDate = callback.transactionDate
      ? parseMpesaDate(callback.transactionDate)
      : new Date();
    payment.status = 'success';
    payment.failureReason = '';
    await payment.save();

    // Auto-fulfilment + emails (fire-and-forget — must not delay the callback response)
    try {
      const user = await User.findById(payment.user);
      let course = null;

      if (payment.itemType === 'course' && payment.course) {
        course = await Course.findById(payment.course);
        await enrollStudentInCourse(payment.user, payment.course, payment._id);
      } else if (payment.itemType === 'membership' && payment.planCode) {
        await activateMembership(payment.user, payment.planCode, payment._id);
      }

      if (user) {
        try {
          const tpl = paymentReceiptEmail({ user, payment, course });
          sendEmailAsync({ to: user.email, ...tpl });
        } catch (e) {
          console.error('paymentReceiptEmail template failed:', e.message);
        }

        if (course) {
          try {
            const tpl = enrollmentConfirmationEmail({ user, course });
            sendEmailAsync({ to: user.email, ...tpl });
          } catch (e) {
            console.error('enrollmentConfirmationEmail template failed:', e.message);
          }
        }
      }
    } catch (postErr) {
      console.error('Post-payment fulfilment failed:', postErr.message);
    }
  } else {
    payment.status = callback.resultCode === 1032 ? 'cancelled' : 'failed';
    payment.failureReason = callback.resultDesc || `M-Pesa result code ${callback.resultCode}`;
    await payment.save();
  }

  return res.status(200).json({ ResultCode: 0, ResultDesc: 'Received' });
});

// GET /api/payments/status/:checkoutRequestId
const getPaymentStatus = asyncHandler(async (req, res) => {
  const { checkoutRequestId } = req.params;
  const payment = await Payment.findOne({ checkoutRequestId }).populate('course', 'title code price');

  if (!payment) { res.status(404); throw new Error('Payment not found'); }

  if (payment.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    res.status(403); throw new Error('Not authorized to view this payment');
  }

  res.status(200).json({
    success: true,
    payment: {
      _id: payment._id,
      status: payment.status,
      amount: payment.amount,
      currency: payment.currency,
      itemType: payment.itemType,
      course: payment.course,
      planCode: payment.planCode,
      mpesaReceiptNumber: payment.mpesaReceiptNumber,
      transactionDate: payment.transactionDate,
      resultDesc: payment.resultDesc,
      failureReason: payment.failureReason,
      createdAt: payment.createdAt
    }
  });
});

// GET /api/payments
const listMyPayments = asyncHandler(async (req, res) => {
  const payments = await Payment.find({ user: req.user._id })
    .sort({ createdAt: -1 })
    .populate('course', 'title code price')
    .lean();
  res.status(200).json({ success: true, count: payments.length, payments });
});

// GET /api/admin/payments
const listAllPayments = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.itemType) filter.itemType = req.query.itemType;

  const [items, total] = await Promise.all([
    Payment.find(filter)
      .populate('user', 'name email phone')
      .populate('course', 'title code')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit).limit(limit).lean(),
    Payment.countDocuments(filter)
  ]);

  res.status(200).json({ success: true, page, limit, total, count: items.length, payments: items });
});

module.exports = {
  initiatePayment, handleMpesaCallback, getPaymentStatus, listMyPayments, listAllPayments
};
