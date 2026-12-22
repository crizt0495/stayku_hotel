const { Op, fn, col } = require('sequelize');
const Penginapan = require('../models/Penginapan');
const Booking = require('../models/Booking');
const fs = require('fs');
const path = require('path');

const ADMIN_USERNAME = 'admin';
const ADMIN_PASSWORD = 'admin';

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

    const recentBookings = await Booking.findAll({
      order: [['createdAt', 'DESC']],
      limit: 5,
      raw: true,
    });

    res.render('admin/dashboard', {
      title: 'Dashboard Admin - StayKu',
      stats: { totalBooking, menungguVerifikasi, dikonfirmasi, ditolak, totalPendapatan },
      recentBookings,
      formatCurrency,
    });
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
      ];
    }
    const bookings = await Booking.findAll({ where, order: [['createdAt', 'DESC']], raw: true });
    res.render('admin/bookings', {
      title: 'Daftar Booking - Admin StayKu',
      bookings,
      filterStatus: status,
      q,
      formatCurrency,
    });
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
      title: 'Detail Booking ' + booking.nomor_booking,
      booking: booking.toJSON(),
      formatCurrency,
      message: req.query.msg || null,
    });
  } catch (err) {
    next(err);
  }
};

exports.bookingVerifikasi = async (req, res, next) => {
  try {
    const { aksi } = req.body; // 'konfirmasi' or 'tolak'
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
    if (harga_per_malam === undefined || harga_per_malam === '' || Number.isNaN(harga) || harga < 0) {
      errors.push('Harga per malam wajib diisi dan harus angka >= 0.');
    }
    if (!req.file) errors.push('Foto penginapan wajib diupload.');

    if (errors.length > 0) {
      if (req.file) {
        const p = path.join(__dirname, '..', 'public', 'uploads', 'penginapan', req.file.filename);
        if (fs.existsSync(p)) fs.unlinkSync(p);
      }
      return res.status(400).render('admin/penginapan-form', {
        title: 'Tambah Penginapan - Admin StayKu',
        item: null,
        errors,
        form,
      });
    }

    await Penginapan.create({
      nama: nama.trim(),
      lokasi: lokasi.trim(),
      harga_per_malam: harga,
      foto: '/uploads/penginapan/' + req.file.filename,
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
    if (harga_per_malam === undefined || harga_per_malam === '' || Number.isNaN(harga) || harga < 0) {
      errors.push('Harga per malam wajib diisi dan harus angka >= 0.');
    }

    if (errors.length > 0) {
      if (req.file) {
        const p = path.join(__dirname, '..', 'public', 'uploads', 'penginapan', req.file.filename);
        if (fs.existsSync(p)) fs.unlinkSync(p);
      }
      return res.status(400).render('admin/penginapan-form', {
        title: 'Edit Penginapan - Admin StayKu',
        item: { ...item.toJSON(), ...form },
        errors,
        form,
      });
    }

    // If new photo uploaded, replace old one
    if (req.file) {
      if (item.foto && item.foto.startsWith('/uploads/penginapan/')) {
        const oldPath = path.join(__dirname, '..', 'public', item.foto);
        if (fs.existsSync(oldPath)) {
          try { fs.unlinkSync(oldPath); } catch (e) { /* ignore */ }
        }
      }
      item.foto = '/uploads/penginapan/' + req.file.filename;
    }

    item.nama = nama.trim();
    item.lokasi = lokasi.trim();
    item.harga_per_malam = harga;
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

    if (item.foto && item.foto.startsWith('/uploads/penginapan/')) {
      const oldPath = path.join(__dirname, '..', 'public', item.foto);
      if (fs.existsSync(oldPath)) {
        try { fs.unlinkSync(oldPath); } catch (e) { /* ignore */ }
      }
    }
    await item.destroy();
    res.redirect(303, '/admin/penginapan?msg=' + encodeURIComponent('Penginapan berhasil dihapus.'));
  } catch (err) {
    next(err);
  }
};
