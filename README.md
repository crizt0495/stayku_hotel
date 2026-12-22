# StayKu - Booking Penginapan

Aplikasi web booking penginapan full-stack (Node.js + Express + EJS + PostgreSQL/Neon), siap deploy ke Vercel.

## Fitur

**Publik**
- `/` langsung mengarah ke `/admin/login` (tidak ada landing page)
- Detail penginapan (foto, deskripsi, fasilitas, tipe kamar Standar/Deluxe/Family)
- Form booking dengan validasi backend & kalkulasi total: `harga_per_malam * jumlah_malam * jumlah_kamar`
- Nomor booking otomatis `STAY-YYYYMMDD-XXX` (aman dari duplikat saat request bersamaan)
- Halaman pembayaran (BCA/BRI, batas 1 x 24 jam, expired otomatis ditolak) + upload bukti bayar (JPG/PNG/PDF, maks 5MB)
- Cek status booking dengan nomor booking + nomor WhatsApp (normalisasi format nomor)

**Admin**
- Login session (`/admin/login`) — default: `admin` / `admin` (bisa dioverride via `ADMIN_USERNAME` / `ADMIN_PASSWORD`)
- Session tersimpan di PostgreSQL (persisten di Vercel serverless)
- Dashboard (total booking, menunggu verifikasi, dikonfirmasi, pendapatan)
- Daftar booking + filter status + pencarian + detail + konfirmasi/tolak
- CRUD penginapan + upload foto (JPG/PNG/WebP, maks 5MB)

## Teknologi

- Backend: Node.js, Express.js, Sequelize
- Frontend: EJS + Tailwind CSS (CDN), mobile-first
- Database: PostgreSQL (Neon)
- Session: `express-session` + `connect-session-sequelize` (tabel `sessions`)
- Upload: Multer (memory) → disimpan di PostgreSQL (tabel `uploads`) agar persisten di serverless, disajikan melalui `/uploads/:subdir/:filename`

## Struktur Folder

```text
.
├── api/index.js            # Entry Vercel serverless
├── app.js                  # Konfigurasi Express
├── server.js               # Entry lokal
├── vercel.json             # Rewrite & include files Vercel
├── config/
│   ├── db.js               # Koneksi PostgreSQL (Sequelize)
│   ├── uploadPath.js       # Path dasar upload
│   └── fileStorage.js      # Simpan/baca/hapus file di PostgreSQL
├── controllers/
│   ├── publicController.js
│   └── adminController.js
├── models/
│   ├── Penginapan.js
│   ├── Booking.js
│   └── Upload.js
├── routes/
│   ├── public.js
│   ├── admin.js
│   └── uploads.js
├── middleware/
│   ├── auth.js
│   └── upload.js
├── views/                  # Template EJS (publik & admin)
├── public/                 # Asset statis
├── scripts/seed.js         # Data contoh penginapan
├── .env.example
└── package.json
```

## Cara Menjalankan Lokal

### 1. Prasyarat
- Node.js 18+ (disarankan 20+)
- PostgreSQL (mis. Neon)

### 2. Install dependency
```bash
npm install
```

### 3. Konfigurasi environment
Salin `.env.example` ke `.env` lalu isi `DATABASE_URL` dan `SESSION_SECRET`.

### 4. (Opsional) Isi data contoh
```bash
npm run seed
```

### 5. Jalankan aplikasi
```bash
npm start
```
Buka http://localhost:3000 → otomatis diarahkan ke `/admin/login`.

> Saat start, `sequelize.sync()` membuat tabel `penginapans`, `bookings`, `sessions`, dan `uploads` otomatis jika belum ada.

## Deploy ke Vercel

1. Import repository ke Vercel (framework: Other / Node.js).
2. Set Environment Variables (Production & Preview):
   - `DATABASE_URL` = connection string PostgreSQL/Neon
   - `SESSION_SECRET` = string acak yang kuat
   - Opsional: `ADMIN_USERNAME`, `ADMIN_PASSWORD`
3. Deploy. `vercel.json` meneruskan semua route ke `api/index.js`.

## Akun Admin Default

- URL: `/admin/login`
- Username: `admin`
- Password: `admin`

## Catatan

- Upload bukti bayar: JPG/PNG/PDF, maks 5MB; upload foto penginapan: JPG/PNG/WebP, maks 5MB.
- File upload disimpan di database sehingga tidak hilang saat cold start / instance baru di Vercel.
- Status booking: `menunggu_verifikasi`, `dikonfirmasi`, `ditolak`.
- Semua redirect setelah POST memakai `303 See Other` agar kompatibel dengan rewrite Vercel (menghindari 307 yang mempertahankan method POST).
