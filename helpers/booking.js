const { Op, UniqueConstraintError } = require('sequelize');
const Booking = require('../models/Booking');

const ALLOWED_TIPE = ['Standar', 'Deluxe', 'Family'];
const ALLOWED_STATUS = ['menunggu_verifikasi', 'dikonfirmasi', 'ditolak'];
const ALLOWED_JENIS_PEMBAYARAN = ['lunas', 'dp'];

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function parseDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    return null;
  }
  return new Date(y, m - 1, d);
}

function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function nightsBetween(checkIn, checkOut) {
  return Math.round((startOfDay(checkOut) - startOfDay(checkIn)) / (1000 * 60 * 60 * 24));
}

async function generateNomorBooking() {
  const now = new Date();
  const dateStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const prefix = `STAY-${dateStr}-`;

  const last = await Booking.findOne({
    where: { nomor_booking: { [Op.like]: `${prefix}%` } },
    order: [['nomor_booking', 'DESC']],
  });

  let seq = 1;
  if (last && last.nomor_booking) {
    const parsed = parseInt(last.nomor_booking.split('-')[2], 10);
    if (!Number.isNaN(parsed)) seq = parsed + 1;
  }
  return `${prefix}${String(seq).padStart(3, '0')}`;
}

async function createBookingWithNomor(payload) {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await Booking.create({ ...payload, nomor_booking: await generateNomorBooking() });
    } catch (err) {
      if (err instanceof UniqueConstraintError && attempt < 4) continue;
      throw err;
    }
  }
  throw new Error('Gagal membuat nomor booking unik. Silakan coba lagi.');
}

function validateBookingInput(body, penginapan) {
  const errors = [];
  const form = { ...body };

  const nama_tamu = (body.nama_tamu || '').trim();
  const wa = (body.wa || '').trim();
  const email = (body.email || '').trim();
  const check_in = (body.check_in || '').trim();
  const check_out = (body.check_out || '').trim();
  const tipe_kamar = (body.tipe_kamar || '').trim();
  const catatan = (body.catatan || '').trim();
  const status = (body.status || 'menunggu_verifikasi').trim();
  const jenis_pembayaran = (body.jenis_pembayaran || 'lunas').trim();
  const jt = parseInt(body.jumlah_tamu, 10);
  const jk = parseInt(body.jumlah_kamar, 10);
  const rawDp = body.jumlah_dp;

  if (!nama_tamu) errors.push('Nama pelanggan wajib diisi.');
  if (!wa) errors.push('Nomor WhatsApp wajib diisi.');
  else if (!/^[0-9+()\-\s]{8,20}$/.test(wa)) errors.push('Nomor WhatsApp tidak valid.');
  if (email && !isValidEmail(email)) errors.push('Format email tidak valid.');
  if (!ALLOWED_TIPE.includes(tipe_kamar)) errors.push('Tipe kamar tidak valid.');
  if (!ALLOWED_STATUS.includes(status)) errors.push('Status booking tidak valid.');
  if (!ALLOWED_JENIS_PEMBAYARAN.includes(jenis_pembayaran)) errors.push('Jenis pembayaran tidak valid.');
  if (!Number.isInteger(jt) || jt < 1) errors.push('Jumlah tamu minimal 1.');
  if (!Number.isInteger(jk) || jk < 1) errors.push('Jumlah kamar minimal 1.');

  const inDate = parseDate(check_in);
  const outDate = parseDate(check_out);
  if (!inDate) errors.push('Tanggal check-in wajib diisi dan valid (YYYY-MM-DD).');
  if (!outDate) errors.push('Tanggal check-out wajib diisi dan valid (YYYY-MM-DD).');

  let jumlahMalam = 0;
  if (inDate && outDate) {
    jumlahMalam = nightsBetween(inDate, outDate);
    if (jumlahMalam <= 0) errors.push('Tanggal check-out harus lebih besar dari check-in.');
  }

  let total_harga = 0;
  const rawTotal = body.total_harga;
  const estimated = penginapan ? penginapan.harga_per_malam * jumlahMalam * jk : 0;
  if (rawTotal !== undefined && String(rawTotal).trim() !== '') {
    const parsed = Number(rawTotal);
    if (!Number.isFinite(parsed) || parsed < 0) {
      errors.push('Total pembayaran harus berupa angka >= 0.');
    } else {
      total_harga = Math.round(parsed);
    }
  } else {
    total_harga = estimated;
  }

  let jumlah_dp = 0;
  if (jenis_pembayaran === 'lunas') {
    jumlah_dp = total_harga;
  } else {
    const parsedDp = Number(rawDp);
    if (rawDp === undefined || String(rawDp).trim() === '' || !Number.isFinite(parsedDp) || parsedDp < 0) {
      errors.push('Nominal DP wajib diisi dan harus angka >= 0.');
    } else if (parsedDp > total_harga) {
      errors.push('Nominal DP tidak boleh melebihi total pembayaran.');
    } else {
      jumlah_dp = Math.round(parsedDp);
    }
  }
  const sisa_bayar = Math.max(total_harga - jumlah_dp, 0);

  return {
    errors,
    form,
    data: {
      nama_tamu,
      wa,
      email,
      check_in,
      check_out,
      jumlah_tamu: jt,
      jumlah_kamar: jk,
      tipe_kamar,
      catatan,
      status,
      total_harga,
      jenis_pembayaran,
      jumlah_dp,
      sisa_bayar,
      estimated,
      jumlahMalam,
    },
  };
}

module.exports = {
  ALLOWED_TIPE,
  ALLOWED_STATUS,
  ALLOWED_JENIS_PEMBAYARAN,
  parseDate,
  nightsBetween,
  generateNomorBooking,
  createBookingWithNomor,
  validateBookingInput,
};
