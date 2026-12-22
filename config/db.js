const { Sequelize } = require('sequelize');
const pg = require('pg');

let sequelize;

function getSequelize() {
  if (!sequelize) {
    const databaseUrl = process.env.DATABASE_URL || 'postgres://postgres:postgres@127.0.0.1:5432/postgres';
    sequelize = new Sequelize(databaseUrl, {
      dialect: 'postgres',
      dialectModule: pg,
      logging: false,
      dialectOptions: process.env.DATABASE_URL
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

async function connectDB() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL belum diatur di environment variable Vercel');
  }
  const db = getSequelize();
  await db.authenticate();
  console.log('PostgreSQL terhubung');
  // Sync models (creates tables if not exist). For this project/simple deploy this is fine.
  await db.sync();
  console.log('Database tersinkronisasi');
}

module.exports = { sequelize: sequelizeProxy, connectDB, getSequelize };
