const axios = require('axios');
const https = require('https');
const http = require('http');
const { HttpsProxyAgent } = require('https-proxy-agent');

const isMockMode = () => process.env.MPESA_MOCK === 'true';
const getShortcode = () => process.env.BUSINESS_SHORTCODE || process.env.MPESA_SHORTCODE || '174379';
const getCallbackUrl = () => process.env.CALLBACK_URL || process.env.MPESA_CALLBACK_URL || '';
const getTransactionType = () => process.env.MPESA_TRANSACTION_TYPE || 'CustomerPayBillOnline';
const getPasskey = () => process.env.MPESA_PASSKEY || '';

// Daraja enforces AccountReference <= 12 chars and TransactionDesc <= 13 chars.
// Strip anything non-alphanumeric/hyphen/space and truncate so the WAF never flags us.
const sanitizeShort = (value, max) => {
  const cleaned = String(value || '')
    .replace(/[^A-Za-z0-9\-_ ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return (cleaned || 'WFEA').slice(0, max);
};

const BASE_URL = () =>
  process.env.MPESA_ENV === 'production'
    ? 'https://api.safaricom.co.ke'
    : 'https://sandbox.safaricom.co.ke';

const getProxyUrl = () =>
  process.env.MPESA_PROXY ||
  process.env.HTTPS_PROXY ||
  process.env.HTTP_PROXY ||
  process.env.https_proxy ||
  process.env.http_proxy ||
  '';

const proxyUrl = getProxyUrl();
let httpsAgent;
let httpAgent;

if (proxyUrl) {
  httpsAgent = new HttpsProxyAgent(proxyUrl);
  httpAgent = new HttpsProxyAgent(proxyUrl);
  console.log('[mpesaService] Using proxy:', proxyUrl.replace(/\/\/[^@]*@/, '//***:***@'));
} else {
  httpsAgent = new https.Agent({ keepAlive: false });
  httpAgent = new http.Agent({ keepAlive: false });
  console.log('[mpesaService] No proxy configured — calling Daraja directly');
}

const axiosClient = axios.create({
  timeout: 25000,
  httpsAgent,
  httpAgent,
  headers: { 'Content-Type': 'application/json' }
});

let tokenCache = { token: null, expiresAt: 0 };

const getTimestamp = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const getAccessToken = async () => {
  if (isMockMode()) return 'mock-token';
  if (tokenCache.token && Date.now() < tokenCache.expiresAt) return tokenCache.token;
  if (!process.env.MPESA_CONSUMER_KEY || !process.env.MPESA_CONSUMER_SECRET) {
    throw new Error('MPESA_CONSUMER_KEY and MPESA_CONSUMER_SECRET must be set');
  }
  const auth = Buffer.from(
    `${process.env.MPESA_CONSUMER_KEY}:${process.env.MPESA_CONSUMER_SECRET}`
  ).toString('base64');

  let lastErr;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await axiosClient.get(
        `${BASE_URL()}/oauth/v1/generate?grant_type=client_credentials`,
        { headers: { Authorization: `Basic ${auth}` } }
      );
      const ttl = (parseInt(res.data.expires_in, 10) || 3600) - 60;
      tokenCache.token = res.data.access_token;
      tokenCache.expiresAt = Date.now() + ttl * 1000;
      return tokenCache.token;
    } catch (err) {
      lastErr = err;
      const code = err.code || (err.cause && err.cause.code) || 'unknown';
      const status = err.response && err.response.status;
      const detail = status === 407 ? 'proxy authentication required' : status ? `HTTP ${status}` : code;
      console.error(`M-Pesa OAuth attempt ${attempt}/3 failed: ${detail} — ${err.message}`);
      if (attempt < 3) await sleep(1500 * attempt);
    }
  }
  const code = lastErr.code || (lastErr.cause && lastErr.cause.code) || 'unknown';
  throw new Error(`Daraja OAuth failed after 3 attempts (${code}): ${lastErr.message}`);
};

const initiateSTKPush = async ({ phoneNumber, amount, accountReference, transactionDesc }) => {
  if (isMockMode()) {
    return {
      MerchantRequestID: `MOCK_${Date.now()}`,
      CheckoutRequestID: `ws_CO_MOCK_${Date.now()}_${Math.floor(Math.random()*1000000)}`,
      ResponseCode: '0',
      ResponseDescription: 'Mock: STK push simulated',
      CustomerMessage: 'Mock: Enter PIN on your phone'
    };
  }
  const token = await getAccessToken();
  const timestamp = getTimestamp();
  const shortcode = getShortcode();
  const passkey = getPasskey();
  const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString('base64');

  const payload = {
    BusinessShortCode: shortcode,
    Password: password,
    Timestamp: timestamp,
    TransactionType: getTransactionType(),
    Amount: Math.round(amount),
    PartyA: phoneNumber,
    PartyB: shortcode,
    PhoneNumber: phoneNumber,
    CallBackURL: getCallbackUrl(),
    AccountReference: sanitizeShort(accountReference, 12),
    TransactionDesc: sanitizeShort(transactionDesc, 13)
  };
  const res = await axiosClient.post(
    `${BASE_URL()}/mpesa/stkpush/v1/processrequest`,
    payload,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  return res.data;
};

const parseCallback = (body) => {
  const cb = body && body.Body && body.Body.stkCallback;
  if (!cb) return null;
  const result = {
    merchantRequestId: cb.MerchantRequestID || null,
    checkoutRequestId: cb.CheckoutRequestID || null,
    resultCode: cb.ResultCode,
    resultDesc: cb.ResultDesc,
    amount: null, mpesaReceiptNumber: null, transactionDate: null, phoneNumber: null
  };
  if (cb.CallbackMetadata && Array.isArray(cb.CallbackMetadata.Item)) {
    for (const item of cb.CallbackMetadata.Item) {
      if (item.Name === 'Amount') result.amount = item.Value;
      if (item.Name === 'MpesaReceiptNumber') result.mpesaReceiptNumber = item.Value;
      if (item.Name === 'TransactionDate') result.transactionDate = item.Value;
      if (item.Name === 'PhoneNumber') result.phoneNumber = item.Value;
    }
  }
  return result;
};

module.exports = { getAccessToken, initiateSTKPush, parseCallback, isMockMode };
