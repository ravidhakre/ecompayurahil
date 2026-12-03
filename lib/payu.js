'use strict';

const crypto = require('node:crypto');

function getKey() {
  return String(process.env.PAYU_KEY || '').trim();
}

function getSalt() {
  return String(process.env.PAYU_SALT || '').trim();
}

function getMode() {
  return String(process.env.PAYU_MODE || '').trim().toLowerCase() === 'live' ? 'live' : 'test';
}

function getAppUrl(fallbackBaseUrl) {
  const configured = String(process.env.APP_URL || '').trim();
  if (configured) return configured.replace(/\/+$/, '');
  if (fallbackBaseUrl) return String(fallbackBaseUrl).replace(/\/+$/, '');
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`.replace(/\/+$/, '');
  }
  return 'http://localhost:3000';
}

function isConfigured() {
  return Boolean(getKey() && getSalt());
}

function amount2(value) {
  return (Math.round((Number(value) || 0) * 100) / 100).toFixed(2);
}

function sha512(value) {
  return crypto.createHash('sha512').update(value).digest('hex');
}

function sanitizeText(value, maxLen = 90) {
  return String(value || '')
    .replace(/[^a-zA-Z0-9 .\-_/+]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function buildRequestHash({ txnid, amount, productinfo, firstname, email, udf1 = '', udf2 = '', udf3 = '', udf4 = '', udf5 = '' }) {
  const hashString = [
    getKey(),
    txnid,
    amount2(amount),
    productinfo,
    firstname,
    email,
    udf1,
    udf2,
    udf3,
    udf4,
    udf5,
    '',
    '',
    '',
    '',
    '',
    getSalt(),
  ].join('|');
  return sha512(hashString);
}

function verifyResponseHash(data) {
  if (!data || !data.hash || !isConfigured()) return false;
  const parts = [
    getSalt(),
    data.status || '',
    '',
    '',
    '',
    '',
    '',
    data.udf5 || '',
    data.udf4 || '',
    data.udf3 || '',
    data.udf2 || '',
    data.udf1 || '',
    data.email || '',
    data.firstname || '',
    data.productinfo || '',
    amount2(data.amount),
    data.txnid || '',
    getKey(),
  ];
  const baseReverse = parts.join('|');
  const reverse = data.additionalCharges ? `${data.additionalCharges}|${baseReverse}` : baseReverse;
  const expected = sha512(reverse);
  const received = String(data.hash || '').trim().toLowerCase();
  if (expected.length !== received.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(received));
  } catch {
    return false;
  }
}

function actionUrl() {
  return getMode() === 'live'
    ? 'https://secure.payu.in/_payment'
    : 'https://test.payu.in/_payment';
}

function buildRequest(order, items, fallbackBaseUrl) {
  const appUrl = getAppUrl(fallbackBaseUrl);
  const firstname = sanitizeText(String(order.customer_name || '').trim().split(/\s+/)[0] || 'Customer', 50) || 'Customer';
  const rawInfo = items.length === 1 ? items[0].title : `${items[0].title} plus ${items.length - 1} more`;
  const productinfo = sanitizeText(rawInfo, 95) || 'ArtsBook Order';
  const txnid = String(order.order_no || '');
  const amount = amount2(order.total);
  const email = String(order.email || '').trim();
  const phone = String(order.phone || '').replace(/\D/g, '').slice(-10);
  const udf1 = txnid;
  const udf2 = 'artsbook';
  const hash = buildRequestHash({ txnid, amount, productinfo, firstname, email, udf1, udf2 });

  return {
    action: actionUrl(),
    mode: getMode(),
    fields: {
      key: getKey(),
      txnid,
      amount,
      productinfo,
      firstname,
      email,
      phone,
      surl: `${appUrl}/payu/success`,
      furl: `${appUrl}/payu/failure`,
      hash,
      udf1,
      udf2,
      udf3: '',
      udf4: '',
      udf5: '',
      address1: String(order.address || '').slice(0, 100),
      city: String(order.city || '').slice(0, 50),
      state: String(order.state || '').slice(0, 50),
      country: 'India',
      zipcode: String(order.pincode || '').slice(0, 10),
    },
  };
}

module.exports = {
  get PAYU_KEY() { return getKey(); },
  get PAYU_SALT() { return getSalt(); },
  get PAYU_MODE() { return getMode(); },
  get APP_URL() { return getAppUrl(); },
  getMode,
  getAppUrl,
  isConfigured,
  amount2,
  buildRequest,
  verifyResponseHash,
  actionUrl,
};
