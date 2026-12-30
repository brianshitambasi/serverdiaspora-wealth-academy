/**
 * Normalize Kenyan phone numbers to 254XXXXXXXXX format.
 * Accepts: 0712345678, +254712345678, 254712345678, 712345678
 * Returns null if invalid.
 */
const normalizeKenyanPhone = (phone) => {
  if (!phone) return null;
  let p = String(phone).trim().replace(/[\s\-()]/g, '');

  if (p.startsWith('+254')) p = p.slice(1);
  if (p.startsWith('0') && p.length === 10) p = '254' + p.slice(1);
  if (p.startsWith('254') && p.length === 12 && /^\d+$/.test(p)) return p;
  if (p.length === 9 && /^\d+$/.test(p)) return '254' + p;

  return null;
};

module.exports = { normalizeKenyanPhone };
