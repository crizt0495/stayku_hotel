const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const Penginapan = sequelize.define(
  'Penginapan',
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    nama: { type: DataTypes.STRING, allowNull: false },
    lokasi: { type: DataTypes.STRING, allowNull: false },
    harga_per_malam: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    foto: { type: DataTypes.STRING, allowNull: false, defaultValue: '' },
    fasilitas: { type: DataTypes.JSON, allowNull: false, defaultValue: [] },
    deskripsi: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
  },
  {
    tableName: 'penginapans',
    timestamps: true,
  }
);

module.exports = Penginapan;
