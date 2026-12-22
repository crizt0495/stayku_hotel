const path = require('path');
const fs = require('fs');

const isVercel = !!process.env.VERCEL;
const baseUploadDir = isVercel
  ? path.join('/tmp', 'uploads')
  : path.join(__dirname, '..', 'public', 'uploads');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function getUploadDir(subdir) {
  const dir = path.join(baseUploadDir, subdir);
  ensureDir(dir);
  return dir;
}

module.exports = { baseUploadDir, getUploadDir, isVercel };
