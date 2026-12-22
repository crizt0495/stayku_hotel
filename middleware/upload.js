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
const uploadBukti = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: fileFilter(['.jpg', '.jpeg', '.png', '.pdf'], [
    'image/jpeg',
    'image/png',
    'application/pdf',
  ]),
});

const uploadFotoPenginapan = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: fileFilter(['.jpg', '.jpeg', '.png', '.webp'], [
    'image/jpeg',
    'image/png',
    'image/webp',
  ]),
});

module.exports = { uploadBukti, uploadFotoPenginapan };
