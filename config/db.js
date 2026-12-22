const mongoose = require('mongoose');

async function connectDB() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    throw new Error('MONGO_URI belum diatur di file .env');
  }
  await mongoose.connect(uri);
  console.log('MongoDB terhubung');
}

module.exports = connectDB;
