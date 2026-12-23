const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { isAdmin, redirectIfLoggedIn } = require('../middleware/auth');
const { uploadBukti, uploadFotoPenginapan } = require('../middleware/upload');

function validId(req, res, next) {
  if (!/^[1-9]\d*$/.test(req.params.id || '')) {
    return res.status(404).render('404', { title: 'Data Tidak Ditemukan' });
  }
  return next();
}

// Auth
router.get('/login', redirectIfLoggedIn, adminController.loginPage);
router.post('/login', redirectIfLoggedIn, adminController.loginSubmit);
router.post('/logout', isAdmin, adminController.logout);
router.get('/logout', isAdmin, adminController.logout);

// Dashboard
router.get('/', isAdmin, (req, res) => res.redirect('/admin/dashboard'));
router.get('/dashboard', isAdmin, adminController.dashboard);

// Input data pelanggan / booking
router.get('/booking/tambah', isAdmin, adminController.bookingForm);
router.post('/booking/tambah', isAdmin, uploadBukti.single('bukti_bayar'), adminController.bookingCreate);
router.get('/booking/export.csv', isAdmin, adminController.bookingExportCsv);
router.get('/booking', isAdmin, adminController.bookingList);
router.get('/booking/:id', isAdmin, validId, adminController.bookingDetail);
router.get('/booking/:id/edit', isAdmin, validId, adminController.bookingEditForm);
router.post('/booking/:id/edit', isAdmin, validId, uploadBukti.single('bukti_bayar'), adminController.bookingEdit);
router.post('/booking/:id/verifikasi', isAdmin, validId, adminController.bookingVerifikasi);
router.post('/booking/:id/lunasi', isAdmin, validId, uploadBukti.single('bukti_pelunasan'), adminController.bookingLunasi);
router.post('/booking/:id/hapus', isAdmin, validId, adminController.bookingDelete);

// CRUD Penginapan
router.get('/penginapan', isAdmin, adminController.penginapanList);
router.get('/penginapan/tambah', isAdmin, adminController.penginapanForm);
router.post('/penginapan/tambah', isAdmin, uploadFotoPenginapan.single('foto'), adminController.penginapanCreate);
router.get('/penginapan/:id/edit', isAdmin, validId, adminController.penginapanForm);
router.post('/penginapan/:id/edit', isAdmin, validId, uploadFotoPenginapan.single('foto'), adminController.penginapanUpdate);
router.post('/penginapan/:id/hapus', isAdmin, validId, adminController.penginapanDelete);

module.exports = router;
