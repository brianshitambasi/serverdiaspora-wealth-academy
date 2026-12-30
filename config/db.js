// ── DNS override (must run before mongoose connects) ──
const dns = require('dns');
dns.setServers(['8.8.8.8', '8.8.4.4']);
// ──────────────────────────────────────────────────────

const mongoose = require('mongoose');

/**
 * Connect to MongoDB Atlas.
 * @param {object} opts
 * @param {boolean} [opts.silent=false] - suppress the "MongoDB connected" log
 *   (used by CLI scripts whose stdout is captured into shell variables)
 */
const connectDB = async ({ silent = false } = {}) => {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is not defined in environment variables');
  }

  const conn = await mongoose.connect(process.env.MONGODB_URI, {
    autoIndex: process.env.NODE_ENV !== 'production'
  });

  if (!silent) {
    console.log(`MongoDB connected: ${conn.connection.host}`);
  }
  return conn;
};

module.exports = connectDB;
