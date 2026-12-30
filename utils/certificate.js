const crypto = require('crypto');

const generateCertificateNumber = () => {
  const year = new Date().getFullYear();
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `DWA-${year}-${rand}`;
};

const generateVerificationCode = () => {
  return crypto.randomBytes(6).toString('hex').toUpperCase();
};

module.exports = { generateCertificateNumber, generateVerificationCode };
