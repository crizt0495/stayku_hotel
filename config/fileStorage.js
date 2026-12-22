const fs = require('fs');
const path = require('path');
const Upload = require('../models/Upload');
const { baseUploadDir } = require('./uploadPath');

const ALLOWED_SUBDIRS = ['bukti', 'penginapan'];
const MIME_BY_EXT = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.pdf': 'application/pdf',
  '.webp': 'image/webp',
};

function buildFilename(originalname) {
  const ext = path.extname(originalname || '').toLowerCase();
  const base = path
    .basename(originalname || 'file', ext)
    .replace(/[^a-zA-Z0-9-_]/g, '')
    .slice(0, 40) || 'file';
  const rand = Math.random().toString(36).slice(2, 8);
  return `${Date.now()}-${rand}-${base}${ext}`;
}

function isValidKey(subdir, filename) {
  return (
    ALLOWED_SUBDIRS.includes(subdir) &&
    typeof filename === 'string' &&
    /^[a-zA-Z0-9._-]+$/.test(filename) &&
    !filename.includes('..')
  );
}

// Semua upload baru disimpan di PostgreSQL agar persisten di Vercel serverless
// maupun saat dijalankan lokal.
async function saveFile(file, subdir) {
  if (!ALLOWED_SUBDIRS.includes(subdir)) throw new Error('Folder upload tidak valid.');
  if (!file || !file.buffer) throw new Error('File tidak ditemukan.');

  const key = `${subdir}/${buildFilename(file.originalname)}`;
  const mimetype = file.mimetype || MIME_BY_EXT[path.extname(key)] || 'application/octet-stream';

  await Upload.create({ key, mimetype, data: file.buffer });
  return '/uploads/' + key;
}

async function deleteFile(url) {
  if (!url || typeof url !== 'string' || !url.startsWith('/uploads/')) return;
  const [subdir, filename] = url.slice('/uploads/'.length).split('/');
  if (!isValidKey(subdir, filename)) return;

  await Upload.destroy({ where: { key: `${subdir}/${filename}` } }).catch(() => {});

  // Fallback untuk file lama yang mungkin tersimpan di disk lokal
  const diskPath = path.join(baseUploadDir, subdir, filename);
  if (fs.existsSync(diskPath)) {
    try { fs.unlinkSync(diskPath); } catch (e) { /* ignore */ }
  }
}

async function readFile(subdir, filename) {
  if (!isValidKey(subdir, filename)) return null;

  const record = await Upload.findOne({ where: { key: `${subdir}/${filename}` } });
  if (record) {
    return {
      data: Buffer.from(record.data),
      mimetype: record.mimetype || MIME_BY_EXT[path.extname(filename)] || 'application/octet-stream',
    };
  }

  // Fallback untuk file lama di disk lokal (development)
  const diskPath = path.join(baseUploadDir, subdir, filename);
  if (fs.existsSync(diskPath)) {
    return {
      data: fs.readFileSync(diskPath),
      mimetype: MIME_BY_EXT[path.extname(filename)] || 'application/octet-stream',
    };
  }
  return null;
}

module.exports = { saveFile, deleteFile, readFile };
