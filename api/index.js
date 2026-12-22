const app = require('../app');
const { connectDB } = require('../config/db');
require('../models/Penginapan');
require('../models/Booking');
require('../models/Upload');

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
      res.statusCode = 500;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end('Konfigurasi server belum lengkap: DATABASE_URL belum di-set di environment Vercel (Project Settings > Environment Variables).');
      return;
    }
    await init();
    return app(req, res);
  } catch (err) {
    console.error('Serverless error:', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Terjadi kesalahan server: ' + (err && err.message ? err.message : 'Internal error'));
  }
};
