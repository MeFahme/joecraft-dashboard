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
| **Login** | Masuk untuk owner, termasuk halaman lupa kata sandi |

## Teknologi

- **Frontend:** React (Vite), Tailwind CSS v4, Recharts, react-router-dom
- **Backend:** Node.js, Express, REST API (`/api/*`)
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

Buat file `backend/.env` (lihat `backend/.env.example`), lalu:

```
npm start
```

Cek `http://localhost:5000/api/health`, hasilnya harus `"status":"success"`.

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

Kalau `VITE_API_URL` dikosongkan, frontend memakai **data contoh** (`frontend/src/data/contoh.js`) tanpa backend, dan badge "Data contoh" tampil. Di mode ini kondisi khusus bisa dicoba lewat alamat `?simulasi=memuat`, `?simulasi=error`, `?simulasi=kosong`, atau `?simulasi=normal`.

## Variabel lingkungan

| File | Variabel | Keterangan |
|---|---|---|
| `backend/.env` | `PORT` | Port server (default 5000) |
| | `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Koneksi MySQL |
| `frontend/.env` | `VITE_API_URL` | Alamat API, mis. `http://localhost:5000/api`. Kosong = data contoh |

File `.env` tidak masuk ke Git. Jangan menyimpan kata sandi atau kunci di dalam repo.

## API

| Metode | Alamat | Fungsi |
|---|---|---|
| GET | `/api/health` | Cek server |
| GET | `/api/summary?bulan=YYYY-MM` | Ringkasan satu bulan untuk Dashboard |
| GET | `/api/transactions` | Semua transaksi, terbaru di atas |
| POST | `/api/transactions` | Tambah transaksi (divalidasi) |
| PUT / DELETE | `/api/transactions/:id` | Ubah / hapus transaksi |
| GET | `/api/forecast` | Perkiraan pengeluaran bulan depan |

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
- Tampilan Dashboard, Riwayat, Estimasi, Login, dan Lupa kata sandi (desktop)
- Backend dengan MySQL, tersambung ke frontend lewat `VITE_API_URL`
- Forecast dasar (rata-rata bergerak dan daftar kebutuhan bahan), siap diganti hasil model tim DS
- Data contoh dari dataset mockup tim

Belum ada:
- **Login sungguhan.** Login di frontend masih tiruan dan backend belum punya autentikasi. Jangan dipublikasikan sebelum ini selesai.
- Pembatasan CORS (saat ini terbuka untuk semua asal)
- Sambungan ke bot WhatsApp dan model prediksi final
- Tampilan responsif untuk HP
- Deploy

## Tim

Tim A26-CS103: Full Stack (dashboard dan API), AI (bot WhatsApp), Data Science (model prediksi).
