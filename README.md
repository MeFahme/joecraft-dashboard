# Dashboard Jo-E Craft

Dashboard web untuk melihat laporan keuangan UMKM **Jo-E Craft**. Proyek capstone Program Asah 2026, tim **A26-CS103**.

Dashboard ini hanya untuk **melihat laporan**. Pencatatan transaksi dilakukan owner lewat pesan teks ke bot WhatsApp.

## Cara kerja

```
Owner kirim pesan WhatsApp  →  Bot (tim AI) mengubah pesan jadi transaksi
        →  Database MySQL  →  Model prediksi (tim DS)  →  Dashboard web (tim FS)
```

## Isi dashboard

| Halaman | Isinya |
|---|---|
| **Dashboard** | Saldo kas bisnis, pemasukan, pengeluaran bisnis, dana tercampur, arus kas per minggu, pengeluaran per kategori, transaksi terbaru, pesan terakhir ke bot |
| **Riwayat** | Semua transaksi dengan filter, halaman, dan unduh CSV (semua baris sesuai filter) |
| **Estimasi** | Perkiraan pengeluaran bulan depan, kisaran, rincian per kategori, tren harga bahan, dan daftar belanja |
| **Pengaturan akun** | Ganti kata sandi sendiri (kata sandi lama dan baru) |
| **Login** | Masuk untuk owner, termasuk halaman lupa kata sandi |

## Teknologi

- **Frontend:** React (Vite), Tailwind CSS v4, Recharts, react-router-dom, Axios
- **Backend:** Node.js, Express, REST API (`/api/v1/*`), validasi masukan dengan Joi
- **Database:** MySQL (sementara; lokal lewat Laragon)

## Struktur folder

```
frontend/    aplikasi React
backend/     server Express
  database/  db_joecraft.sql (struktur) dan seed_mockup.sql (data contoh)
  src/       routes, controllers, utils
Mockup_Dataset_JoECraft_Hybrid_MVP.xlsx   dataset mockup dari tim
```

## Menjalankan di komputer sendiri

Butuh Node.js 20+ dan MySQL (mis. Laragon).

**1. Database.** Nyalakan MySQL, lalu jalankan berurutan lewat HeidiSQL atau phpMyAdmin:

1. `backend/database/db_joecraft.sql` membuat database dan tabel
2. `backend/database/seed_mockup.sql` mengisi data contoh

> `seed_mockup.sql` **mengosongkan tabel transaksi** sebelum mengisinya. Jangan dijalankan di database yang berisi data asli.

**2. Backend.**

```
cd backend
npm install
```

Buat file `backend/.env` dari `backend/.env.example`. Isi `JWT_SECRET` dengan teks acak minimal 32 karakter (server menolak start kalau kosong). Buat dengan:

```
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Buat akun untuk masuk ke dashboard (kata sandi diketik di terminal, disimpan sebagai hash):

```
node scripts/buat_pengguna.js email@contoh.com "Nama Pengguna"
```

Setelah masuk, kata sandi bisa diganti sendiri di halaman **Pengaturan akun**. Kalau lupa, perintah yang sama dipakai untuk **mengatur ulang** kata sandi (kalau emailnya sudah ada). Lalu jalankan server:

```
npm start
```

Cek `http://localhost:5000/api/v1/health`, hasilnya harus `"status":"success"`.

**3. Frontend** (terminal lain).

```
cd frontend
npm install
```

Salin `frontend/.env.example` menjadi `frontend/.env`, lalu:

```
npm run dev
```

Buka alamat yang tampil (biasanya `http://localhost:5173`).

Kalau `VITE_API_URL` dikosongkan, frontend memakai **data contoh** (`frontend/src/data/contoh.js`) tanpa backend, dan badge "Data contoh" tampil. Di mode ini login menerima email apa pun. Di mode ini kondisi khusus bisa dicoba lewat alamat `?simulasi=memuat`, `?simulasi=error`, `?simulasi=kosong`, atau `?simulasi=normal`.

## Variabel lingkungan

