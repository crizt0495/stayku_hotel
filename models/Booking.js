const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
  {
    nomor_booking: { type: String, required: true, unique: true, index: true },
    penginapan: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Penginapan',
      required: true,
    },
    nama_penginapan: { type: String, required: true }, // snapshot nama saat booking
    harga_per_malam: { type: Number, required: true }, // snapshot harga saat booking
    nama_tamu: { type: String, required: true, trim: true },
    wa: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    check_in: { type: Date, required: true },
    check_out: { type: Date, required: true },
    jumlah_tamu: { type: Number, required: true, min: 1 },
    jumlah_kamar: { type: Number, required: true, min: 1 },
    tipe_kamar: {
      type: String,
      required: true,
      enum: ['Standar', 'Deluxe', 'Family'],
    },
    total_harga: { type: Number, required: true, min: 0 },
    bukti_bayar: { type: String, default: '' },
    catatan: { type: String, default: '' },
    status: {
      type: String,
      enum: ['menunggu_verifikasi', 'dikonfirmasi', 'ditolak'],
      default: 'menunggu_verifikasi',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Booking', bookingSchema);
