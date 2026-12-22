const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

// Menyimpan file upload di database agar tetap persisten di Vercel serverless
// (filesystem /tmp bersifat sementara antar invocation).
const Upload = sequelize.define(
  'Upload',
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    key: { type: DataTypes.STRING, allowNull: false, unique: true },
    mimetype: { type: DataTypes.STRING, allowNull: false },
    data: { type: DataTypes.BLOB, allowNull: false },
  },
  {
    tableName: 'uploads',
    timestamps: true,
  }
);

module.exports = Upload;
