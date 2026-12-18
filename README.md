# Dashboard Jo-E Craft

Dashboard web untuk melihat laporan keuangan UMKM **Jo-E Craft**. Proyek capstone Program Asah 2026, tim **A26-CS103**.

Dashboard ini hanya untuk **melihat laporan**. Pencatatan transaksi dilakukan owner lewat pesan teks ke bot WhatsApp.

## Cara kerja

```
Owner kirim pesan WhatsApp  →  Bot (tim AI) mengubah pesan jadi transaksi
        →  Database PostgreSQL  →  Model prediksi (tim DS)  →  Dashboard web (tim FS)
```

## Isi dashboard

| Halaman | Isinya |
|---|---|
| **Dashboard** | Saldo kas bisnis, pemasukan, pengeluaran bisnis, dana tercampur, arus kas per minggu, pengeluaran per kategori, transaksi terbaru, pesan terakhir ke bot |
| **Riwayat** | Semua transaksi dengan filter, halaman, dan unduh Excel (.xlsx, sudah rapi) atau CSV (titik koma), keduanya berisi semua baris sesuai filter |
| **Estimasi** | Perkiraan pengeluaran bulan depan, kisaran, rincian per kategori, tren harga bahan, dan daftar belanja |
| **Pengaturan akun** | Ganti kata sandi sendiri (kata sandi lama dan baru) |
| **Login** | Masuk untuk owner, termasuk halaman lupa kata sandi |

## Teknologi

- **Frontend:** React (Vite), Tailwind CSS v4, Recharts, react-router-dom, Axios
- **Backend:** Node.js, Express, REST API (`/api/v1/*`), validasi masukan dengan Joi
- **Database:** PostgreSQL (lokal, atau Neon untuk versi online)

## Struktur folder

```
frontend/    aplikasi React
backend/     server Express
  database/  db_joecraft.sql (struktur) dan seed_mockup.sql (data contoh)
  src/       routes, controllers, utils
ai-service/  layanan FastAPI tim AI: membaca pesan transaksi dengan model klasifikasi, balasan klarifikasi dan insight (Gemini)
backend-flask/ backend Flask buatan tim AI (WhatsApp, Gemini, Google Sheets, ekspor Excel); disimpan utuh, belum dipakai dashboard
ds-pipeline/ pipeline forecasting dan hasil prediksi dari tim Data Science
tasks/       rencana implementasi tim AI
docs/        dokumen kerja tim: dataset mockup, System Requirements, checklist tech stack, daftar tugas
```

## Menjalankan di komputer sendiri

Butuh Node.js 20+ dan PostgreSQL 14+ (lokal atau akun gratis di Neon).

**1. Database.** Buat database kosong bernama `db_joecraft` (lokal: `createdb db_joecraft`; Neon: pakai database bawaan), lalu jalankan berurutan lewat `psql`, pgAdmin, atau SQL Editor Neon:

1. `backend/database/db_joecraft.sql` membuat tipe, tabel, dan pengaturan awal
2. `backend/database/seed_mockup.sql` mengisi data contoh

Contoh lewat `psql`: `psql -U postgres -d db_joecraft -f backend/database/db_joecraft.sql -f backend/database/seed_mockup.sql`

Di Windows, `psql` dan `createdb` biasanya belum dikenal di terminal. Pakai alamat lengkapnya (mis. `& "C:\Program Files\PostgreSQL\17\bin\psql.exe"`, sesuaikan nomor versi), atau jalankan kedua file SQL lewat pgAdmin (Query Tool).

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
| | `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Koneksi PostgreSQL lokal |
| | `DATABASE_URL` | Alamat koneksi dari Neon/layanan cloud (menggantikan `DB_*` bila diisi) |
| | `JWT_SECRET` | Wajib, minimal 32 karakter acak untuk menandatangani token login |
| | `JWT_EXPIRES` | Lama sesi login (default `8h`) |
| | `CORS_ORIGIN` | Alamat frontend yang boleh memanggil API, pisahkan dengan koma (default `http://localhost:5173`) |
| | `TANGGAL_ACUAN` | Opsional, khusus demo dengan data mockup (lihat di bawah) |
| | `BOT_API_KEY` | Opsional. Kunci untuk bot WhatsApp mengirim transaksi lewat header `x-api-key` |
| | `OWNER_EMAIL` | Opsional. Email akun pemilik yang direset oleh perintah `/lupapassword` di bot WhatsApp. Kosong = perintah mati |
| `frontend/.env` | `VITE_API_URL` | Alamat API, mis. `http://localhost:5000/api/v1`. Kosong = data contoh |
| | `VITE_TANGGAL_ACUAN` | Opsional, khusus demo dengan data mockup (lihat di bawah) |

