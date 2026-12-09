# Panduan Setup & Aktivasi Bot WhatsApp Jo-E Craft (OpenWA + AI Service + Dashboard)

Dokumen ini adalah panduan langkah demi langkah untuk menyalakan seluruh sistem **Jo-E Craft** di komputer lokal agar **Bot WhatsApp (`+62 821-8972-3884`)** aktif, bisa menerima pesan transaksi, membalas klarifikasi Gemini AI, menyimpan ke database/Google Sheets, mengirim file Excel (`.xlsx`) rapi, dan langsung tampil di Dashboard React.

> **Catatan penyesuaian untuk repo `main` (dashboard + backend Express):** di panduan ini folder `backend/` berarti **backend Flask**. Di `main`, folder itu bernama **`backend-flask/`** (sedangkan `backend/` berisi Express + PostgreSQL untuk dashboard). Jadi ganti `cd ...\backend` menjadi `cd ...\backend-flask` pada Bagian 2. Saat ini bot WhatsApp menyimpan ke database Flask, dan dashboard `frontend/` membaca dari Express, sehingga keduanya belum memakai database yang sama (lihat README bagian "Layanan tim AI").

---

## 0. Prasyarat
Pastikan di laptop/komputer sudah terpasang:
- **Python 3.10+** (`python --version`)
- **Node.js 20+** (`node --version`)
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

## 2. Setup & Jalankan `backend/` (Flask + Database — Port `8000`)

Buka **Terminal 2**:
```powershell
cd capstone_asah_joecraft\backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
```

Buka `backend/.env` lalu atur:
- `GEMINI_API_KEY=<isi_api_key_gemini_anda>`
- *(Opsional — untuk Google Sheets 2 Arah)*:
  - `GOOGLE_SHEETS_ENABLED=true`
  - `GOOGLE_SHEETS_SPREADSHEET_ID=<id_spreadsheet_dari_url>`
  - Simpan file JSON Service Account Google Cloud di `backend/service-account.json`, lalu share Google Sheets ke email `client_email` di JSON tersebut sebagai **Editor**.

Impor data awal (opsional, aman jika dijalankan ulang):
```powershell
python scripts\import_excel.py ..\data\Mockup_Dataset_JoECraft_Hybrid_MVP.xlsx
```

Jalankan server `backend`:
```powershell
python app.py
```
Verifikasi: buka `http://127.0.0.1:8000/api/health` → harus muncul `{"ok":true,"service":"joecraft-backend"}`.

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

BACKEND_URL=http://127.0.0.1:8000
BACKEND_LOGIN_EMAIL=owner@joecraft.id
BACKEND_LOGIN_PASSWORD=joecraft123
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
2. Login dengan akun lokal default:
   - **Email:** `owner@joecraft.id`
   - **Kata sandi:** `joecraft123`

---

## 5. Checklist Pengujian End-to-End di WhatsApp

Dari HP lain (nomor owner/tester), kirim pesan berikut ke nomor bot **`+62 821-8972-3884`**:

| Pesan Uji ke Bot WA | Hasil yang Diharapkan |
|---|---|
| `/help` | Bot membalas panduan singkat cara pakai & daftar perintah |
| `jual pouch ulap doyo 2 tunai 1jt3` | Bot membalas transaksi tercatat (`Rp1.300.000`, `Penjualan`, `masuk`) + tersimpan ke DB & langsung muncul di Dashboard/Riwayat |
| `pake uang pribadi beli pewarna 320rb` | Bot mencatat pengeluaran usaha dari `uang_pribadi` → masuk ke kartu **Dana tercampur** di Dashboard |
| `bayar tadi 75` | Bot menandai status `perlu_dicek` dan membalas **pertanyaan klarifikasi natural dari Gemini** |
| `/rekap` | Bot membalas ringkasan saldo kas, pemasukan, pengeluaran bisnis, dan dana tercampur |
| `/insight` | Bot membalas narasi saran & peringatan keuangan dari Gemini AI |
| `/excel` | Bot mengirim langsung file **Excel (`.xlsx`) rapi** (2 sheet: `Transaksi` & `Ringkasan`) di chat WA |
| `/sheet` | Bot mengirim link Google Sheets (jika Google Sheets sync sudah diaktifkan) |

---

## 6. Troubleshooting Cepat

| Masalah | Solusi |
|---|---|
| QR Code tidak muncul / timeout saat `npm start` | Pastikan Google Chrome terpasang, `WA_USE_CHROME=true`, dan `WA_HEADLESS=false` di `wa-bot/.env`. Hapus folder `wa-bot/session/` lalu jalankan `npm start` ulang. |
| Bot membalas *"belum terhubung ke server AI"* | Pastikan Terminal 1 (`ai-service` port `8001`) dan Terminal 2 (`backend` port `8000`) sedang menyala, dan `AI_SERVICE_API_KEY` di `wa-bot/.env` sama persis dengan di `ai-service/.env`. |
| Chat masuk tapi bot diam saja | Cek apakah chat dikirim di grup (bot sengaja mengabaikan grup) atau nomor pengirim belum dimasukkan ke `WA_ALLOWED_NUMBERS` di `wa-bot/.env`. |
| Balasan klarifikasi / `/insight` memakai kalimat template | Cek `GEMINI_API_KEY` di `ai-service/.env` (pastikan aktif dan ada koneksi internet). |
| Jangan pernah commit file `.env` atau folder `wa-bot/session/` | Keduanya sudah masuk `.gitignore` agar API key dan sesi WhatsApp bot tidak bocor ke GitHub. |
