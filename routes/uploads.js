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
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(file.data);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
