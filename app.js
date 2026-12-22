const path = require('path');
const express = require('express');
const session = require('express-session');
const SequelizeStore = require('connect-session-sequelize')(session.Store);
const { sequelize } = require('./config/db');

const publicRoutes = require('./routes/public');
const adminRoutes = require('./routes/admin');
const { baseUploadDir } = require('./config/uploadPath');

const app = express();

// Needed on Vercel/proxy so secure cookies & req.protocol work correctly
app.set('trust proxy', 1);

// View engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Body parsing
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Static files
app.use(express.static(path.join(__dirname, 'public')));
// Uploaded files (local: public/uploads, Vercel: /tmp/uploads)
app.use('/uploads', express.static(baseUploadDir));

// Session (Postgres-backed so login persists across serverless invocations)
const sessionStore = new SequelizeStore({
  db: sequelize,
  expiration: 1000 * 60 * 60 * 8,
  checkExpirationInterval: 1000 * 60 * 15,
});

let sessionStoreReady = null;
function ensureSessionStore() {
  if (!sessionStoreReady) {
    sessionStoreReady = sessionStore.sync().catch((err) => {
      sessionStoreReady = null;
      throw err;
    });
  }
  return sessionStoreReady;
}

app.use((req, res, next) => {
  ensureSessionStore().then(() => next()).catch(next);
});

app.use(
  session({
    secret: process.env.SESSION_SECRET || 'stayku-secret',
    resave: false,
    saveUninitialized: false,
    store: sessionStore,
    cookie: {
      maxAge: 1000 * 60 * 60 * 8, // 8 jam
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    },
  })
);

// Expose session user to views
app.use((req, res, next) => {
  res.locals.admin = req.session.admin || null;
  res.locals.currentPath = req.path;
  next();
});

// Routes
app.use('/', publicRoutes);
app.use('/admin', adminRoutes);

// 404
app.use((req, res) => {
  res.status(404).render('404', { title: 'Halaman Tidak Ditemukan' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err);
  // Multer file size / type errors
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).render('error', {
      title: 'File Terlalu Besar',
      message: 'Ukuran file maksimal 5MB.',
      backUrl: req.get('Referrer') || '/',
    });
  }
  if (err.message && err.message.includes('Tipe file tidak diizinkan')) {
    return res.status(400).render('error', {
      title: 'Tipe File Tidak Valid',
      message: err.message,
      backUrl: req.get('Referrer') || '/',
    });
  }
  res.status(500).render('error', {
    title: 'Terjadi Kesalahan',
    message: 'Terjadi kesalahan pada server. Silakan coba lagi.',
    backUrl: '/',
  });
});

module.exports = app;
