# Panduan Setup & Aktivasi Bot WhatsApp Jo-E Craft (OpenWA + AI Service + Dashboard)

Dokumen ini adalah panduan langkah demi langkah untuk menyalakan seluruh sistem **Jo-E Craft** di komputer lokal agar **Bot WhatsApp (`+62 821-8972-3884`)** aktif, bisa menerima pesan transaksi, membalas klarifikasi Gemini AI, menyimpan ke database, mengirim file Excel (`.xlsx`) rapi, dan langsung tampil di Dashboard React.

> **Catatan untuk repo `main` (dashboard + backend Express):** panduan awal dari Dwiki (arsip: `PANDUAN_SETUP_BOT_JOECRAFT_versi-awal-flask.pdf`) menyambungkan bot ke backend Flask. Versi ini sudah disesuaikan: bot menyimpan ke **backend Express + PostgreSQL** (folder `backend/`), yaitu database yang sama dengan dashboard, sehingga transaksi dari WhatsApp langsung muncul di Dashboard dan Riwayat. Backend Flask (`backend-flask/`) tidak dipakai di alur ini. Pengiriman ke Google Sheets ditunda.

---

## 0. Prasyarat
Pastikan di laptop/komputer sudah terpasang:
- **Python 3.10+** (`python --version`)
- **Node.js 20+** (`node --version`)
- **PostgreSQL** (database dashboard, lihat `README.md`)
- **Google Chrome** (atau Microsoft Edge) untuk sesi OpenWA
- **API Key Gemini** dari Google AI Studio (`https://aistudio.google.com`)
- **HP dengan WhatsApp nomor bot** (`+62 821-8972-3884`) untuk scan QR Code
- **HP/nomor WA kedua** (owner / tester) untuk mengirim chat uji coba ke nomor bot

---

## 1. Setup & Jalankan `ai-service/` (FastAPI — Port `8001`)

Buka **Terminal 1**:
```powershell
cd capstone_asah_joecraft\ai-service
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
```

Buka `ai-service/.env` lalu pastikan:
- `GEMINI_API_KEY=<isi_api_key_gemini_anda>`
- `AI_SERVICE_API_KEY=dev-local-only-ganti-kunci-min-32-karakter-di-prod` *(harus sama dengan `AI_SERVICE_API_KEY` di `wa-bot/.env`)*

Latih model (cukup 1x, atau ulangi jika `dataset_chat_umkm.csv` diperbarui):
```powershell
python training\train.py --data ..\data\dataset_chat_umkm.csv
```

Jalankan server `ai-service`:
```powershell
uvicorn app.main:app --host 127.0.0.1 --port 8001
```
Verifikasi: buka `http://127.0.0.1:8001/health` → harus muncul `{"status":"ok","model_loaded":true,...}`.

---

## 2. Setup & Jalankan `backend/` (Express + PostgreSQL — Port `5000`)

Siapkan database dan backend seperti di [`README.md`](../README.md) (buat database `db_joecraft`, jalankan `db_joecraft.sql` dan `seed_mockup.sql`). Lalu di **Terminal 2**:
```powershell
cd capstone_asah_joecraft\backend
npm install
copy .env.example .env
```

Buka `backend/.env` lalu isi:
- `DB_PASSWORD=<kata sandi PostgreSQL Anda>`
- `JWT_SECRET=<min. 32 karakter acak>` dan `BOT_API_KEY=<min. 24 karakter acak>`. Buat keduanya dengan:
  ```powershell
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```
- *(Opsional, hanya untuk demo dengan data mockup yang berhenti 9 Nov 2026)* `TANGGAL_ACUAN=2026-11-09` agar transaksi dari bot masuk ke bulan yang sama dengan data contoh.

Buat akun login dashboard (kata sandi diketik di terminal): `node scripts/buat_pengguna.js owner@joecraft.id "Pemilik"`

Jalankan server `backend`:
```powershell
npm start
```
Verifikasi: buka `http://127.0.0.1:5000/api/v1/health` → harus muncul `{"status":"success",...}`.

---

## 3. Setup & Aktifkan Bot WhatsApp `wa-bot/` (OpenWA)

Buka **Terminal 3**:
```powershell
cd capstone_asah_joecraft\wa-bot
npm install
copy .env.example .env
```

Buka `wa-bot/.env` lalu periksa:
```env
WA_SESSION_ID=joecraft-bot
WA_HEADLESS=false
WA_USE_CHROME=true

# WAJIB diisi nomor WA owner/tester (format 628xxx, pisah koma) sebelum live!
# Jika dikosongkan, semua chat pribadi bisa mencoba (hanya untuk dev lokal).
WA_ALLOWED_NUMBERS=

AI_SERVICE_URL=http://127.0.0.1:8001
AI_SERVICE_API_KEY=dev-local-only-ganti-kunci-min-32-karakter-di-prod

BACKEND_URL=http://127.0.0.1:5000
# Harus sama persis dengan BOT_API_KEY di backend/.env
BACKEND_API_KEY=<isi sama dengan BOT_API_KEY>
```

Jalankan bot:
```powershell
npm start
```