**Demo dengan data mockup.** Data mockup berhenti di 9 November 2026, sedangkan dashboard memakai tanggal hari ini. Supaya tampilannya sama dengan mockup, isi `TANGGAL_ACUAN=2026-11-09` di `backend/.env` dan `VITE_TANGGAL_ACUAN=2026-11-09` di `frontend/.env`, lalu jalankan ulang keduanya. Kosongkan keduanya saat memakai data asli.

File `.env` tidak masuk ke Git. Jangan menyimpan kata sandi atau kunci di dalam repo.

## API

Semua alamat selain `/api/v1/health` dan `/api/v1/login` butuh header `Authorization: Bearer <token>` dari login. Bot WhatsApp bisa memakai `x-api-key` (sesuai `BOT_API_KEY`), tetapi hanya untuk rute bot (transaksi, ringkasan, ekspor) dan `POST /api/v1/bot/reset-password`.

| Metode | Alamat | Fungsi |
|---|---|---|
| GET | `/api/v1/health` | Cek server |
| PUT | `/api/v1/password` | Ganti kata sandi pengguna yang sedang masuk (`{ passwordLama, passwordBaru }`) |
| POST | `/api/v1/login` | Masuk dengan `{ email, password }`, mengembalikan token. Dibatasi 5 kali gagal per 15 menit per IP |
| GET | `/api/v1/summary?bulan=YYYY-MM` | Ringkasan satu bulan untuk Dashboard |
| GET | `/api/v1/transactions` | Semua transaksi, terbaru di atas |
| POST | `/api/v1/transactions` | Tambah transaksi (divalidasi) |
| PUT / DELETE | `/api/v1/transactions/:id` | Ubah / hapus transaksi |
| GET | `/api/v1/forecast` | Perkiraan pengeluaran bulan depan. Memakai hasil model tim DS (`ds-pipeline/prediksi.json`, lokasi bisa diubah lewat `PREDIKSI_DS_PATH`) bila file valid dan untuk bulan yang dibutuhkan (`sumber: model_ds`); jika tidak, memakai rata-rata sederhana (`sumber: rata_rata`) |
| GET | `/api/v1/insight` | Saran keuangan untuk kartu di Dashboard. Backend meneruskan angka bulan itu (dan prediksi DS bila ada) ke `ai-service` (`POST /ai/insight`), dengan batas waktu 25 detik (`AI_SERVICE_TIMEOUT_MS`). Saran disimpan di tabel `insight_ai` (jalankan `backend/database/migrasi_001_insight_ai.sql` sekali pada database yang sudah berjalan) dan dipakai ulang selama angkanya sama; jawaban cadangan (bukan Gemini) ditampilkan dulu lalu diperbarui Gemini di belakang layar. Tanpa tabel itu, endpoint tetap jalan dengan cache memori (jawaban Gemini 6 jam, cadangan 5 menit). Bila `AI_SERVICE_URL`/`AI_SERVICE_API_KEY` kosong atau layanan AI mati, jawabannya `data: null` dan kartu disembunyikan |

## Aturan perhitungan

- Hanya transaksi berstatus **tercatat** yang dihitung. `perlu_dicek` dan `dibatalkan` tidak.
- **Pengeluaran bisnis** = pengeluaran dengan `dipakai_untuk = usaha`, termasuk yang dibayar dari uang pribadi.
- **Saldo kas** = saldo awal + pemasukan − pengeluaran yang `uang_dari = kas_usaha`.
- **Dana tercampur** = uang kas usaha untuk keperluan pribadi + uang pribadi untuk usaha.
- Minggu dihitung **Senin sampai Minggu**. Tanggal memakai zona waktu **WITA**.
- Pemasukan tidak punya `uang_dari` dan `dipakai_untuk`. Pengeluaran wajib mengisinya.
- Kategori: Penjualan, Bahan baku, Upah pengrajin, Ongkir, Kemasan, Keperluan pribadi, Lainnya.

## Layanan tim AI

