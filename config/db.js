const { Sequelize } = require('sequelize');
const pg = require('pg');

let sequelize;

function hasDatabaseUrl() {
  return !!process.env.DATABASE_URL;
}

function getSequelize() {
  if (!sequelize) {
    const databaseUrl = process.env.DATABASE_URL;
    // Use a harmless dummy URL when env is missing so model definitions can load
    // without crashing at import time. connectDB() will throw a clear error.
    sequelize = new Sequelize(databaseUrl || 'postgres://placeholder:placeholder@127.0.0.1:5432/placeholder', {
      dialect: 'postgres',
      dialectModule: pg,
      logging: false,
      dialectOptions: databaseUrl
        ? {
            ssl: {
              require: true,
              rejectUnauthorized: false,
            },
          }
        : {},
      pool: {
        max: 5,
        min: 0,
        idle: 10000,
        acquire: 30000,
      },
    });
  }
  return sequelize;
}

// Lazy proxy so existing `require` style still works
const sequelizeProxy = new Proxy({}, {
  get(_, prop) {
    return getSequelize()[prop];
  },
});

let synced = false;
let syncPromise = null;

async function ensureBookingPaymentColumns(db) {
  // Migrasi aman untuk DB yang sudah ada (sync() tidak menambah kolom baru).
  const qi = db.getQueryInterface();
  const table = await qi.describeTable('bookings').catch(() => null);
  if (!table) return; // tabel belum ada (fresh db) - sync() akan membuatnya

  const q = (sql) => db.query(sql);
  if (!table.jenis_pembayaran) {
    await q(`ALTER TABLE "bookings" ADD COLUMN "jenis_pembayaran" VARCHAR(10) NOT NULL DEFAULT 'lunas';`);
  }
  if (!table.jumlah_dp) {
    await q(`ALTER TABLE "bookings" ADD COLUMN "jumlah_dp" INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!table.sisa_bayar) {
    await q(`ALTER TABLE "bookings" ADD COLUMN "sisa_bayar" INTEGER NOT NULL DEFAULT 0;`);
  }
  // Normalisasi data lama: anggap sudah lunas
  await q(`UPDATE "bookings" SET "jenis_pembayaran"='lunas', "jumlah_dp"="total_harga", "sisa_bayar"=0 WHERE "jumlah_dp"=0 AND "sisa_bayar"=0 AND "jenis_pembayaran"='lunas';`);
}

async function connectDB() {
  if (!hasDatabaseUrl()) {
    throw new Error('DATABASE_URL belum diatur di environment variable Vercel. Tambahkan di Project Settings > Environment Variables lalu redeploy.');
  }
  const db = getSequelize();
  await db.authenticate();
  if (!synced) {
    if (!syncPromise) {
      syncPromise = db.sync()
        .then(() => ensureBookingPaymentColumns(db))
        .then(() => {
          synced = true;
          console.log('Database tersinkronisasi');
        })
        .catch((err) => {
          syncPromise = null;
          throw err;
        });
    }
    await syncPromise;
  }
  console.log('PostgreSQL terhubung');
}

module.exports = { sequelize: sequelizeProxy, connectDB, getSequelize };
