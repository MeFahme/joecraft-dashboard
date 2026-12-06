# Panduan deploy (gratis)

Tiga bagian terpisah: **database** di Neon, **backend** di Render, **frontend** di Vercel (atau Netlify / Cloudflare Pages).
Urutan: database, backend, frontend, lalu satu kali menyambungkan alamatnya.

## 1. Database (Neon)
1. Daftar di neon.com, buat project (region Singapore bila ada), nama database `db_joecraft`.
2. Salin **connection string** (berbentuk `postgresql://...?sslmode=require`).
3. Buka **SQL Editor**, tempel isi `backend/database/db_joecraft.sql`, jalankan. Untuk data contoh, jalankan juga `backend/database/seed_mockup.sql`.
4. Buat akun login dari komputer sendiri: isi `DATABASE_URL` di `backend/.env` dengan connection string itu, lalu `node scripts/buat_pengguna.js email "Nama"`. Setelah itu kosongkan lagi `DATABASE_URL` kalau ingin kembali ke database lokal.

## 2. Backend (Render)
1. render.com, **New → Web Service**, hubungkan repo GitHub, **Root Directory** `backend`, **Build Command** `npm install`, **Start Command** `npm start`, plan **Free**, region Singapore.
2. Environment variables:
   - `DATABASE_URL` = connection string Neon
   - `JWT_SECRET` = teks acak minimal 32 karakter
   - `CORS_ORIGIN` = alamat frontend (isi setelah langkah 3, tanpa garis miring di akhir)
   - `TRUST_PROXY` = `1`
   - `TANGGAL_ACUAN` = `2026-11-09` hanya untuk demo data mockup (kosongkan bila data asli)
   - `BOT_API_KEY` = opsional
3. Setelah jadi, buka `https://<nama-layanan>.onrender.com/api/v1/health`. Harus tampil `"status":"success"`.
4. Layanan gratis tidur setelah 15 menit sepi dan butuh sekitar 1 menit untuk bangun. Buka dulu sebelum presentasi.

## 3. Frontend (Vercel)
1. vercel.com, **Add New → Project**, pilih repo, **Root Directory** `frontend`, framework Vite.
2. Environment variables (dipakai saat build):
   - `VITE_API_URL` = `https://<nama-layanan>.onrender.com/api/v1`
   - `VITE_TANGGAL_ACUAN` = `2026-11-09` hanya untuk demo data mockup
3. Deploy. Salin alamat hasilnya, lalu isi `CORS_ORIGIN` di Render dengan alamat itu dan biarkan Render memulai ulang.
4. Setiap mengubah `VITE_*`, lakukan **Redeploy** karena nilainya ikut tertanam saat build.

## Cek akhir
- Buka alamat frontend di komputer dan HP, masuk dengan akun yang dibuat.
- Dashboard, Riwayat, Estimasi, dan Pengaturan tampil tanpa error.
- Login salah menampilkan pesan, dan setelah 5 kali gagal muncul "Terlalu banyak percobaan".
- Muat ulang halaman `/riwayat` langsung: harus tetap terbuka (bukan 404).
