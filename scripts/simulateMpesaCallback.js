require('dotenv').config({ quiet: true });

const mongoose = require('mongoose');
const axios = require('axios');
const connectDB = require('../config/db');
const Payment = require('../models/Payment');

(async () => {
  try {
    await connectDB({ silent: true });
    const [, , checkoutRequestId, mode] = process.argv;

    if (!checkoutRequestId) {
      const pending = await Payment.find({ status: 'pending' })
        .sort({ createdAt: -1 }).limit(10)
        .populate('user', 'name email').lean();
      if (pending.length === 0) console.log('No pending payments.');
      else {
        console.log('Pending payments:');
        pending.forEach((p) => console.log(`  ${p._id} | checkoutId=${p.checkoutRequestId} | amount=${p.amount} | user=${p.user && p.user.email}`));
      }
      await mongoose.connection.close();
      process.exit(0);
    }

    const payment = await Payment.findOne({ checkoutRequestId });
    if (!payment) { console.error('Payment not found:', checkoutRequestId); process.exit(1); }

    const action = mode || 'success';
    const now = new Date();
    const ts = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}${String(now.getHours()).padStart(2,'0')}${String(now.getMinutes()).padStart(2,'0')}${String(now.getSeconds()).padStart(2,'0')}`;
    const fakeReceipt = `MOCK${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2,6).toUpperCase()}`;

    let payload;
    if (action === 'success') {
      payload = { Body: { stkCallback: {
        MerchantRequestID: payment.merchantRequestId || 'MOCK_MERCHANT',
        CheckoutRequestID: payment.checkoutRequestId,
        ResultCode: 0,
        ResultDesc: 'The process has been successfully processed',
        CallbackMetadata: { Item: [
          { Name: 'Amount', Value: payment.amount },
          { Name: 'MpesaReceiptNumber', Value: fakeReceipt },
          { Name: 'TransactionDate', Value: parseInt(ts, 10) },
          { Name: 'PhoneNumber', Value: parseInt(payment.phoneNumber, 10) }
        ] }
      } } };
    } else if (action === 'fail') {
      payload = { Body: { stkCallback: {
        MerchantRequestID: payment.merchantRequestId || 'MOCK_MERCHANT',
        CheckoutRequestID: payment.checkoutRequestId,
        ResultCode: 1,
        ResultDesc: 'The balance is insufficient for the transaction'
      } } };
    } else if (action === 'cancel') {
      payload = { Body: { stkCallback: {
        MerchantRequestID: payment.merchantRequestId || 'MOCK_MERCHANT',
        CheckoutRequestID: payment.checkoutRequestId,
        ResultCode: 1032,
        ResultDesc: 'Request cancelled by user'
      } } };
    } else if (action === 'mismatch') {
      payload = { Body: { stkCallback: {
        MerchantRequestID: payment.merchantRequestId || 'MOCK_MERCHANT',
        CheckoutRequestID: payment.checkoutRequestId,
        ResultCode: 0,
        ResultDesc: 'The process has been successfully processed',
        CallbackMetadata: { Item: [
          { Name: 'Amount', Value: payment.amount + 1000 },
          { Name: 'MpesaReceiptNumber', Value: fakeReceipt },
          { Name: 'TransactionDate', Value: parseInt(ts, 10) },
          { Name: 'PhoneNumber', Value: parseInt(payment.phoneNumber, 10) }
        ] }
      } } };
    } else {
      console.error('Unknown action. Use: success | fail | cancel | mismatch');
      process.exit(1);
    }

    const baseUrl = process.env.API_BASE_URL || 'http://localhost:5000';
    const res = await axios.post(`${baseUrl}/api/payments/mpesa/callback`, payload);
    console.log(`Simulated ${action} callback → HTTP ${res.status}`);
    console.log('Callback response:', JSON.stringify(res.data));
    const updated = await Payment.findById(payment._id);
    console.log('Payment status now:', updated.status);
    if (updated.mpesaReceiptNumber) console.log('Receipt:', updated.mpesaReceiptNumber);
    if (updated.failureReason) console.log('Failure reason:', updated.failureReason);

    await mongoose.connection.close();
    process.exit(0);
  } catch (err) {
    console.error('Simulate failed:', (err.response && err.response.data) || err.message);
    try { await mongoose.connection.close(); } catch (_) {}
    process.exit(1);
  }
})();
