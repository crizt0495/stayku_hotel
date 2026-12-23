const { Op } = require('sequelize');
const Penginapan = require('../models/Penginapan');
const Booking = require('../models/Booking');
const { saveFile, deleteFile } = require('../config/fileStorage');
const { createBookingWithNomor, validateBookingInput } = require('../helpers/booking');

const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin';

function formatCurrency(n) {
  return 'Rp ' + Number(n || 0).toLocaleString('id-ID');
}

exports.loginPage = (req, res) => {
  res.render('admin/login', { title: 'Login Admin - StayKu', error: null, username: '' });
};

exports.loginSubmit = (req, res) => {
  const { username, password } = req.body;
  if (username === ADMIN_USERNAME && password === ADMIN_PASSWORD) {
    req.session.admin = { username: ADMIN_USERNAME, name: 'Administrator' };
    return res.redirect(303, '/admin/dashboard');
  }
  return res.status(401).render('admin/login', {
    title: 'Login Admin - StayKu',
    error: 'Username atau password salah.',
    username: username || '',
  });
};

exports.logout = (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid', {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    });
    res.redirect(303, '/admin/login');
  });
};

exports.dashboard = async (req, res, next) => {
  try {
    const totalBooking = await Booking.count();
    const menungguVerifikasi = await Booking.count({ where: { status: 'menunggu_verifikasi' } });
    const dikonfirmasi = await Booking.count({ where: { status: 'dikonfirmasi' } });
    const ditolak = await Booking.count({ where: { status: 'ditolak' } });

    const totalPendapatan = (await Booking.sum('total_harga', { where: { status: 'dikonfirmasi' } })) || 0;
    const totalSisaDp = (await Booking.sum('sisa_bayar', { where: { jenis_pembayaran: 'dp' } })) || 0;
    const countDp = await Booking.count({ where: { jenis_pembayaran: 'dp', sisa_bayar: { [Op.gt]: 0 } } });

    const recentBookings = await Booking.findAll({
      order: [['createdAt', 'DESC']],
      limit: 5,
      raw: true,
    });

    res.render('admin/dashboard', {
      title: 'Dashboard Admin - StayKu',
      stats: { totalBooking, menungguVerifikasi, dikonfirmasi, ditolak, totalPendapatan, totalSisaDp, countDp },
      recentBookings,
      formatCurrency,
    });
  } catch (err) {
    next(err);
  }
};

