const { Op, UniqueConstraintError } = require('sequelize');
const Penginapan = require('../models/Penginapan');
const Booking = require('../models/Booking');
const { saveFile, deleteFile } = require('../config/fileStorage');

const PAYMENT_WINDOW_MS = 24 * 60 * 60 * 1000; // 1 x 24 jam

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function normalizeWa(wa) {
  let digits = String(wa || '').replace(/[^0-9]/g, '');
  if (digits.startsWith('62')) digits = '0' + digits.slice(2);
  else if (digits.startsWith('8')) digits = '0' + digits;
  return digits;
}

function getDeadline(createdAt) {
  return new Date(new Date(createdAt).getTime() + PAYMENT_WINDOW_MS);
}

function isPaymentExpired(createdAt) {
  return Date.now() > getDeadline(createdAt).getTime();
}

function parseDate(value) {
  // value expected YYYY-MM-DD (strict kalender, tidak di-rollover JS)
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d
  ) {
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
  const ms = startOfDay(checkOut) - startOfDay(checkIn);
  return Math.round(ms / (1000 * 60 * 60 * 24));
}

async function generateNomorBooking() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const dateStr = `${y}${m}${d}`;
  const prefix = `STAY-${dateStr}-`;

  const last = await Booking.findOne({
    where: { nomor_booking: { [Op.like]: `${prefix}%` } },
    order: [['nomor_booking', 'DESC']],
  });

  let seq = 1;
  if (last && last.nomor_booking) {
    const parts = last.nomor_booking.split('-');
    const lastSeq = parseInt(parts[2], 10);
    if (!Number.isNaN(lastSeq)) seq = lastSeq + 1;
  }
  return `${prefix}${String(seq).padStart(3, '0')}`;
}

async function createBookingWithNomor(payload) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const nomor_booking = await generateNomorBooking();
    try {
      return await Booking.create({ ...payload, nomor_booking });
    } catch (err) {
      if (err instanceof UniqueConstraintError && attempt < 4) continue;
      throw err;
    }
  }
  throw new Error('Gagal membuat nomor booking unik. Silakan coba lagi.');
}

exports.detail = async (req, res, next) => {
  try {
    const penginapan = await Penginapan.findByPk(req.params.id, { raw: true });
    if (!penginapan) {
      return res.status(404).render('404', { title: 'Penginapan Tidak Ditemukan' });
    }
    res.render('detail', { title: penginapan.nama + ' - StayKu', penginapan });
  } catch (err) {
    next(err);
  }
};

exports.bookingForm = async (req, res, next) => {
  try {
    const penginapan = await Penginapan.findByPk(req.params.id, { raw: true });
    if (!penginapan) {
      return res.status(404).render('404', { title: 'Penginapan Tidak Ditemukan' });
    }
    res.render('booking', {
      title: 'Booking - ' + penginapan.nama,
      penginapan,
      errors: [],
      form: {},
    });
  } catch (err) {
    next(err);
  }
};

exports.bookingSubmit = async (req, res, next) => {
  try {
    const penginapan = await Penginapan.findByPk(req.params.id);
    if (!penginapan) {
      return res.status(404).render('404', { title: 'Penginapan Tidak Ditemukan' });
    }

    const {
      nama_tamu,
      wa,
      email,
      check_in,
      check_out,
      jumlah_tamu,
      jumlah_kamar,
      tipe_kamar,
      catatan,
    } = req.body;

    const errors = [];
    const form = { ...req.body };

    // Required fields
    if (!nama_tamu || !nama_tamu.trim()) errors.push('Nama lengkap wajib diisi.');
    if (!wa || !wa.trim()) errors.push('Nomor WhatsApp wajib diisi.');
    if (!email || !email.trim()) errors.push('Email wajib diisi.');
    if (!check_in) errors.push('Tanggal check-in wajib diisi.');
    if (!check_out) errors.push('Tanggal check-out wajib diisi.');
    if (!jumlah_tamu) errors.push('Jumlah tamu wajib diisi.');
    if (!jumlah_kamar) errors.push('Jumlah kamar wajib diisi.');
    if (!tipe_kamar) errors.push('Tipe kamar wajib dipilih.');

    // Email format
    if (email && !isValidEmail(email.trim())) {
      errors.push('Format email tidak valid.');
    }

    // WhatsApp basic validation
    if (wa && !/^[0-9+()\-\s]{8,20}$/.test(wa.trim())) {
      errors.push('Nomor WhatsApp tidak valid.');
    }

    const allowedTipe = ['Standar', 'Deluxe', 'Family'];
    if (tipe_kamar && !allowedTipe.includes(tipe_kamar)) {
      errors.push('Tipe kamar tidak valid.');
    }

    const jt = parseInt(jumlah_tamu, 10);
    const jk = parseInt(jumlah_kamar, 10);
    if (!Number.isInteger(jt) || jt < 1) errors.push('Jumlah tamu minimal 1.');
    if (!Number.isInteger(jk) || jk < 1) errors.push('Jumlah kamar minimal 1.');

    const inDate = parseDate(check_in);
    const outDate = parseDate(check_out);
    if (check_in && !inDate) errors.push('Tanggal check-in tidak valid.');
    if (check_out && !outDate) errors.push('Tanggal check-out tidak valid.');

    let jumlahMalam = 0;
    if (inDate && outDate) {
      const today = startOfDay(new Date());
      if (startOfDay(inDate) < today) {
        errors.push('Tanggal check-in tidak boleh di masa lalu.');
      }
      jumlahMalam = nightsBetween(inDate, outDate);
      if (jumlahMalam <= 0) {
        errors.push('Tanggal check-out harus lebih besar dari check-in.');
      }
    }

    if (errors.length > 0) {
      return res.status(400).render('booking', {
        title: 'Booking - ' + penginapan.nama,
        penginapan: penginapan.toJSON(),
        errors,
        form,
      });
    }

    const total_harga = penginapan.harga_per_malam * jumlahMalam * jk;

    const booking = await createBookingWithNomor({
      penginapan_id: penginapan.id,
      nama_penginapan: penginapan.nama,
      harga_per_malam: penginapan.harga_per_malam,
      nama_tamu: nama_tamu.trim(),
      wa: wa.trim(),
      email: email.trim().toLowerCase(),
      check_in,
      check_out,
      jumlah_tamu: jt,
      jumlah_kamar: jk,
      tipe_kamar,
      total_harga,
      catatan: (catatan || '').trim(),
      status: 'menunggu_verifikasi',
    });

    res.redirect(303, '/pembayaran/' + booking.nomor_booking);
  } catch (err) {
    next(err);
  }
};

