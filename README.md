# Sistem Pencatatan Keuangan & Dashboard Jo-E Craft (Tim A26-CS103)

Aplikasi web terpadu untuk UMKM kerajinan **Jo-E Craft** yang mengubah pesan transaksi santai (lewat **WhatsApp Bot** atau **Catat Cepat di Web**) menjadi tabel keuangan terstruktur, dashboard arus kas real-time, file **Excel (`.xlsx`) rapi**, sinkronisasi **Google Sheets 2 arah**, dan **Estimasi pengeluaran bahan baku**.

Dokumentasi lengkap: [docs/PRD_JoECraft_V1.md](docs/PRD_JoECraft_V1.md) · [tasks/plan.md](tasks/plan.md)

## Struktur Monorepo

```text
capstone_asah_joecraft/
├── backend/                 # Python Flask API, SQLAlchemy, Gemini LLM, Excel, Google Sheets, Meta WA
│   ├── app.py               # Entry point & seluruh REST API (/api/*)
│   ├── config.py            # Konfigurasi .env, enum resmi, timezone WITA
│   ├── models.py            # Model DB: Transaksi, Konfigurasi, RiwayatBahanBaku, User
│   ├── services/            # llm_parser, summary, export, forecast, sheets, whatsapp
│   ├── scripts/             # import_excel.py (impor Transaksi, Bahan Baku, Konfigurasi)
│   ├── tests/               # Unit & integration test suite (pytest)
│   ├── requirements.txt
│   └── .env.example
├── frontend/                # React 19 + Vite + Tailwind v4 + Recharts
├── data/                    # Dataset awal Mockup_Dataset_JoECraft_Hybrid_MVP.xlsx
├── docs/                    # PRD V1.1
└── tasks/                   # Implementation plan & checklist
```

## Menjalankan Secara Lokal

### 1. Backend (Flask + SQLite)

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate            # Windows
# source .venv/bin/activate       # macOS / Linux

pip install -r requirements.txt
copy .env.example .env            # Windows (atau cp di macOS/Linux)
```

Buka `backend/.env` lalu isi minimal `GEMINI_API_KEY` (dari Google AI Studio).

Impor dataset awal (opsional, idempotent — aman dijalankan ulang):
```bash
python scripts/import_excel.py ../data/Mockup_Dataset_JoECraft_Hybrid_MVP.xlsx
```

Jalankan server backend (port default `8000`):
```bash
python app.py
```

### 2. Frontend (React + Vite)

Di terminal terpisah:
```bash
cd frontend
npm install
npm run dev
```

Buka `http://localhost:5173`. Vite sudah dikonfigurasi mem-proxy `/api/*` ke `http://127.0.0.1:8000`.

**Akun login default lokal** (dapat diubah di `backend/.env`):
- **Email:** `owner@joecraft.id`
- **Kata sandi:** `joecraft123`

---

## Fitur Utama V1

1. **Dashboard Ringkasan (`/`)**: Saldo kas bisnis, pemasukan, pengeluaran bisnis, dana tercampur (uang usaha ↔ pribadi), arus kas mingguan, donat kategori, 5 transaksi terbaru, dan 3 pesan bot terakhir. Hanya menghitung transaksi berstatus `tercatat`.
2. **Riwayat Transaksi (`/riwayat`)**: Filter tanggal, kategori, sumber/tujuan dana, status, pencarian teks, tombol **Edit / Verifikasi** baris `perlu_dicek`, serta tombol **Catat cepat** (Web AI & Simulator WA Bot).
3. **Export Excel (`.xlsx`) Rapi & CSV**: Unduh file `.xlsx` 2 sheet (`Transaksi` terformat Rupiah + highlight status, dan `Ringkasan` arus kas bulanan) sesuai filter aktif.
4. **Sinkronisasi Google Sheets 2 Arah**:
   - Atur `GOOGLE_SHEETS_ENABLED=true`, `GOOGLE_SHEETS_SPREADSHEET_ID`, dan simpan file JSON service account di `backend/service-account.json` (bagikan spreadsheet ke email service account sebagai *Editor*).
   - Transaksi baru/edit otomatis didorong (`DB → Sheets`). Jika owner melakukan revisi manual di Google Sheets, klik **Tarik dari Sheets** di halaman Riwayat (`POST /api/sheets/pull`).
5. **Estimasi Bahan Baku (`/estimasi`)**: Baseline *Moving Average* pengeluaran bulanan & daftar belanja bahan baku (modular di `backend/services/forecast_service.py`, siap diganti model ML tim DS).
6. **Meta WhatsApp Cloud API + Simulator Lokal**:
   - Untuk uji lokal tanpa akun Meta: buka modal **Catat cepat → Simulator WA Bot** (mendukung pesan transaksi maupun perintah `/rekap`, `/excel`, `/sheet`).
   - Untuk uji live Meta Cloud API dari lokal: jalankan tunnel `cloudflared tunnel --url http://127.0.0.1:8000`, lalu daftarkan `https://<url-tunnel>/api/webhook/whatsapp` dan `WA_VERIFY_TOKEN` di Meta Developer Console.

---

## Pengujian & Build

```bash
# Backend unit & integration tests
cd backend
pytest -v

# Frontend lint & production build
cd frontend
npm run lint
npm run build
```
