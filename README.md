# StayKu - Booking Penginapan

Aplikasi web booking penginapan full-stack (Node.js + Express + EJS + MongoDB).

## Fitur

**Tamu**
- Beranda daftar penginapan (foto, nama, lokasi, harga, rating) + pencarian
- Detail penginapan (deskripsi, fasilitas, tipe kamar Standar/Deluxe/Family)
- Form booking dengan validasi backend dan kalkulasi total otomatis
- Nomor booking otomatis format `STAY-YYYYMMDD-XXX`
- Halaman pembayaran (rekening BCA/BRI, batas 1x24 jam) + upload bukti bayar
- Cek status booking dengan nomor booking + nomor WhatsApp

**Admin**
- Login session (`/admin/login`) — default: `admin@stayku.com` / `admin123`
- Dashboard (total booking, menunggu verifikasi, dikonfirmasi, total pendapatan)
- Daftar booking + filter status + pencarian
- Detail booking + lihat bukti bayar + tombol Konfirmasi / Tolak
- CRUD penginapan (tambah, edit, hapus, upload foto)

## Teknologi

- Backend: Node.js, Express.js
- Frontend: EJS + Tailwind CSS (CDN)
- Database: MongoDB + Mongoose
- Upload: Multer (lokal ke `public/uploads/`)
- Session: express-session

## Struktur Folder

```text
.
├── app.js                  # Konfigurasi Express
├── server.js               # Entry point
├── config/
│   └── db.js               # Koneksi MongoDB
├── controllers/
│   ├── publicController.js
│   └── adminController.js
├── models/
│   ├── Penginapan.js
│   └── Booking.js
├── routes/
│   ├── public.js
│   └── admin.js
├── middleware/
│   ├── auth.js
│   └── upload.js
├── views/
│   ├── partials/           # head, nav, footer
│   ├── admin/              # halaman admin
│   └── ...                 # halaman publik
├── public/
│   └── uploads/
│       ├── bukti/          # bukti bayar
│       └── penginapan/     # foto penginapan
├── scripts/
│   └── seed.js             # data contoh
├── .env
└── package.json
```

## Cara Menjalankan

### 1. Prasyarat
- Node.js 18+ (disarankan 20+)
- MongoDB berjalan secara lokal (atau gunakan MongoDB Atlas)

### 2. Install dependency
```bash
npm install
```

### 3. Konfigurasi environment
Edit file `.env` jika perlu:
```env
PORT=3000
MONGO_URI=mongodb://127.0.0.1:27017/stayku
SESSION_SECRET=stayku-secret-ganti-di-production
```

### 4. (Opsional) Isi data contoh
```bash
npm run seed
```

### 5. Jalankan aplikasi
```bash
npm start
```
Buka: http://localhost:3000

## Akun Admin

- URL: http://localhost:3000/admin/login
- Email: `admin@stayku.com`
- Password: `admin123`

## Catatan

- Upload bukti bayar: JPG/PNG/PDF, maks 5MB.
- Upload foto penginapan: JPG/PNG/WebP, maks 5MB.
- Total harga dihitung di backend: `harga_per_malam * jumlah_malam * jumlah_kamar`.
- Tanggal check-out harus lebih besar dari check-in.
- Status booking: `menunggu_verifikasi`, `dikonfirmasi`, `ditolak`.
