const app = require('../app');
const { connectDB } = require('../config/db');
require('../models/Penginapan');
require('../models/Booking');

let ready;

async function init() {
  if (!ready) {
    ready = connectDB().catch((err) => {
      // allow retry on next request if init failed
      ready = null;
      throw err;
    });
  }
  return ready;
}

module.exports = async (req, res) => {
  try {
    if (!process.env.DATABASE_URL) {
      return res.status(500).send('Konfigurasi server belum lengkap: DATABASE_URL belum di-set di environment Vercel.');
    }
    await init();
    return app(req, res);
  } catch (err) {
    console.error('Serverless error:', err);
    return res.status(500).send('Terjadi kesalahan server: ' + (err.message || 'Internal error'));
  }
};
