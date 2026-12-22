const path = require('path');
const fs = require('fs');
const multer = require('multer');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function makeStorage(subdir) {
  const dest = path.join(__dirname, '..', 'public', 'uploads', subdir);
  ensureDir(dest);
  return multer.diskStorage({
    destination: (req, file, cb) => cb(null, dest),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const base = path
        .basename(file.originalname, ext)
        .replace(/[^a-zA-Z0-9-_]/g, '')
        .slice(0, 40) || 'file';
      cb(null, `${Date.now()}-${base}${ext}`);
    },
  });
}

function fileFilter(allowedExts, allowedMimes) {
  return (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const mimeOk = allowedMimes.includes(file.mimetype);
    const extOk = allowedExts.includes(ext);
    if (mimeOk && extOk) return cb(null, true);
    cb(new Error('Tipe file tidak diizinkan. Hanya: ' + allowedExts.join(', ')));
  };
}

const uploadBukti = multer({
  storage: makeStorage('bukti'),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: fileFilter(['.jpg', '.jpeg', '.png', '.pdf'], [
    'image/jpeg',
    'image/png',
    'application/pdf',
  ]),
});

const uploadFotoPenginapan = multer({
  storage: makeStorage('penginapan'),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: fileFilter(['.jpg', '.jpeg', '.png', '.webp'], [
    'image/jpeg',
    'image/png',
    'image/webp',
  ]),
});

module.exports = { uploadBukti, uploadFotoPenginapan };
