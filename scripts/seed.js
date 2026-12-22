/**
 * Seed data penginapan contoh.
 * Jalankan: npm run seed
 * Membutuhkan MongoDB yang sudah berjalan dan MONGO_URI di .env
 */
require('dotenv').config();
const mongoose = require('mongoose');
const Penginapan = require('../models/Penginapan');

const data = [
  {
    nama: 'Villa Harmoni Puncak',
    lokasi: 'Puncak, Bogor, Jawa Barat',
    harga_per_malam: 750000,
    foto: 'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=1200&q=80&auto=format&fit=crop',
    fasilitas: ['WiFi', 'Kolam Renang', 'Parkir', 'Dapur', 'Pemandangan Gunung', 'BBQ Area'],
    deskripsi:
      'Villa luas dengan pemandangan gunung yang menenangkan di kawasan Puncak. Cocok untuk liburan keluarga atau gathering kecil. Udara sejuk, suasana tenang, dan akses mudah ke tempat wisata sekitar.',
  },
  {
    nama: 'Nusa Indah Beach Stay',
    lokasi: 'Nusa Dua, Bali',
    harga_per_malam: 950000,
    foto: 'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?w=1200&q=80&auto=format&fit=crop',
    fasilitas: ['WiFi', 'AC', 'Sarapan', 'Dekat Pantai', 'Kolam Renang', 'Resepsionis 24 Jam'],
    deskripsi:
      'Penginapan nyaman hanya beberapa langkah dari pantai Nusa Dua. Nikmati suasana tropis Bali dengan kamar yang bersih, sarapan lezat, dan pelayanan ramah.',
  },
  {
    nama: 'Kopi & Rindu Homestay',
    lokasi: 'Ubud, Gianyar, Bali',
    harga_per_malam: 350000,
    foto: 'https://images.unsplash.com/photo-1445019980597-93fa8acb246c?w=1200&q=80&auto=format&fit=crop',
    fasilitas: ['WiFi', 'Sarapan', 'Taman', 'Area Santai', 'Parkir Motor'],
    deskripsi:
      'Homestay hangat bernuansa Ubud dengan taman hijau dan suasana pedesaan yang asri. Pilihan pas untuk traveler yang mencari ketenangan dengan harga bersahabat.',
  },
  {
    nama: 'Urban Loft Yogyakarta',
    lokasi: 'Malioboro, Yogyakarta',
    harga_per_malam: 420000,
    foto: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=1200&q=80&auto=format&fit=crop',
    fasilitas: ['WiFi', 'AC', 'Smart TV', 'Dapur Kecil', 'Parkir', 'Dekat Malioboro'],
    deskripsi:
      'Loft modern di jantung Yogyakarta, dekat dengan Malioboro dan berbagai destinasi wisata. Desain minimalis, bersih, dan dilengkapi fasilitas yang memudahkan perjalanan Anda.',
  },
  {
    nama: 'Pondok Sawah Retreat',
    lokasi: 'Lembang, Bandung, Jawa Barat',
    harga_per_malam: 550000,
    foto: 'https://images.unsplash.com/photo-1510798831971-661eb04b3739?w=1200&q=80&auto=format&fit=crop',
    fasilitas: ['WiFi', 'Parkir', 'Pemandangan Sawah', 'Perapian', 'Dapur', 'Area BBQ'],
    deskripsi:
      'Pondok kayu dengan pemandangan sawah dan udara sejuk khas Lembang. Tempat ideal untuk melepas penat dari hiruk-pikuk kota bersama orang tersayang.',
  },
  {
    nama: 'Laut Biru Guesthouse',
    lokasi: 'Karimunjawa, Jepara, Jawa Tengah',
    harga_per_malam: 480000,
    foto: 'https://images.unsplash.com/photo-1499793983690-e29da59ef1c2?w=1200&q=80&auto=format&fit=crop',
    fasilitas: ['WiFi', 'AC', 'Sarapan', 'Dekat Pantai', 'Sewa Snorkeling'],
    deskripsi:
      'Guesthouse sederhana nan nyaman dekat pantai Karimunjawa. Bangun dengan suara ombak, jelajahi laut biru, dan nikmati sunset yang indah setiap hari.',
  },
];

async function run() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error('MONGO_URI belum diatur di .env');
    process.exit(1);
  }
  await mongoose.connect(uri);
  console.log('MongoDB terhubung');

  const count = await Penginapan.countDocuments();
  if (count > 0) {
    console.log(`Database sudah berisi ${count} penginapan. Seed dibatalkan agar tidak duplikat.`);
    console.log('Jika ingin reset, hapus koleksi penginapans terlebih dahulu.');
    await mongoose.disconnect();
    return;
  }

  await Penginapan.insertMany(data);
  console.log(`Berhasil menambahkan ${data.length} penginapan contoh.`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Seed gagal:', err.message);
  process.exit(1);
});
