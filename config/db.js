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

async function connectDB() {
  if (!hasDatabaseUrl()) {
    throw new Error('DATABASE_URL belum diatur di environment variable Vercel. Tambahkan di Project Settings > Environment Variables lalu redeploy.');
  }
  const db = getSequelize();
  await db.authenticate();
  if (!synced) {
    if (!syncPromise) {
      syncPromise = db.sync().then(() => {
        synced = true;
        console.log('Database tersinkronisasi');
      }).catch((err) => {
        syncPromise = null;
        throw err;
      });
    }
    await syncPromise;
  }
  console.log('PostgreSQL terhubung');
}

module.exports = { sequelize: sequelizeProxy, connectDB, getSequelize };
