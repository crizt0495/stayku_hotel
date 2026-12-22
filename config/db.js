const { Sequelize } = require('sequelize');

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  // will be checked on connect
}

const sequelize = new Sequelize(databaseUrl || '', {
  dialect: 'postgres',
  logging: false,
  dialectOptions: {
    ssl: {
      require: true,
      rejectUnauthorized: false,
    },
  },
});

async function connectDB() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL belum diatur di file .env');
  }
  await sequelize.authenticate();
  console.log('PostgreSQL terhubung');
  // Sync models (creates tables if not exist). For this project/simple deploy this is fine.
  await sequelize.sync();
  console.log('Database tersinkronisasi');
}

module.exports = { sequelize, connectDB };
