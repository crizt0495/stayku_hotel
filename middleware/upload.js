const path = require('path');
const multer = require('multer');

function fileFilter(allowedExts, allowedMimes) {
  return (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const mimeOk = allowedMimes.includes(file.mimetype);
    const extOk = allowedExts.includes(ext);
    if (mimeOk && extOk) return cb(null, true);
    cb(new Error('Tipe file tidak diizinkan. Hanya: ' + allowedExts.join(', ')));
  };
}

// Buffer in memory, lalu disimpan ke PostgreSQL oleh config/fileStorage.js
// agar upload tetap tersedia di environment serverless (Vercel).
// Batas 4MB (di bawah batas request body Vercel ~4.5MB) agar file terlalu besar
// ditangani aplikasi dengan pesan ramah, bukan halaman 413 dari platform.
const MAX_UPLOAD_SIZE = 4 * 1024 * 1024;

const uploadBukti = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_SIZE },
  fileFilter: fileFilter(['.jpg', '.jpeg', '.png', '.pdf'], [
    'image/jpeg',
    'image/png',
    'application/pdf',
  ]),
});

const uploadFotoPenginapan = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_SIZE },
  fileFilter: fileFilter(['.jpg', '.jpeg', '.png', '.webp'], [
    'image/jpeg',
    'image/png',
    'image/webp',
  ]),
});

module.exports = { uploadBukti, uploadFotoPenginapan };
