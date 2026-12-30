require('dotenv').config({ quiet: true });

const axios = require('axios');

/**
 * Usage:
 *   node scripts/getToken.js <email> <password>
 * Prints ONLY the JWT to stdout.
 */
(async () => {
  const [, , email, password] = process.argv;

  if (!email || !password) {
    console.error('Usage: node scripts/getToken.js <email> <password>');
    process.exit(1);
  }

  const base = process.env.API_BASE_URL || 'http://localhost:5000';

  try {
    const res = await axios.post(`${base}/api/auth/login`, { email, password });
    process.stdout.write(res.data.token || '');
  } catch (err) {
    console.error(err.response?.data?.message || err.message);
    process.exit(1);
  }
})();