- **`ai-service/`** adalah layanan terpisah (FastAPI, `POST /ai/parse-chat` dan `POST /ai/insight`). Cara menjalankan, daftar model, dan tabel perbandingan ada di [`ai-service/README.md`](ai-service/README.md). Tanpa kunci Gemini, pembacaan pesan tetap jalan dengan model klasifikasi, sedangkan balasan klarifikasi dan insight memakai kalimat cadangan berbasis aturan.
- **`wa-bot/`** adalah bot WhatsApp (OpenWA). Pesan dibaca oleh `ai-service`, lalu disimpan lewat backend Express ke **PostgreSQL yang sama dengan dashboard**, jadi transaksi dari WhatsApp langsung muncul di Riwayat dan Dashboard. Bot memakai kunci `BOT_API_KEY` (bukan kata sandi pemilik) dan hanya boleh memakai `POST /transactions`, `POST /transactions/batch`, `GET /summary`, dan `GET /export.xlsx`. Panduan lengkap: [`docs/PANDUAN_SETUP_BOT_JOECRAFT.md`](docs/PANDUAN_SETUP_BOT_JOECRAFT.md).
- **`backend-flask/`** adalah backend Python tim AI (SQLite, Gemini langsung, Google Sheets, webhook WhatsApp). Dokumentasinya ada di [`docs/PRD_JoECraft_V1.md`](docs/PRD_JoECraft_V1.md). Folder ini tidak dipakai oleh dashboard maupun `wa-bot`. Sinkronisasi ke Google Sheets ditunda.

## Status saat ini

Sudah ada:
- Tampilan Dashboard, Riwayat, Estimasi, Pengaturan akun, Login, dan Lupa kata sandi, **responsif** untuk desktop, tablet, dan HP (menu berupa laci di layar kecil, tabel menjadi daftar kartu)
- Backend dengan PostgreSQL, tersambung ke frontend lewat `VITE_API_URL`
- Login sungguhan: akun di tabel `pengguna` (kata sandi di-hash dengan bcrypt), token JWT, semua API terlindungi, CORS dibatasi, pembatas percobaan login
- Forecast dasar (rata-rata bergerak dan daftar kebutuhan bahan), siap diganti hasil model tim DS
- Data contoh dari dataset mockup tim
- Bot WhatsApp tersambung ke backend Express dan PostgreSQL (simpan transaksi, `/rekap`, `/insight`, `/excel`)
- Halaman Riwayat: tombol **Periksa** pada transaksi Perlu dicek untuk membetulkan jenis (masuk atau keluar), nominal, kategori, dan sumber uang lalu menyetujuinya, atau menghapusnya
- Halaman Estimasi memakai hasil model tim DS (`ds-pipeline/prediksi.json`) bila berlaku untuk bulan yang dibutuhkan, dengan cadangan rata-rata sederhana dan label sumbernya
- Kartu **Saran keuangan** di Dashboard (ringkasan dan saran dari ai-service, Gemini bila aktif, dengan cadangan aturan; hasilnya disimpan di tabel `insight_ai`)
- Sudah di-deploy: frontend di Vercel, backend dan ai-service di Render, database di Neon (HTTPS dari layanan masing-masing)
- Bot WhatsApp sudah diuji dengan nomor sungguhan dan Gemini, termasuk alur Perlu dicek lalu Periksa di dashboard

Belum ada:
- Bot WhatsApp yang berjalan terus-menerus tanpa komputer. OpenWA membutuhkan Chrome dan sesi WhatsApp di komputer yang menyala, sehingga belum bisa di-deploy ke layanan gratis. Rencana: pindah ke WhatsApp Cloud API resmi (Meta)
- Pembaruan otomatis model prediksi. `prediksi.json` dibuat manual dengan `forecast_pipeline.py` setiap akhir bulan, dan sementara baru berisi Desember 2026
- Atur ulang kata sandi lewat email. Sementara, pemilik bisa mengirim `/lupapassword` ke bot WhatsApp (butuh bot menyala dan `OWNER_EMAIL` terisi), atau tim pengembang membuat kata sandi baru dengan `scripts/buat_pengguna.js`
- Pencatatan transaksi dari dashboard. Pencatatan hanya lewat bot WhatsApp (komponen Catat Cepat dari kerja tim ada di `frontend/src/components/ModalCatatCepat.jsx`, tetapi belum dipasang dan belum tersambung ke backend Express)
- Uji dengan pemilik UMKM sungguhan (dijadwalkan 24 sampai 31 Desember 2026)
- `backend-flask/` adalah versi lama dari kerja tim AI dan tidak dipakai; arsitektur yang berjalan adalah Express, PostgreSQL, dan FastAPI (ai-service)

## Tim

Tim A26-CS103: Full Stack (dashboard dan API), AI (bot WhatsApp), Data Science (model prediksi).

### Memperbarui perkiraan (tim DS)

Jalankan `ds-pipeline/forecast_pipeline.py` setiap akhir bulan lalu simpan hasilnya ke `ds-pipeline/prediksi.json`. Backend hanya memakainya jika field `bulan` sama dengan bulan yang diperkirakan; kalau belum diperbarui, halaman Estimasi otomatis memakai rata-rata sederhana dan menampilkan sumbernya. Saat deploy dengan root `backend/`, taruh file itu di server dan isi `PREDIKSI_DS_PATH`.