function csvEscape(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  // Cegah CSV/formula injection saat file dibuka di spreadsheet
  const s = /^[=+\-@\t\r]/.test(raw) ? "'" + raw : raw;
  if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

exports.bookingExportCsv = async (req, res, next) => {
  try {
    const bookings = await Booking.findAll({ order: [['createdAt', 'DESC']], raw: true });
    const header = ['Nomor Booking','Nama Pelanggan','WhatsApp','Email','Penginapan','Tipe Kamar','Check-in','Check-out','Jumlah Tamu','Jumlah Kamar','Total Harga','Jenis Pembayaran','Nominal Dibayar','Sisa Bayar','Status','Catatan','Tanggal Input'];
    const rows = bookings.map(b => [
      b.nomor_booking, b.nama_tamu, b.wa, b.email || '', b.nama_penginapan, b.tipe_kamar,
      b.check_in, b.check_out, b.jumlah_tamu, b.jumlah_kamar, b.total_harga,
      b.jenis_pembayaran || 'lunas', b.jumlah_dp || 0, b.sisa_bayar || 0, b.status, b.catatan || '',
      b.createdAt ? new Date(b.createdAt).toISOString() : ''
    ]);
    const csv = '\uFEFF' + [header, ...rows].map(r => r.map(csvEscape).join(',')).join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="data-pelanggan-stayku.csv"');
    res.send(csv);
  } catch (err) {
    next(err);
  }
};

exports.bookingList = async (req, res, next) => {
  try {
    const status = (req.query.status || '').trim();
    const q = (req.query.q || '').trim();
    const where = {};
    if (status && ['menunggu_verifikasi', 'dikonfirmasi', 'ditolak'].includes(status)) {
      where.status = status;
    }
    if (q) {
      where[Op.or] = [
        { nomor_booking: { [Op.iLike]: `%${q}%` } },
        { nama_tamu: { [Op.iLike]: `%${q}%` } },
        { wa: { [Op.iLike]: `%${q}%` } },
        { nama_penginapan: { [Op.iLike]: `%${q}%` } },
      ];
    }
    const bookings = await Booking.findAll({ where, order: [['createdAt', 'DESC']], raw: true });
    res.render('admin/bookings', {
      title: 'Data Pelanggan - Admin StayKu',
      bookings,
      filterStatus: status,
      q,
      message: req.query.msg || null,
      formatCurrency,
    });
  } catch (err) {
    next(err);
  }
};

// ---- Input data pelanggan yang sudah booking ----

async function loadPenginapanOptions() {
  return Penginapan.findAll({ order: [['nama', 'ASC']], raw: true });
}

exports.bookingForm = async (req, res, next) => {
  try {
    const penginapanList = await loadPenginapanOptions();
    res.render('admin/booking-form', {
      title: 'Input Pelanggan - Admin StayKu',
      item: null,
      penginapanList,
      errors: [],
      form: { status: 'menunggu_verifikasi', tipe_kamar: 'Deluxe', jumlah_tamu: 1, jumlah_kamar: 1, jenis_pembayaran: 'lunas', jumlah_dp: 0 },
      formatCurrency,
    });
  } catch (err) {
    next(err);
  }
};

exports.bookingCreate = async (req, res, next) => {
  try {
    const penginapanList = await loadPenginapanOptions();
    const penginapanId = parseInt(req.body.penginapan_id, 10);
    const penginapan = penginapanList.find((p) => p.id === penginapanId);
    const { errors, form, data } = validateBookingInput(req.body, penginapan);

    if (!penginapan) errors.unshift('Pilih penginapan yang valid.');

    if (errors.length > 0) {
      return res.status(400).render('admin/booking-form', {
        title: 'Input Pelanggan - Admin StayKu',
        item: null,
        penginapanList,
        errors,
        form,
        formatCurrency,
      });
    }

    let buktiUrl = '';
    if (req.file) {
      try {
        buktiUrl = await saveFile(req.file, 'bukti');
      } catch (uploadErr) {
        return next(uploadErr);
      }
    }

    const booking = await createBookingWithNomor({
      penginapan_id: penginapan.id,
      nama_penginapan: penginapan.nama,
      harga_per_malam: penginapan.harga_per_malam,
      nama_tamu: data.nama_tamu,
      wa: data.wa,
      email: data.email,
      check_in: data.check_in,
      check_out: data.check_out,
      jumlah_tamu: data.jumlah_tamu,
      jumlah_kamar: data.jumlah_kamar,
      tipe_kamar: data.tipe_kamar,
      total_harga: data.total_harga,
      jenis_pembayaran: data.jenis_pembayaran,
      jumlah_dp: data.jumlah_dp,
      sisa_bayar: data.sisa_bayar,
      catatan: data.catatan,
      status: data.status,
      bukti_bayar: buktiUrl,
    });

    res.redirect(303, '/admin/booking/' + booking.id + '?msg=' + encodeURIComponent('Data pelanggan berhasil disimpan.'));
  } catch (err) {
    next(err);
  }
};

exports.bookingDetail = async (req, res, next) => {
  try {
    const booking = await Booking.findByPk(req.params.id, {
      include: [{ model: Penginapan, as: 'penginapan' }],
    });
    if (!booking) {
      return res.status(404).render('404', { title: 'Booking Tidak Ditemukan' });
    }
    res.render('admin/booking-detail', {
      title: 'Detail Pelanggan ' + booking.nomor_booking,
      booking: booking.toJSON(),
      formatCurrency,
      message: req.query.msg || null,
    });
  } catch (err) {
    next(err);
  }
};

exports.bookingEditForm = async (req, res, next) => {
  try {
    const booking = await Booking.findByPk(req.params.id, { raw: true });
    if (!booking) {
      return res.status(404).render('404', { title: 'Booking Tidak Ditemukan' });
    }
    const penginapanList = await loadPenginapanOptions();
    res.render('admin/booking-form', {
      title: 'Edit Pelanggan - Admin StayKu',
      item: booking,
      penginapanList,
      errors: [],
      form: booking,
      formatCurrency,
    });
  } catch (err) {
    next(err);
  }
};

exports.bookingEdit = async (req, res, next) => {
  try {
    const booking = await Booking.findByPk(req.params.id);
    if (!booking) {
      return res.status(404).render('404', { title: 'Booking Tidak Ditemukan' });
    }
    const penginapanList = await loadPenginapanOptions();
    const penginapanId = parseInt(req.body.penginapan_id, 10);
    const penginapan = penginapanList.find((p) => p.id === penginapanId);
    const { errors, form, data } = validateBookingInput(req.body, penginapan);

    if (!penginapan) errors.unshift('Pilih penginapan yang valid.');

    if (errors.length > 0) {
      return res.status(400).render('admin/booking-form', {
        title: 'Edit Pelanggan - Admin StayKu',
        item: booking.toJSON(),
        penginapanList,
        errors,
        form,
        formatCurrency,
      });
    }

    const oldBukti = booking.bukti_bayar;
    if (req.file) {
      try {
        booking.bukti_bayar = await saveFile(req.file, 'bukti');
      } catch (uploadErr) {
        return next(uploadErr);
      }
      if (oldBukti) await deleteFile(oldBukti);
    }

    booking.penginapan_id = penginapan.id;
    booking.nama_penginapan = penginapan.nama;
    booking.harga_per_malam = penginapan.harga_per_malam;
    booking.nama_tamu = data.nama_tamu;
    booking.wa = data.wa;
    booking.email = data.email;
    booking.check_in = data.check_in;
    booking.check_out = data.check_out;
    booking.jumlah_tamu = data.jumlah_tamu;
    booking.jumlah_kamar = data.jumlah_kamar;
    booking.tipe_kamar = data.tipe_kamar;
    booking.total_harga = data.total_harga;
    booking.jenis_pembayaran = data.jenis_pembayaran;
    booking.jumlah_dp = data.jumlah_dp;
    booking.sisa_bayar = data.sisa_bayar;
    booking.catatan = data.catatan;
    booking.status = data.status;
    await booking.save();

    res.redirect(303, '/admin/booking/' + booking.id + '?msg=' + encodeURIComponent('Data pelanggan berhasil diperbarui.'));
  } catch (err) {
    next(err);
  }
};

exports.bookingLunasi = async (req, res, next) => {
  try {
    const booking = await Booking.findByPk(req.params.id);
    if (!booking) return res.status(404).render('404', { title: 'Booking Tidak Ditemukan' });

    const nominalRaw = req.body.nominal_pelunasan;
    let nominal = booking.sisa_bayar || (booking.total_harga - (booking.jumlah_dp || 0));
    if (nominalRaw !== undefined && String(nominalRaw).trim() !== '') {
      const n = Number(nominalRaw);
      if (!Number.isFinite(n) || n < 0) {
        return res.redirect(303, '/admin/booking/' + booking.id + '?msg=' + encodeURIComponent('Nominal pelunasan tidak valid.'));
      }
      nominal = Math.round(n);
    }

    // Upload bukti pelunasan (opsional) - menggantikan bukti sebelumnya
    if (req.file) {
      const oldBukti = booking.bukti_bayar;
      try {
        booking.bukti_bayar = await saveFile(req.file, 'bukti');
      } catch (uploadErr) {
        return next(uploadErr);
      }
      if (oldBukti) await deleteFile(oldBukti);
    }

    const totalDibayar = Math.min((booking.jumlah_dp || 0) + nominal, booking.total_harga);
    booking.jumlah_dp = totalDibayar;
    booking.sisa_bayar = Math.max(booking.total_harga - totalDibayar, 0);
    if (booking.sisa_bayar === 0) booking.jenis_pembayaran = 'lunas';

    await booking.save();
    const msg = booking.sisa_bayar === 0
      ? 'Pelunasan berhasil dicatat. Pembayaran sudah lunas.'
      : 'Pembayaran tambahan berhasil dicatat. Sisa bayar diperbarui.';
    res.redirect(303, '/admin/booking/' + booking.id + '?msg=' + encodeURIComponent(msg));
  } catch (err) {
    next(err);
  }
};

exports.bookingVerifikasi = async (req, res, next) => {
  try {
    const { aksi } = req.body; // 'konfirmasi' atau 'tolak'
    const booking = await Booking.findByPk(req.params.id);
    if (!booking) {
      return res.status(404).render('404', { title: 'Booking Tidak Ditemukan' });
    }

    if (aksi === 'konfirmasi') {
      booking.status = 'dikonfirmasi';
    } else if (aksi === 'tolak') {
      booking.status = 'ditolak';
    } else {
      return res.status(400).render('error', {
        title: 'Aksi Tidak Valid',
        message: 'Aksi verifikasi tidak valid.',
        backUrl: '/admin/booking/' + req.params.id,
      });
    }

    await booking.save();
    const msg = aksi === 'konfirmasi' ? 'Booking berhasil dikonfirmasi.' : 'Booking ditolak.';
    res.redirect(303, '/admin/booking/' + booking.id + '?msg=' + encodeURIComponent(msg));
  } catch (err) {
    next(err);
  }
};

exports.bookingDelete = async (req, res, next) => {
  try {
    const booking = await Booking.findByPk(req.params.id);
    if (!booking) {
      return res.status(404).render('404', { title: 'Booking Tidak Ditemukan' });
    }
    const bukti = booking.bukti_bayar;
    await booking.destroy();
    if (bukti) await deleteFile(bukti);
    res.redirect(303, '/admin/booking?msg=' + encodeURIComponent('Data pelanggan berhasil dihapus.'));
  } catch (err) {
    next(err);
  }
};

// ---- CRUD Penginapan ----

exports.penginapanList = async (req, res, next) => {
  try {
    const penginapan = await Penginapan.findAll({ order: [['createdAt', 'DESC']], raw: true });
    res.render('admin/penginapan', {
      title: 'Kelola Penginapan - Admin StayKu',
      penginapan,
      formatCurrency,
      message: req.query.msg || null,
    });
  } catch (err) {
    next(err);
  }
};

exports.penginapanForm = async (req, res, next) => {
  try {
    let item = null;
    if (req.params.id) {
      item = await Penginapan.findByPk(req.params.id, { raw: true });
      if (!item) return res.status(404).render('404', { title: 'Penginapan Tidak Ditemukan' });
    }
    res.render('admin/penginapan-form', {
      title: (item ? 'Edit' : 'Tambah') + ' Penginapan - Admin StayKu',
      item,
      errors: [],
      form: item || {},
    });
  } catch (err) {
    next(err);
  }
};

function parseFasilitas(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.map((s) => String(s).trim()).filter(Boolean);
  return String(raw)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

exports.penginapanCreate = async (req, res, next) => {
  try {
    const { nama, lokasi, harga_per_malam, fasilitas, deskripsi } = req.body;
    const errors = [];
    const form = { nama, lokasi, harga_per_malam, fasilitas, deskripsi };

    if (!nama || !nama.trim()) errors.push('Nama penginapan wajib diisi.');
    if (!lokasi || !lokasi.trim()) errors.push('Lokasi wajib diisi.');
    const harga = Number(harga_per_malam);
    if (harga_per_malam === undefined || harga_per_malam === '' || !Number.isFinite(harga) || harga < 0) {
      errors.push('Harga per malam wajib diisi dan harus angka >= 0.');
    }
    if (!req.file) errors.push('Foto penginapan wajib diupload.');

    if (errors.length > 0) {
      return res.status(400).render('admin/penginapan-form', {
        title: 'Tambah Penginapan - Admin StayKu',
        item: null,
        errors,
        form,
      });
    }

    let fotoUrl = '';
    try {
      fotoUrl = await saveFile(req.file, 'penginapan');
    } catch (uploadErr) {
      return next(uploadErr);
    }

    await Penginapan.create({
      nama: nama.trim(),
      lokasi: lokasi.trim(),
      harga_per_malam: Math.round(harga),
      foto: fotoUrl,
      fasilitas: parseFasilitas(fasilitas),
      deskripsi: (deskripsi || '').trim(),
    });

    res.redirect(303, '/admin/penginapan?msg=' + encodeURIComponent('Penginapan berhasil ditambahkan.'));
  } catch (err) {
    next(err);
  }
};

exports.penginapanUpdate = async (req, res, next) => {
  try {
    const item = await Penginapan.findByPk(req.params.id);
    if (!item) return res.status(404).render('404', { title: 'Penginapan Tidak Ditemukan' });

    const { nama, lokasi, harga_per_malam, fasilitas, deskripsi } = req.body;
    const errors = [];
    const form = { nama, lokasi, harga_per_malam, fasilitas, deskripsi, foto: item.foto };

    if (!nama || !nama.trim()) errors.push('Nama penginapan wajib diisi.');
    if (!lokasi || !lokasi.trim()) errors.push('Lokasi wajib diisi.');
    const harga = Number(harga_per_malam);
    if (harga_per_malam === undefined || harga_per_malam === '' || !Number.isFinite(harga) || harga < 0) {
      errors.push('Harga per malam wajib diisi dan harus angka >= 0.');
    }

    if (errors.length > 0) {
      return res.status(400).render('admin/penginapan-form', {
        title: 'Edit Penginapan - Admin StayKu',
        item: { ...item.toJSON(), ...form },
        errors,
        form,
      });
    }

    if (req.file) {
      const oldFoto = item.foto;
      try {
        item.foto = await saveFile(req.file, 'penginapan');
      } catch (uploadErr) {
        return next(uploadErr);
      }
      if (oldFoto) await deleteFile(oldFoto);
    }

    item.nama = nama.trim();
    item.lokasi = lokasi.trim();
    item.harga_per_malam = Math.round(harga);
    item.fasilitas = parseFasilitas(fasilitas);
    item.deskripsi = (deskripsi || '').trim();
    await item.save();

    res.redirect(303, '/admin/penginapan?msg=' + encodeURIComponent('Penginapan berhasil diperbarui.'));
  } catch (err) {
    next(err);
  }
};

exports.penginapanDelete = async (req, res, next) => {
  try {
    const item = await Penginapan.findByPk(req.params.id);
    if (!item) return res.status(404).render('404', { title: 'Penginapan Tidak Ditemukan' });

    const bookingCount = await Booking.count({ where: { penginapan_id: item.id } });
    if (bookingCount > 0) {
      return res.redirect(303, '/admin/penginapan?msg=' + encodeURIComponent('Tidak bisa dihapus: penginapan ini masih memiliki data booking.'));
    }

    await item.destroy();
    if (item.foto) await deleteFile(item.foto);
    res.redirect(303, '/admin/penginapan?msg=' + encodeURIComponent('Penginapan berhasil dihapus.'));
  } catch (err) {
    next(err);
  }
};
