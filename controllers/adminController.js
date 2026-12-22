const Penginapan = require('../models/Penginapan');
const Booking = require('../models/Booking');
const fs = require('fs');
const path = require('path');

const ADMIN_EMAIL = 'admin@stayku.com';
const ADMIN_PASSWORD = 'admin123';

function formatCurrency(n) {
  return 'Rp ' + Number(n || 0).toLocaleString('id-ID');
}

exports.loginPage = (req, res) => {
  res.render('admin/login', { title: 'Login Admin - StayKu', error: null, email: '' });
};

exports.loginSubmit = (req, res) => {
  const { email, password } = req.body;
  if (email === ADMIN_EMAIL && password === ADMIN_PASSWORD) {
    req.session.admin = { email: ADMIN_EMAIL, name: 'Administrator' };
    return res.redirect('/admin/dashboard');
  }
  return res.status(401).render('admin/login', {
    title: 'Login Admin - StayKu',
    error: 'Email atau password salah.',
    email: email || '',
  });
};

exports.logout = (req, res) => {
  req.session.destroy(() => {
    res.redirect('/admin/login');
  });
};

exports.dashboard = async (req, res, next) => {
  try {
    const totalBooking = await Booking.countDocuments();
    const menungguVerifikasi = await Booking.countDocuments({ status: 'menunggu_verifikasi' });
    const dikonfirmasi = await Booking.countDocuments({ status: 'dikonfirmasi' });
    const ditolak = await Booking.countDocuments({ status: 'ditolak' });

    const pendapatanAgg = await Booking.aggregate([
      { $match: { status: 'dikonfirmasi' } },
      { $group: { _id: null, total: { $sum: '$total_harga' } } },
    ]);
    const totalPendapatan = pendapatanAgg[0] ? pendapatanAgg[0].total : 0;

    const recentBookings = await Booking.find().sort({ createdAt: -1 }).limit(5).lean();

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
    const filter = {};
    if (status && ['menunggu_verifikasi', 'dikonfirmasi', 'ditolak'].includes(status)) {
      filter.status = status;
    }
    if (q) {
      filter.$or = [
        { nomor_booking: { $regex: q, $options: 'i' } },
        { nama_tamu: { $regex: q, $options: 'i' } },
      ];
    }
    const bookings = await Booking.find(filter).sort({ createdAt: -1 }).lean();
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
    const booking = await Booking.findById(req.params.id).populate('penginapan').lean();
    if (!booking) {
      return res.status(404).render('404', { title: 'Booking Tidak Ditemukan' });
    }
    res.render('admin/booking-detail', {
      title: 'Detail Booking ' + booking.nomor_booking,
      booking,
      formatCurrency,
      message: req.query.msg || null,
    });
  } catch (err) {
    if (err.name === 'CastError') {
      return res.status(404).render('404', { title: 'Booking Tidak Ditemukan' });
    }
    next(err);
  }
};

exports.bookingVerifikasi = async (req, res, next) => {
  try {
    const { aksi } = req.body; // 'konfirmasi' or 'tolak'
    const booking = await Booking.findById(req.params.id);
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
    res.redirect('/admin/booking/' + booking._id + '?msg=' + encodeURIComponent(msg));
  } catch (err) {
    next(err);
  }
};

// ---- CRUD Penginapan ----

exports.penginapanList = async (req, res, next) => {
  try {
    const penginapan = await Penginapan.find().sort({ createdAt: -1 }).lean();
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
      item = await Penginapan.findById(req.params.id).lean();
      if (!item) return res.status(404).render('404', { title: 'Penginapan Tidak Ditemukan' });
    }
    res.render('admin/penginapan-form', {
      title: (item ? 'Edit' : 'Tambah') + ' Penginapan - Admin StayKu',
      item,
      errors: [],
      form: item || {},
    });
  } catch (err) {
    if (err.name === 'CastError') return res.status(404).render('404', { title: 'Penginapan Tidak Ditemukan' });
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
      // cleanup uploaded file if any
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

    res.redirect('/admin/penginapan?msg=' + encodeURIComponent('Penginapan berhasil ditambahkan.'));
  } catch (err) {
    next(err);
  }
};

exports.penginapanUpdate = async (req, res, next) => {
  try {
    const item = await Penginapan.findById(req.params.id);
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
        item: { ...item.toObject(), ...form },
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

    res.redirect('/admin/penginapan?msg=' + encodeURIComponent('Penginapan berhasil diperbarui.'));
  } catch (err) {
    next(err);
  }
};

exports.penginapanDelete = async (req, res, next) => {
  try {
    const item = await Penginapan.findById(req.params.id);
    if (!item) return res.status(404).render('404', { title: 'Penginapan Tidak Ditemukan' });

    // prevent delete if there are bookings? We'll allow but keep booking snapshot safe.
    // Optional: block if has bookings
    const bookingCount = await Booking.countDocuments({ penginapan: item._id });
    if (bookingCount > 0) {
      return res.redirect('/admin/penginapan?msg=' + encodeURIComponent('Tidak bisa dihapus: penginapan ini masih memiliki data booking.'));
    }

    if (item.foto && item.foto.startsWith('/uploads/penginapan/')) {
      const oldPath = path.join(__dirname, '..', 'public', item.foto);
      if (fs.existsSync(oldPath)) {
        try { fs.unlinkSync(oldPath); } catch (e) { /* ignore */ }
      }
    }
    await item.deleteOne();
    res.redirect('/admin/penginapan?msg=' + encodeURIComponent('Penginapan berhasil dihapus.'));
  } catch (err) {
    next(err);
  }
};
