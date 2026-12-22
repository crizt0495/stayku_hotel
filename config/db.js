const { Sequelize } = require('sequelize');

let sequelize;

function getSequelize() {
  if (!sequelize) {
    const databaseUrl = process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/postgres';
    sequelize = new Sequelize(databaseUrl, {
      dialect: 'postgres',
      logging: false,
      dialectOptions: {
        ssl: process.env.DATABASE_URL
          ? { require: true, rejectUnauthorized: false }
          : false,
      },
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
