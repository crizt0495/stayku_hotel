const express = require('express');
const router = express.Router();
const publicController = require('../controllers/publicController');
const { uploadBukti } = require('../middleware/upload');

// Root redirects to admin login (landing page removed)
router.get('/', (req, res) => res.redirect('/admin/login'));

// Detail
router.get('/penginapan/:id', publicController.detail);

// Booking
router.get('/booking/:id', publicController.bookingForm);
router.post('/booking/:id', publicController.bookingSubmit);

// Pembayaran & upload bukti
router.get('/pembayaran/:nomor_booking', publicController.pembayaranPage);
router.post(
  '/pembayaran/:nomor_booking/upload',
  uploadBukti.single('bukti_bayar'),
  publicController.uploadBukti
);

// Cek booking
router.get('/cek-booking', publicController.cekBookingPage);
router.post('/cek-booking', publicController.cekBookingSubmit);

module.exports = router;
