require('dotenv').config();
const app = require('./app');
const { connectDB } = require('./config/db');
// Ensure models are loaded so associations/sync includes them
require('./models/Penginapan');
require('./models/Booking');
require('./models/Upload');

const PORT = process.env.PORT || 3000;

connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`StayKu berjalan di http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Gagal koneksi ke database:', err.message);
    process.exit(1);
  });
