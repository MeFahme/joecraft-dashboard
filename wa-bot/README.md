# Jo-E Craft WhatsApp Bot (`wa-bot/` — OpenWA)

Bridge WhatsApp berbasis **`@open-wa/wa-automate`** (scan QR Code, tanpa perlu verifikasi Meta Developer) yang menghubungkan nomor bot **`+62 821-8972-3884`** langsung ke:
- **`ai-service/` (FastAPI, port `8001`)** untuk preprocessing, klasifikasi transaksi, klarifikasi Gemini, dan insight keuangan.
- **`backend/` (Express + PostgreSQL, port `5000`)**, database yang sama dengan dashboard, untuk menyimpan transaksi, `/rekap`, dan kirim file **Excel (`.xlsx`) rapi** langsung ke chat WA. Bot masuk dengan `BACKEND_API_KEY` yang sama dengan `BOT_API_KEY` di `backend/.env`.

## Cara Menjalankan Lokal

1. Pastikan `ai-service` (port `8001`) dan `backend` (port `5000`, dengan `BOT_API_KEY` terisi di `backend/.env`) sudah menyala.
2. Pasang dependensi & siapkan `.env`:
   ```powershell
   cd wa-bot
   npm install
   copy .env.example .env
   ```
   *(Opsional)* Isi `WA_ALLOWED_NUMBERS` dengan nomor WA owner Jo-E Craft (format `628xxx`, pisah koma) agar hanya nomor terdaftar yang dilayani.
3. Jalankan bot:
   ```powershell
   npm start
   ```
4. **Scan QR Code** yang muncul di terminal menggunakan WhatsApp nomor bot **`+62 821-8972-3884`** (*Perangkat Tertaut / Linked Devices*).

## Perintah di Chat WhatsApp
- Kirim pesan transaksi bebas, misal: `jual pouch ulap doyo 2 tunai 1jt3` atau `pake uang pribadi beli pewarna 320rb`
- `/rekap` — ringkasan saldo kas, pemasukan, pengeluaran bisnis, dan dana tercampur bulan ini
- `/insight` — saran & peringatan keuangan naratif dari Gemini AI
- `/excel` — kirim langsung file Excel (`.xlsx`) rapi (Sheet `Transaksi` & `Ringkasan`) ke chat WA
- `/sheet` — kirim link Google Sheets Jo-E Craft (isi `GOOGLE_SHEETS_URL` di `.env`; sinkronisasi otomatis ke Sheets ditunda)
- `/lupapassword` — buat kata sandi sementara untuk masuk dashboard (akun pemilik, sesuai `OWNER_EMAIL` di backend; dibatasi 3 kali per jam)
- `/help` — panduan singkat untuk owner

## Pengujian
```powershell
npm test
```