| File | Variabel | Keterangan |
|---|---|---|
| `backend/.env` | `PORT` | Port server (default 5000) |
| | `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Koneksi MySQL |
| | `JWT_SECRET` | Wajib, minimal 32 karakter acak untuk menandatangani token login |
| | `JWT_EXPIRES` | Lama sesi login (default `8h`) |
| | `CORS_ORIGIN` | Alamat frontend yang boleh memanggil API, pisahkan dengan koma (default `http://localhost:5173`) |
| | `TANGGAL_ACUAN` | Opsional, khusus demo dengan data mockup (lihat di bawah) |
| | `BOT_API_KEY` | Opsional. Kunci untuk bot WhatsApp mengirim transaksi lewat header `x-api-key` |
| `frontend/.env` | `VITE_API_URL` | Alamat API, mis. `http://localhost:5000/api/v1`. Kosong = data contoh |
| | `VITE_TANGGAL_ACUAN` | Opsional, khusus demo dengan data mockup (lihat di bawah) |

**Demo dengan data mockup.** Data mockup berhenti di 9 November 2026, sedangkan dashboard memakai tanggal hari ini. Supaya tampilannya sama dengan mockup, isi `TANGGAL_ACUAN=2026-11-09` di `backend/.env` dan `VITE_TANGGAL_ACUAN=2026-11-09` di `frontend/.env`, lalu jalankan ulang keduanya. Kosongkan keduanya saat memakai data asli.

File `.env` tidak masuk ke Git. Jangan menyimpan kata sandi atau kunci di dalam repo.

## API

Semua alamat selain `/api/v1/health` dan `/api/v1/login` butuh header `Authorization: Bearer <token>` dari login. Bot WhatsApp bisa memakai `x-api-key` (sesuai `BOT_API_KEY`), tetapi hanya untuk `POST /api/transactions`.

| Metode | Alamat | Fungsi |
|---|---|---|
| GET | `/api/v1/health` | Cek server |
| PUT | `/api/v1/password` | Ganti kata sandi pengguna yang sedang masuk (`{ passwordLama, passwordBaru }`) |
| POST | `/api/v1/login` | Masuk dengan `{ email, password }`, mengembalikan token. Dibatasi 5 kali gagal per 15 menit per IP |
| GET | `/api/v1/summary?bulan=YYYY-MM` | Ringkasan satu bulan untuk Dashboard |
| GET | `/api/v1/transactions` | Semua transaksi, terbaru di atas |
| POST | `/api/v1/transactions` | Tambah transaksi (divalidasi) |
| PUT / DELETE | `/api/v1/transactions/:id` | Ubah / hapus transaksi |
| GET | `/api/v1/forecast` | Perkiraan pengeluaran bulan depan |

## Aturan perhitungan

- Hanya transaksi berstatus **tercatat** yang dihitung. `perlu_dicek` dan `dibatalkan` tidak.
- **Pengeluaran bisnis** = pengeluaran dengan `dipakai_untuk = usaha`, termasuk yang dibayar dari uang pribadi.
- **Saldo kas** = saldo awal + pemasukan − pengeluaran yang `uang_dari = kas_usaha`.
- **Dana tercampur** = uang kas usaha untuk keperluan pribadi + uang pribadi untuk usaha.
- Minggu dihitung **Senin sampai Minggu**. Tanggal memakai zona waktu **WITA**.
- Pemasukan tidak punya `uang_dari` dan `dipakai_untuk`. Pengeluaran wajib mengisinya.
- Kategori: Penjualan, Bahan baku, Upah pengrajin, Ongkir, Kemasan, Keperluan pribadi, Lainnya.

## Status saat ini

Sudah ada:
- Tampilan Dashboard, Riwayat, Estimasi, Pengaturan akun, Login, dan Lupa kata sandi, **responsif** untuk desktop, tablet, dan HP (menu berupa laci di layar kecil, tabel menjadi daftar kartu)
- Backend dengan MySQL, tersambung ke frontend lewat `VITE_API_URL`
- Login sungguhan: akun di tabel `pengguna` (kata sandi di-hash dengan bcrypt), token JWT, semua API terlindungi, CORS dibatasi, pembatas percobaan login
- Forecast dasar (rata-rata bergerak dan daftar kebutuhan bahan), siap diganti hasil model tim DS
- Data contoh dari dataset mockup tim

Belum ada:
- Atur ulang kata sandi otomatis lewat email. Kalau lupa, kata sandi baru dibuat tim pengembang dengan `scripts/buat_pengguna.js`
- HTTPS. Sebelum dipublikasikan, pasang backend di belakang HTTPS agar token dan kata sandi tidak terkirim polos
- Sambungan ke bot WhatsApp dan model prediksi final
- Deploy

## Tim

Tim A26-CS103: Full Stack (dashboard dan API), AI (bot WhatsApp), Data Science (model prediksi).
