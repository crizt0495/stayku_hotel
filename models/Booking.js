const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const Penginapan = require('./Penginapan');

const Booking = sequelize.define(
  'Booking',
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    nomor_booking: { type: DataTypes.STRING, allowNull: false, unique: true },
    penginapan_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: 'penginapans', key: 'id' },
    },
    nama_penginapan: { type: DataTypes.STRING, allowNull: false },
    harga_per_malam: { type: DataTypes.INTEGER, allowNull: false },
    nama_tamu: { type: DataTypes.STRING, allowNull: false },
    wa: { type: DataTypes.STRING, allowNull: false },
    email: { type: DataTypes.STRING, allowNull: false },
    check_in: { type: DataTypes.DATEONLY, allowNull: false },
    check_out: { type: DataTypes.DATEONLY, allowNull: false },
    jumlah_tamu: { type: DataTypes.INTEGER, allowNull: false },
    jumlah_kamar: { type: DataTypes.INTEGER, allowNull: false },
    tipe_kamar: {
      type: DataTypes.ENUM('Standar', 'Deluxe', 'Family'),
      allowNull: false,
    },
    total_harga: { type: DataTypes.INTEGER, allowNull: false },
    jenis_pembayaran: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'lunas', // 'lunas' | 'dp'
    },
    jumlah_dp: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    sisa_bayar: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    bukti_bayar: { type: DataTypes.STRING, allowNull: false, defaultValue: '' },
    catatan: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
    status: {
      type: DataTypes.ENUM('menunggu_verifikasi', 'dikonfirmasi', 'ditolak'),
      allowNull: false,
      defaultValue: 'menunggu_verifikasi',
    },
  },
  {
    tableName: 'bookings',
    timestamps: true,
  }
);

Penginapan.hasMany(Booking, { foreignKey: 'penginapan_id', as: 'bookings' });
Booking.belongsTo(Penginapan, { foreignKey: 'penginapan_id', as: 'penginapan' });

module.exports = Booking;
