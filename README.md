# StayKu - Input Data Pelanggan & Bukti Bayar

Aplikasi web **khusus admin** untuk mencatat pelanggan yang sudah booking, menyimpan bukti pembayaran, dan mengelola data penginapan. Dibangun dengan Node.js + Express + EJS + PostgreSQL (Neon), siap deploy ke Vercel.

## Alur Aplikasi

1. Buka `/` → otomatis diarahkan ke `/admin/login`
2. Login (`admin` / `admin`)
3. **Input Pelanggan** (`/admin/booking/tambah`): isi data pelanggan, pilih penginapan, tanggal check-in/check-out, tipe & jumlah kamar, status, total pembayaran (atau hitung otomatis), dan **upload bukti bayar** (JPG/PNG/PDF, maks 5MB)
4. **Data Pelanggan** (`/admin/booking`): lihat/filter/cari semua data, buka detail untuk melihat bukti bayar, **Konfirmasi / Tolak**, **Edit Data**, dan **Hapus**
5. **Penginapan** (`/admin/penginapan`): CRUD penginapan + upload foto (JPG/PNG/WebP, maks 5MB)

Semua data pelanggan, bukti bayar, dan foto penginapan disimpan di PostgreSQL; akses file/upload hanya untuk admin yang sudah login.

## Teknologi

- Backend: Node.js, Express.js, Sequelize
- Frontend: EJS + Tailwind CSS (CDN), mobile-first
- Database: PostgreSQL (Neon)
- Session: `express-session` + `connect-session-sequelize` (tabel `Sessions`, persisten di serverless)
- Upload: Multer (memory) → PostgreSQL (tabel `uploads`), disajikan melalui `/uploads/:subdir/:filename`

## Struktur Folder

```text
.
├── api/index.js            # Entry Vercel serverless
├── app.js                  # Konfigurasi Express
├── server.js               # Entry lokal
├── vercel.json             # Rewrite & include files Vercel
├── config/
│   ├── db.js               # Koneksi PostgreSQL
│   ├── uploadPath.js       # Path dasar upload
│   └── fileStorage.js      # Simpan/baca/hapus file di PostgreSQL
├── controllers/
│   └── adminController.js
├── helpers/
│   └── booking.js          # Validasi & kalkulasi booking
├── models/
│   ├── Penginapan.js
│   ├── Booking.js
│   └── Upload.js
├── routes/
│   ├── admin.js
│   └── uploads.js
├── middleware/
│   ├── auth.js
│   └── upload.js
├── views/                  # Template EJS admin
├── public/                 # Asset statis
├── scripts/seed.js         # Data contoh penginapan
├── .env.example
└── package.json
```

## Cara Menjalankan Lokal

```bash
npm install
cp .env.example .env   # isi DATABASE_URL & SESSION_SECRET
npm run seed           # opsional: data contoh penginapan
npm start              # http://localhost:3000 -> /admin/login
```

Saat start, `sequelize.sync()` otomatis membuat tabel `penginapans`, `bookings`, `Sessions`, dan `uploads`.

## Deploy ke Vercel

Set Environment Variables (Production & Preview):
- `DATABASE_URL` = connection string PostgreSQL/Neon
- `SESSION_SECRET` = string acak yang kuat
- Opsional: `ADMIN_USERNAME`, `ADMIN_PASSWORD` (default `admin` / `admin`)

Lalu `vercel --prod --yes` (atau import repo di dashboard Vercel).

## Catatan

- Redirect pasca-POST memakai `303 See Other` agar kompatibel dengan rewrite Vercel.
- Nomor booking otomatis `STAY-YYYYMMDD-XXX` dengan proteksi duplikat.
- Total pembayaran default = `harga_per_malam × jumlah_malam × jumlah_kamar`, bisa dioverride manual oleh admin.
- Upload disimpan di database agar tidak hilang saat cold start / pindah instance Vercel.
