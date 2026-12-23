const express = require('express');
const { readFile } = require('../config/fileStorage');

const router = express.Router();

router.get('/:subdir/:filename', async (req, res, next) => {
  try {
    const { subdir, filename } = req.params;
    const file = await readFile(subdir, filename);
    if (!file) {
      return res.status(404).render('404', { title: 'File Tidak Ditemukan' });
    }
    res.set({
      'Content-Type': file.mimetype,
      'Content-Length': file.data.length,
      // File upload bersifat privat (hanya admin) agar tidak di-cache CDN/publik
      // dan file yang diganti/dihapus langsung tidak bisa diakses lagi.
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(file.data);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
