const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { isAdmin, redirectIfLoggedIn } = require('../middleware/auth');
const { uploadBukti, uploadFotoPenginapan } = require('../middleware/upload');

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
router.get('/booking/:id', isAdmin, adminController.bookingDetail);
router.get('/booking/:id/edit', isAdmin, adminController.bookingEditForm);
router.post('/booking/:id/edit', isAdmin, uploadBukti.single('bukti_bayar'), adminController.bookingEdit);
router.post('/booking/:id/verifikasi', isAdmin, adminController.bookingVerifikasi);
router.post('/booking/:id/lunasi', isAdmin, uploadBukti.single('bukti_pelunasan'), adminController.bookingLunasi);
router.post('/booking/:id/hapus', isAdmin, adminController.bookingDelete);

// CRUD Penginapan
router.get('/penginapan', isAdmin, adminController.penginapanList);
router.get('/penginapan/tambah', isAdmin, adminController.penginapanForm);
router.post('/penginapan/tambah', isAdmin, uploadFotoPenginapan.single('foto'), adminController.penginapanCreate);
router.get('/penginapan/:id/edit', isAdmin, adminController.penginapanForm);
router.post('/penginapan/:id/edit', isAdmin, uploadFotoPenginapan.single('foto'), adminController.penginapanUpdate);
router.post('/penginapan/:id/hapus', isAdmin, adminController.penginapanDelete);

module.exports = router;