### Langkah Scan QR Code (Aktivasi Nomor Bot)
1. Jendela **Google Chrome** akan terbuka otomatis menampilkan halaman WhatsApp Web + QR Code (QR juga tampil di terminal).
2. Di HP yang memakai nomor bot **`+62 821-8972-3884`**:
   - Buka **WhatsApp** → ketuk menu titik tiga (⋮) / **Pengaturan** → **Perangkat Tertaut (Linked Devices)** → **Tautkan Perangkat**.
   - Scan QR Code di jendela Chrome / terminal.
3. Tunggu sampai terminal menampilkan:
   `OpenWA Bot Jo-E Craft aktif dan siap menerima pesan!`
4. **Penting:** Biarkan bot menyala minimal **5 menit** setelah scan pertama agar sesi multi-device tersimpan sempurna di `wa-bot/session/` (setelah itu saat restart tidak perlu scan QR ulang).

---

## 4. Jalankan Dashboard Web `frontend/` (React — Port `5173`)

Buka **Terminal 4**:
```powershell
cd capstone_asah_joecraft\frontend
npm install
npm run dev
```
1. Buka `http://localhost:5173`.
2. Login dengan akun yang dibuat di Bagian 2 (`scripts/buat_pengguna.js`). Isi `frontend/.env` dengan `VITE_API_URL=http://localhost:5000/api/v1` agar dashboard membaca backend.

---

## 5. Checklist Pengujian End-to-End di WhatsApp

Dari HP lain (nomor owner/tester), kirim pesan berikut ke nomor bot **`+62 821-8972-3884`**:

| Pesan Uji ke Bot WA | Hasil yang Diharapkan |
|---|---|
| `/help` | Bot membalas panduan singkat cara pakai & daftar perintah |
| `jual pouch ulap doyo 2 tunai 1jt3` | Bot membalas transaksi tercatat (`Rp1.300.000`, `Penjualan`, `masuk`) + tersimpan ke PostgreSQL & langsung muncul di Dashboard/Riwayat |
| `pake uang pribadi beli pewarna 320rb` | Bot mencatat pengeluaran usaha dari `uang_pribadi` → masuk ke kartu **Dana tercampur** di Dashboard |
| `bayar tadi 75` | Bot menandai status `perlu_dicek` dan membalas **pertanyaan klarifikasi natural dari Gemini** |
| `/rekap` | Bot membalas ringkasan saldo kas, pemasukan, pengeluaran bisnis, dan dana tercampur |
| `/insight` | Bot membalas narasi saran & peringatan keuangan dari Gemini AI |
| `/excel` | Bot mengirim langsung file **Excel (`.xlsx`) rapi** (2 sheet: `Transaksi` & `Ringkasan`) di chat WA |
| `/sheet` | Bot mengirim link Google Sheets bila `GOOGLE_SHEETS_URL` diisi di `wa-bot/.env`; jika tidak, bot menyarankan `/excel` |

> **Pesan yang tidak lengkap:** kalau nominal terbaca nol (misalnya hanya `halo`), bot membalas tetapi **tidak menyimpan** apa pun. Kalau nominalnya ada tetapi datanya meragukan (misalnya `bayar tadi 75`), catatan tetap disimpan dengan status **Perlu dicek**. Pemilik memperbaikinya di dashboard: buka **Riwayat**, tekan **Periksa** pada baris itu, betulkan jenis (masuk atau keluar), nominal, kategori, dan sumber uang, lalu **Setujui** (atau **Hapus** bila catatannya salah). Baris Perlu dicek tidak dihitung di laporan sampai disetujui. Membalas pertanyaan bot dengan pesan baru (misalnya `320rb`) membuat catatan **baru**, tidak memperbaiki catatan sebelumnya.

---

## 6. Troubleshooting Cepat

| Masalah | Solusi |
|---|---|
| QR Code tidak muncul / timeout saat `npm start` | Pastikan Google Chrome terpasang, `WA_USE_CHROME=true`, dan `WA_HEADLESS=false` di `wa-bot/.env`. Hapus folder `wa-bot/session/` lalu jalankan `npm start` ulang. |
| Bot membalas *"belum terhubung ke server AI"* | Pastikan Terminal 1 (`ai-service` port `8001`) dan Terminal 2 (`backend` port `5000`) sedang menyala, dan `AI_SERVICE_API_KEY` di `wa-bot/.env` sama persis dengan di `ai-service/.env`. |
| Chat masuk tapi bot diam saja | Cek apakah chat dikirim di grup (bot sengaja mengabaikan grup) atau nomor pengirim belum dimasukkan ke `WA_ALLOWED_NUMBERS` di `wa-bot/.env`. |
| Balasan klarifikasi / `/insight` memakai kalimat template | Cek `GEMINI_API_KEY` di `ai-service/.env` (pastikan aktif dan ada koneksi internet). |
| Bot membalas *"Backend menolak kunci bot (401)"* atau *"BACKEND_API_KEY belum diisi"* | Isi `BACKEND_API_KEY` di `wa-bot/.env` sama persis dengan `BOT_API_KEY` di `backend/.env`, lalu restart backend dan bot. |
| Jangan pernah commit file `.env` atau folder `wa-bot/session/` | Keduanya sudah masuk `.gitignore` agar API key dan sesi WhatsApp bot tidak bocor ke GitHub. |
