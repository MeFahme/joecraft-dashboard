# Implementation Plan & Task Breakdown: Jo-E Craft — V1

**Source Spec:** [PRD_JoECraft_V1.md](file:///C:/Users/asus/.gemini/antigravity/brain/dd32c51d-f285-4b85-8718-09bd11d6b2e3/PRD_JoECraft_V1.md)  
**Target Monorepo:** `C:\Users\asus\.gemini\antigravity\scratch\capstone_asah_joecraft` (`backend/` Flask + `frontend/` React Vite)

---

## Ringkasan & Keputusan Arsitektur

Rencana ini menggabungkan engine AI pencatat transaksi dari `text-to-table` ke dalam folder `backend/` pada repositori utama `capstone_asah_joecraft` (menggantikan kerangka Node.js yang masih kosong), lalu menyambungkannya ke frontend React yang sudah ada secara bertahap lewat **irisan vertikal (vertical slices)**.

- **Proxy Lokal Vite → Flask:** Menambahkan proxy `/api` → `http://127.0.0.1:8000` di `frontend/vite.config.js` agar HTTP-only session cookie autentikasi bekerja mulus di lokal tanpa kendala lintas-origin.
- **Keamanan & Isolasi Eksternal:** Integrasi Gemini API, Google Sheets (`gspread`), dan Meta WhatsApp Cloud API diisolasi di folder `backend/services/` dengan *graceful degradation* & mock test, sehingga seluruh fitur tetap bisa dijalankan dan diuji 100% di lokal bahkan sebelum kredensial eksternal diisi.
- **Konvensi File Rencana:** Setelah rencana ini disetujui, file `docs/PRD_JoECraft_V1.md`, `tasks/plan.md`, dan `tasks/todo.md` juga akan disimpan di dalam repositori `capstone_asah_joecraft`.

---

## Grafik Ketergantungan (Dependency Graph)

```mermaid
flowchart TD
    T1["Task 1: Monorepo Backend + DB Models + Import Excel"] --> T2["Task 2: Auth API + Vite Proxy + Login UI"]
    T1 --> T3["Task 3: LLM Parser + CRUD Transaksi API"]
    T3 --> T4["Task 4: Summary Service + /api/summary & /api/months"]
    T2 --> T5["Task 5: Integrasi Dashboard, Riwayat (Edit & Catat Cepat)"]
    T4 --> T5
    T4 --> T6["Task 6: Export Excel (.xlsx) Rapi & CSV + Tombol UI"]
    T3 --> T7["Task 7: Google Sheets 2-Way Sync + Tombol Pull UI"]
    T4 --> T8["Task 8: Forecast Baseline (Moving Average) + Estimasi UI"]
    T6 --> T9["Task 9: Meta WhatsApp Cloud API + Simulator Lokal"]
    T7 --> T9
    T5 --> T10["Task 10: Dokumentasi Lokal & Full E2E Verification"]
    T8 --> T10
    T9 --> T10
```

---

## Daftar Task & Checkpoint

### Phase 1: Foundation — Monorepo, Database & Autentikasi

#### Task 1: Inisialisasi Backend Flask, Model DB & Skrip Impor Excel
**Deskripsi:** Mengganti kerangka `backend/package.json` kosong dengan struktur aplikasi Flask modular (`app.py`, `config.py`, `models.py`), menyalin dataset `Mockup_Dataset_JoECraft_Hybrid_MVP.xlsx` ke `data/`, dan memperluas `import_excel.py` agar mengimpor 3 sheet (`Transaksi`, `Riwayat_Bahan_Baku`, `Konfigurasi`) sekaligus membuat user awal (`owner@joecraft.id`).

- **Acceptance Criteria:**
  - [ ] `backend/` memiliki `app.py`, `config.py`, `models.py`, `requirements.txt`, `.env.example`, dan `GET /api/health` mengembalikan `200 OK`.
  - [ ] Tabel `transaksi`, `konfigurasi`, `riwayat_bahan_baku`, dan `users` otomatis terbentuk di SQLite (`joecraft.db`).
  - [ ] `python scripts/import_excel.py` berhasil mengimpor 140 baris `Transaksi`, 72 baris `Riwayat_Bahan_Baku`, dan parameter `Konfigurasi` (`saldo_awal = 2780000`) tanpa duplikat jika dijalankan ulang.
- **Verifikasi:**
  - [ ] `pytest backend/tests/test_models.py` lulus.
  - [ ] Manual check: jalankan `import_excel.py` 2x (kali ke-2 aman/idempotent).
- **Dependencies:** None
- **Files likely touched:** `backend/app.py`, `backend/config.py`, `backend/models.py`, `backend/scripts/import_excel.py`, `backend/requirements.txt`, `backend/.env.example`, `backend/tests/test_models.py`, `data/Mockup_Dataset_JoECraft_Hybrid_MVP.xlsx`
- **Scope:** Medium

---

#### Task 2: Autentikasi Sesi Flask + Vite Proxy + Integrasi Login React
**Deskripsi:** Menambahkan endpoint `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, decorator `@login_required`, mengonfigurasi Vite proxy `/api` → `http://127.0.0.1:8000`, serta mengganti dummy auth `localStorage` di `PenyediaAuth.jsx` dan `Login.jsx` agar memanggil API Flask.

- **Acceptance Criteria:**
  - [ ] Login dengan kredensial benar mengembalikan `200` + set HTTP-only session cookie; kredensial salah mengembalikan `401`.
  - [ ] Endpoint data terproteksi mengembalikan `401 Unauthorized` jika belum login.
  - [ ] `Login.jsx` menampilkan pesan error dari backend jika password salah, dan `Layout.jsx` tombol Keluar memanggil `/api/auth/logout`.
- **Verifikasi:**
  - [ ] `pytest backend/tests/test_auth.py` lulus.
  - [ ] `cd frontend && npm run lint && npm run build` lulus.
- **Dependencies:** Task 1
- **Files likely touched:** `backend/app.py`, `backend/tests/test_auth.py`, `frontend/vite.config.js`, `frontend/src/auth/PenyediaAuth.jsx`, `frontend/src/pages/Login.jsx`
- **Scope:** Medium

#### Checkpoint 1: Foundation Verified
- [ ] Semua test `test_models.py` dan `test_auth.py` lulus.
- [ ] Frontend build bersih dan alur Login → Dashboard → Logout berjalan lewat session cookie Flask lokal.

---

### Phase 2: Core Ingestion, Ringkasan Keuangan & Integrasi Dashboard/Riwayat

#### Task 3: Layanan LLM Parser & API CRUD Transaksi
**Deskripsi:** Memindahkan dan merapikan `SYSTEM_PROMPT`, `amounts_in()`, `normalisasi()` dari `text-to-table/app.py` ke `backend/services/llm_parser.py`, serta menyediakan endpoint `POST /api/proses`, `GET /api/transaksi` (dengan filter tanggal, kategori, sumber/tujuan dana, status, pencarian `q`), `PATCH /api/transaksi/<nomor>`, dan `DELETE /api/transaksi/<nomor>`.

- **Acceptance Criteria:**
  - [ ] `amounts_in()` dan `normalisasi()` lulus seluruh kasus uji (`430rb`, `1jt3`, `Rp 1.500.000`, nominal `< 1000`, selisih angka → `perlu_dicek`, `uang_pribadi`/`pribadi`, `dibatalkan`).
  - [ ] `GET /api/transaksi` mendukung filter query params sesuai kebutuhan `Riwayat.jsx` (tanpa hard-limit 500 yang memotong data filter).
  - [ ] `PATCH /api/transaksi/<nomor>` memvalidasi enum & menolak pengubahan kolom read-only (`tanggal`, `jam`, `pesan_asli`).
- **Verifikasi:**
  - [ ] `pytest backend/tests/test_llm_parser.py backend/tests/test_transaksi_api.py` lulus (dengan mock Gemini client).
- **Dependencies:** Task 1, Task 2
- **Files likely touched:** `backend/services/llm_parser.py`, `backend/app.py`, `backend/tests/test_llm_parser.py`, `backend/tests/test_transaksi_api.py`
- **Scope:** Medium

---

#### Task 4: Layanan Ringkasan Keuangan (`summary_service.py`) & API Dashboard
**Deskripsi:** Mengimplementasikan `hitung_ringkasan()` di Python mengikuti aturan resmi Jo-E Craft (`tercatat` only, `saldoKas` kumulatif dari `saldo_awal`, `pengeluaranBisnis`, `danaTercampur`, agregasi mingguan Senin–Minggu, donat kategori, 5 terbaru, 3 pesan bot terakhir) serta endpoint `GET /api/months` dan `GET /api/summary?bulan=YYYY-MM`.

- **Acceptance Criteria:**
  - [ ] Respons JSON `GET /api/summary` cocok 100% dengan properti yang dikonsumsi `Dashboard.jsx`.
  - [ ] Transaksi `perlu_dicek` dan `dibatalkan` tidak pernah masuk ke angka `saldoKas`, `pemasukan`, `pengeluaranBisnis`, `danaTercampur`, maupun grafik.
  - [ ] `GET /api/months` mengembalikan daftar bulan unik terurut terbaru dari DB.
- **Verifikasi:**
  - [ ] `pytest backend/tests/test_summary.py` lulus (termasuk verifikasi silang terhadap angka aturan bisnis di `hitung.js`).
- **Dependencies:** Task 3
- **Files likely touched:** `backend/services/summary_service.py`, `backend/app.py`, `backend/tests/test_summary.py`
- **Scope:** Small–Medium

---

#### Task 5: Sambungkan Frontend `Dashboard.jsx` & `Riwayat.jsx` (+ Edit/Verifikasi & Modal Catat Cepat)
**Deskripsi:** Mengubah `frontend/src/api/index.js` agar memanggil endpoint Flask asli (`PAKAI_DATA_CONTOH = false`, tetap mempertahankan `?simulasi=...` bila dibutuhkan), menghubungkan dropdown bulan `Dashboard.jsx` ke `/api/months`, menambahkan aksi edit/verifikasi baris `perlu_dicek` di `Riwayat.jsx`, serta menambahkan modal **"Catat Cepat (Chat AI)"** agar transaksi bisa diuji & dicatat dari web.

- **Acceptance Criteria:**
  - [ ] `Dashboard.jsx` menampilkan data riil dari SQLite (bukan `contoh.js`) dengan pilihan bulan dinamis.
  - [ ] Di `Riwayat.jsx`, owner dapat mengedit nominal/kategori/sumber dana/status (mis. `perlu_dicek` → `tercatat` atau `dibatalkan`) dan perubahan tersimpan ke DB lalu memperbarui ringkasan.
  - [ ] Modal **Catat Cepat** memanggil `POST /api/proses` dan langsung me-refresh data Dashboard/Riwayat.
- **Verifikasi:**
  - [ ] `cd frontend && npm run lint && npm run build` lulus.
  - [ ] Manual check: catat transaksi baru → muncul di Dashboard & Riwayat → edit status → KPI berubah sesuai aturan.
- **Dependencies:** Task 2, Task 4
- **Files likely touched:** `frontend/src/api/index.js`, `frontend/src/pages/Dashboard.jsx`, `frontend/src/pages/Riwayat.jsx`, `frontend/src/components/ModalCatatCepat.jsx`, `frontend/src/components/ModalEditTransaksi.jsx`
- **Scope:** Medium

#### Checkpoint 2: Core Financial Loop End-to-End
- [ ] Seluruh test backend (`models`, `auth`, `llm_parser`, `transaksi_api`, `summary`) lulus.
- [ ] Alur inti Web: Login → Catat Chat AI → Lihat KPI & Grafik Dashboard → Filter & Verifikasi di Riwayat berjalan mulus dengan data DB asli.

---

### Phase 3: Output Rapi (Excel + Google Sheets 2 Arah) & Estimasi Bahan Baku

#### Task 6: Export Excel (`.xlsx`) Rapi & CSV Terfilter
**Deskripsi:** Membuat `backend/services/export_service.py` menggunakan `openpyxl` untuk menghasilkan file `.xlsx` 2 sheet (`Transaksi` dengan header berwarna, *freeze panes*, *auto-width*, format Rupiah `#,##0`, highlight `perlu_dicek`/`dibatalkan`; dan sheet `Ringkasan` bulanan), mengekspos `GET /api/export.xlsx` & `GET /api/export.csv`, serta menambahkan tombol **"Unduh Excel (.xlsx)"** di `Riwayat.jsx`.

- **Acceptance Criteria:**
  - [ ] `GET /api/export.xlsx` menghormati filter query params aktif dari halaman Riwayat.
  - [ ] Workbook `.xlsx` hasil unduhan memiliki sheet `Transaksi` dan `Ringkasan` yang valid dibaca `openpyxl` dan Excel.
  - [ ] Tombol **Unduh Excel (.xlsx)** dan **Unduh CSV** tersedia di header `Riwayat.jsx`.
- **Verifikasi:**
  - [ ] `pytest backend/tests/test_export.py` lulus.
  - [ ] `cd frontend && npm run lint && npm run build` lulus.
- **Dependencies:** Task 4, Task 5
- **Files likely touched:** `backend/services/export_service.py`, `backend/app.py`, `backend/tests/test_export.py`, `frontend/src/pages/Riwayat.jsx`
- **Scope:** Small–Medium

---

#### Task 7: Sinkronisasi Google Sheets 2 Arah (`DB ↔ Sheets`) + Tombol Sync UI
**Deskripsi:** Membuat `backend/services/sheets_service.py` menggunakan `gspread` + `google-auth`: push otomatis (`DB → Sheets`) setiap ada transaksi baru/diubah (berdasarkan kunci `nomor`) beserta update sheet `Ringkasan`, endpoint `GET /api/sheets/status`, `POST /api/sheets/push`, dan `POST /api/sheets/pull` (menarik revisi manual owner dari Sheets dengan validasi enum/nominal), serta tombol **"Sinkronkan dari Sheets"** di `Riwayat.jsx`.

- **Acceptance Criteria:**
  - [ ] Jika kredensial Sheets belum dikonfigurasi di lokal, `/api/sheets/status` mengembalikan `{ "configured": false }` dan operasi transaksi tetap berjalan normal tanpa error.
  - [ ] Saat terkonfigurasi (atau diuji dengan mock `gspread`), transaksi baru/edit otomatis di-push ke sheet `Transaksi` tanpa membuat baris duplikat.
  - [ ] `POST /api/sheets/pull` membaca perubahan manual dari sheet berdasarkan `nomor`, memvalidasi enum/nominal, mengupdate DB, dan melaporkan jumlah baris diperbarui/dilewati.
- **Verifikasi:**
  - [ ] `pytest backend/tests/test_sheets.py` lulus (uji push, pull revisi manual, validasi nilai tidak valid, dan graceful fallback).
  - [ ] `cd frontend && npm run lint && npm run build` lulus.
- **Dependencies:** Task 3, Task 4
- **Files likely touched:** `backend/services/sheets_service.py`, `backend/app.py`, `backend/tests/test_sheets.py`, `frontend/src/api/index.js`, `frontend/src/pages/Riwayat.jsx`
- **Scope:** Medium

---

#### Task 8: Forecast Baseline (Moving Average) & Integrasi `Estimasi.jsx`
**Deskripsi:** Membangun `backend/services/forecast_service.py` untuk menghitung estimasi pengeluaran bulan depan dan daftar belanja bahan baku berbasis *moving average* dari tabel `transaksi` dan `riwayat_bahan_baku` (termasuk fallback `null` jika data `< 2` bulan), mengekspos `GET /api/forecast`, dan menyambungkan `Estimasi.jsx` agar judul bulan serta datanya dinamis dari backend.

- **Acceptance Criteria:**
  - [ ] `GET /api/forecast` mengembalikan seluruh field yang dipakai `Estimasi.jsx` (`bulan`, `total`, `rendah`, `tinggi`, `jumlah_bulan_data`, `berjalan`, `realisasi`, `harga`, `bulan_harga`, `kategori`, `catatan`, `belanja`, `metode`).
  - [ ] Jika data historis `< 2` bulan, mengembalikan `{ "forecast": null }` sehingga `Estimasi.jsx` merender *empty state*.
  - [ ] Judul bulan di `Estimasi.jsx` (sebelumnya hardcoded "Desember 2026") tampil dinamis mengikuti `data.bulan`.
- **Verifikasi:**
  - [ ] `pytest backend/tests/test_forecast.py` lulus.
  - [ ] `cd frontend && npm run lint && npm run build` lulus.
- **Dependencies:** Task 4, Task 5
- **Files likely touched:** `backend/services/forecast_service.py`, `backend/app.py`, `backend/tests/test_forecast.py`, `frontend/src/api/index.js`, `frontend/src/pages/Estimasi.jsx`
- **Scope:** Medium

#### Checkpoint 3: Reporting, Export, Sheets & Forecast Verified
- [ ] `pytest` seluruh suite lulus.
- [ ] Excel `.xlsx` terunduh dan terbaca rapi; tombol Sync Sheets tampil dengan status jelas; halaman Estimasi menampilkan angka riil hasil perhitungan backend.

---

### Phase 4: Meta WhatsApp Cloud API Gateway & Verifikasi Akhir

#### Task 9: Integrasi Meta WhatsApp Cloud API + Perintah `/rekap`, `/excel`, `/sheet` + Simulator Lokal
**Deskripsi:** Membangun `backend/services/whatsapp_service.py` dan endpoint `GET/POST /api/webhook/whatsapp` (verifikasi `hub.verify_token`, verifikasi HMAC `X-Hub-Signature-256`, filter allowlist nomor owner, parsing transaksi + balasan konfirmasi/pertanyaan `perlu_dicek`, perintah `/rekap`, kirim file `.xlsx` lewat Meta Media API untuk `/excel`, dan tautan sheet untuk `/sheet`) serta `POST /api/webhook/whatsapp/simulate` untuk pengujian penuh secara lokal.

- **Acceptance Criteria:**
  - [ ] `GET /api/webhook/whatsapp` lulus challenge verifikasi Meta jika token cocok dan menolak (`403`) jika salah.
  - [ ] `POST /api/webhook/whatsapp` memverifikasi signature & allowlist, memproses pesan teks transaksi menjadi baris DB (plus push ke Sheets), dan mengirim balasan teks terstruktur.
  - [ ] Perintah `/rekap`, `/excel`, dan `/sheet` menghasilkan respons sesuai PRD (kirim dokumen `.xlsx` via Media API saat `/excel`).
  - [ ] `POST /api/webhook/whatsapp/simulate` memungkinkan pengujian penuh pesan biasa & perintah slash secara lokal tanpa kredensial Meta.
- **Verifikasi:**
  - [ ] `pytest backend/tests/test_whatsapp.py` lulus (uji challenge, invalid signature, allowlist, pesan transaksi, `/rekap`, `/excel`, `/sheet`, dan simulator).
- **Dependencies:** Task 6, Task 7
- **Files likely touched:** `backend/services/whatsapp_service.py`, `backend/app.py`, `backend/tests/test_whatsapp.py`
- **Scope:** Medium

---

#### Task 10: Dokumentasi Monorepo Lokal & Verifikasi End-to-End Menyeluruh
**Deskripsi:** Menyimpan `docs/PRD_JoECraft_V1.md`, `tasks/plan.md`, `tasks/todo.md`, dan memperbarui `README.md` root dengan panduan instalasi lokal langkah demi langkah (venv Python, `import_excel.py`, `.env` Gemini, Google Sheets Service Account, Meta WA Cloud API + `cloudflared`/`ngrok`, dan simulator WA), lalu menjalankan seluruh test suite dan verifikasi E2E.

- **Acceptance Criteria:**
  - [ ] Seluruh test backend (`pytest -v`) lulus 100%.
  - [ ] `npm run lint` dan `npm run build` di `frontend/` lulus tanpa error.
  - [ ] `README.md` lengkap dan jelas untuk anggota tim lain menjalankan proyek di Windows/macOS/Linux.
- **Verifikasi:**
  - [ ] `pytest -v` (di `backend/`)
  - [ ] `npm run lint && npm run build` (di `frontend/`)
  - [ ] Manual E2E check seluruh halaman & API lokal.
- **Dependencies:** Task 5, Task 6, Task 7, Task 8, Task 9
- **Files likely touched:** `README.md`, `docs/PRD_JoECraft_V1.md`, `tasks/plan.md`, `tasks/todo.md`
- **Scope:** Small

#### Checkpoint 4: V1 Lokal Siap Demo & Review
- [ ] Semua 5 kriteria keberhasilan di PRD V1.1 terpenuhi.
- [ ] Tidak ada file `.env`, `.db`, atau kredensial rahasia yang ter-track di Git (`git status` bersih dari secrets).

---

## Risiko & Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Konflik saat owner mengedit Google Sheets bersamaan dengan transaksi masuk dari WA | Sedang | Gunakan kolom `nomor` sebagai primary key baris; `push` hanya memperbarui/menambah baris terkait, sedangkan `pull` memvalidasi nilai enum/nominal & melaporkan konflik tanpa merusak `pesan_asli`. |
| Perbedaan nama model Gemini (`gemini-flash-latest` vs `gemini-3.1-flash-lite`) menyebabkan error 404 | Sedang | Konfigurasikan lewat `.env` (`GEMINI_MODEL`) dengan default aman dan pesan error jelas + perintah cek daftar model di `README.md`. |
| Pengujian WA Bot lokal butuh URL HTTPS untuk webhook Meta | Sedang | Sediakan endpoint `/api/webhook/whatsapp/simulate` untuk uji 100% offline/lokal, dan dokumentasikan `cloudflared tunnel --url http://127.0.0.1:8000` untuk uji live dengan Meta Cloud API. |
| Penghapusan `backend/package.json` lama mengagetkan rekan tim | Rendah | Lakukan perubahan di branch/commit terpisah yang rapi dengan penjelasan di `README.md` tentang migrasi backend ke Flask sesuai PRD V1.1. |
