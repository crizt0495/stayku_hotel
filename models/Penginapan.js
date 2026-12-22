const mongoose = require('mongoose');

const penginapanSchema = new mongoose.Schema(
  {
    nama: { type: String, required: true, trim: true },
    lokasi: { type: String, required: true, trim: true },
    harga_per_malam: { type: Number, required: true, min: 0 },
    foto: { type: String, default: '' }, // path relatif dari /public, mis. /uploads/penginapan/xxx.jpg
    fasilitas: { type: [String], default: [] },
    deskripsi: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Penginapan', penginapanSchema);