exports.pembayaranPage = async (req, res, next) => {
  try {
    const booking = await Booking.findOne({
      where: { nomor_booking: req.params.nomor_booking },
      include: [{ model: Penginapan, as: 'penginapan' }],
    });
    if (!booking) {
      return res.status(404).render('404', { title: 'Booking Tidak Ditemukan' });
    }
    const b = booking.toJSON();
    const deadline = getDeadline(b.createdAt);
    res.render('pembayaran', {
      title: 'Pembayaran - ' + b.nomor_booking,
      booking: b,
      deadline,
      expired: isPaymentExpired(b.createdAt),
      error: null,
      success: req.query.uploaded === '1',
    });
  } catch (err) {
    next(err);
  }
};

exports.uploadBukti = async (req, res, next) => {
  try {
    const booking = await Booking.findOne({ where: { nomor_booking: req.params.nomor_booking } });
    if (!booking) {
      return res.status(404).render('404', { title: 'Booking Tidak Ditemukan' });
    }
    const renderError = (message, status = 400) => {
      const b = booking.toJSON();
      return res.status(status).render('pembayaran', {
        title: 'Pembayaran - ' + b.nomor_booking,
        booking: b,
        deadline: getDeadline(b.createdAt),
        expired: isPaymentExpired(b.createdAt),
        error: message,
        success: false,
      });
    };

    if (!req.file) {
      return renderError('Silakan pilih file bukti bayar (JPG, PNG, atau PDF, maks 5MB).');
    }
    if (isPaymentExpired(booking.createdAt)) {
      return renderError('Batas waktu pembayaran 1 x 24 jam sudah habis. Silakan hubungi pihak penginapan.', 400);
    }

    // Hapus bukti lama jika ada
    if (booking.bukti_bayar) {
      await deleteFile(booking.bukti_bayar);
    }
    booking.bukti_bayar = await saveFile(req.file, 'bukti');
    booking.status = 'menunggu_verifikasi';
    await booking.save();

    res.redirect(303, '/pembayaran/' + booking.nomor_booking + '?uploaded=1');
  } catch (err) {
    next(err);
  }
};

exports.cekBookingPage = (req, res) => {
  res.render('cek-booking', {
    title: 'Cek Status Booking - StayKu',
    result: null,
    error: null,
    form: {},
  });
};

exports.cekBookingSubmit = async (req, res, next) => {
  try {
    const nomor_booking = (req.body.nomor_booking || '').trim();
    const wa = (req.body.wa || '').trim();
    const form = { nomor_booking, wa };

    if (!nomor_booking || !wa) {
      return res.status(400).render('cek-booking', {
        title: 'Cek Status Booking - StayKu',
        result: null,
        error: 'Nomor booking dan nomor WhatsApp wajib diisi.',
        form,
      });
    }

    const byNumber = await Booking.findOne({ where: { nomor_booking }, raw: true });
    const booking =
      byNumber && normalizeWa(byNumber.wa) === normalizeWa(wa) ? byNumber : null;
    if (!booking) {
      return res.status(404).render('cek-booking', {
        title: 'Cek Status Booking - StayKu',
        result: null,
        error: 'Booking tidak ditemukan. Pastikan Nomor Booking dan Nomor WhatsApp sesuai.',
        form,
      });
    }

    res.render('cek-booking', {
      title: 'Cek Status Booking - StayKu',
      result: booking,
      error: null,
      form,
    });
  } catch (err) {
    next(err);
  }
};
