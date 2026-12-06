# PRD & Technical Specification: Sistem Pencatatan Keuangan & Dashboard Jo-E Craft — V1

**Tim:** A26-CS103 (Jo-E Craft)  
**Versi Dokumen:** V1.1 (Keputusan Arsitektur Ditetapkan — Siap Approval Akhir)  
**Arsitektur Terpilih:** Opsi 1 — *Unified Python (Flask) Backend + React (Vite) Dashboard + Meta WhatsApp Cloud API + Export Excel Rapi + Google Sheets Sync*  
**Repositori Utama (Monorepo):** `dzak2323/capstone_asah_joecraft` (menggabungkan engine `wahyugod/text-to-table` ke folder `backend/`)  
**Target Environment V1:** Lokal terlebih dahulu (SQLite default + opsional tunnel `cloudflared`/`ngrok` untuk uji webhook WA)

---

## 0. Asumsi Dasar (Harap Koreksi Jika Tidak Sesuai)

Sebelum masuk ke tahap implementasi, dokumen ini disusun berdasarkan asumsi berikut:
1. **Satu Backend Tunggal di Monorepo Utama (`capstone_asah_joecraft`):** Folder `backend/` Node.js yang masih kosong pada `capstone_asah_joecraft` digantikan dengan backend **Python (Flask)** dari `text-to-table`. Seluruh API dashboard, parsing AI, ekspor Excel, sinkronisasi Google Sheets, dan webhook WhatsApp dilayani oleh satu server Flask ini.
2. **Database Lokal + Sinkronisasi Google Sheets (Revisi Manual Aman):** Database SQLite lokal (`sqlite:///joecraft.db`, dapat diganti ke MySQL/PostgreSQL via `DATABASE_URL`) menjadi penyimpanan operasional cepat, **disertai sinkronisasi Google Sheets 2 arah terkontrol** (push otomatis saat bot mencatat + pull/sinkronisasi revisi manual owner dari Sheets berdasarkan `nomor` transaksi) serta ekspor Excel (`.xlsx`) rapi.
3. **Zona Waktu:** Seluruh pencatatan tanggal/jam mengikuti **WITA (UTC+8)** sesuai operasional Jo-E Craft.
4. **Target Perangkat & Environment V1:** Dijalankan di **lokal terlebih dahulu**. Mitra menginput transaksi lewat **WhatsApp** (Meta WhatsApp Cloud API + simulator WA lokal untuk demo offline), sedangkan pemantauan grafik, verifikasi data, dan unduh laporan Excel diakses lewat **Web Dashboard** di browser.
5. **Autentikasi V1:** Login web menggunakan akun single-tenant (Owner/Admin Jo-E Craft) dengan session cookie dari Flask (menggantikan login dummy `localStorage` saat ini).

---

## 1. Latar Belakang & Tujuan Produk (Objective)

### Masalah
Pemilik UMKM kerajinan **Jo-E Craft** kesulitan mencatat arus kas harian secara disiplin menggunakan spreadsheet manual. Akibatnya:
- Transaksi harian sering tercatat acak lewat chat/catatan singkat.
- **Uang usaha dan uang pribadi tercampur** (uang pribadi dipakai belanja bahan, atau kas usaha dipakai kebutuhan rumah) sehingga sulit mengetahui saldo kas bisnis sebenarnya.
- Pemilik tetap membutuhkan **hasil akhir berupa tabel/Excel yang rapi** untuk pembukuan, laporan, maupun evaluasi bulanan, tanpa harus mengetik rumus secara manual.

### Tujuan (Objective)
Membangun satu sistem terintegrasi di mana mitra cukup **mengirim pesan teks santai melalui WhatsApp Bot** (atau form web), lalu sistem secara otomatis:
1. Membaca, memecah, mengklasifikasikan, dan memvalidasi nominal transaksi dengan AI (Gemini) + *rule-based cross-check*.
2. Menyimpan transaksi ke database terstruktur.
3. Menyajikan hasil rapi secara real-time dalam 3 bentuk:
   - **Web Dashboard Interaktif** (Ringkasan Arus Kas, Tabel Riwayat + Edit/Verifikasi, Estimasi Bahan Baku).
   - **File Excel (`.xlsx`) Rapi & CSV** siap unduh 1 klik (dengan sheet `Transaksi` dan `Ringkasan` terformat rapi, serta kirim file lewat perintah `/excel` di WA Bot).
   - **Sinkronisasi Google Sheets (V1 Wajib)** agar owner tetap bisa membuka spreadsheet online dan melakukan **revisi manual langsung di Sheets**, lalu perubahannya dapat disinkronkan kembali ke Dashboard tanpa bentrok.

---

## 2. Pengguna & Peran (Personas)

| Peran | Aktivitas Utama | Kanal Utama |
|---|---|---|
| **Owner / Mitra (Jo-E Craft)** | Mencatat transaksi harian lewat chat bahasa santai, memverifikasi transaksi `perlu_dicek`, memantau saldo kas & dana tercampur, mengunduh laporan Excel bulanan, melihat estimasi modal belanja bulan depan. | WhatsApp Bot & Web Dashboard |
| **Admin / Tim Pendamping** | Mengimpor data historis (Excel), mengatur konfigurasi `saldo_awal`, memantau kualitas parsing bot, memperbarui data/model prediksi bahan baku. | Web Dashboard & CLI / API |

---

## 3. Arsitektur Sistem & Capability Map

### Diagram Arsitektur

```mermaid
flowchart LR
    WA["WhatsApp Mitra (Meta Cloud API)"] -->|"Webhook + Simulator Lokal"| FLASK["Flask Unified Backend (capstone_asah_joecraft/backend)"]
    WEB["React Dashboard (capstone_asah_joecraft/frontend)"] <-->|"REST API (/api/*)"| FLASK
    FLASK <-->|"Structured JSON Parsing"| GEMINI["Gemini API"]
    FLASK -->|"Cross-check nominal & normalisasi"| DB[("SQLAlchemy DB (SQLite Lokal)")]
    DB -->|"Export openpyxl"| XLSX["File Excel (.xlsx) Rapi & CSV"]
    DB <-->|"2-Way Sync (Push otomatis + Pull revisi owner)"| GSHEET["Google Sheets Mitra"]
    DS["Baseline Moving Average (Siap Plug-in Model DS)"] <--> DB
    DS --> FLASK
```

### Capability Map (Peta Modul & Urutan Pembangunan)

| Module ID | Tanggung Jawab Utama | Bergantung Pada |
|---|---|---|
| `core-db-auth` | Skema DB (`transaksi`, `konfigurasi`, `riwayat_bahan_baku`, `prediksi`, `users`), migrasi/init, autentikasi sesi/login, CORS & konfigurasi `.env`. | — |
| `nlp-ingestion` | Endpoint parsing AI (`POST /api/proses`), validasi `amounts_in()` & `normalisasi()`, manajemen CRUD transaksi (`PATCH`/`DELETE`), deteksi pembatalan. | `core-db-auth` |
| `reporting-export` | Endpoint ringkasan bulanan (`GET /api/summary`), daftar bulan tersedia, ekspor **Excel `.xlsx` rapi** (`GET /api/export.xlsx`) & CSV (`GET /api/export.csv`), serta hook opsional sinkronisasi Google Sheets. | `core-db-auth`, `nlp-ingestion` |
| `forecast-engine` | Endpoint estimasi pengeluaran & daftar belanja bahan baku (`GET /api/forecast`) berbasis data historis `Riwayat_Bahan_Baku` & model tim DS. | `core-db-auth`, `reporting-export` |
| `web-dashboard` | Integrasi frontend React (`capstone_asah_joecraft`) ke API Flask: Dashboard, Riwayat (+ fitur edit/verifikasi `perlu_dicek` & tombol Unduh Excel), Estimasi, Login, serta panel/modal input chat uji coba. | `core-db-auth`, `nlp-ingestion`, `reporting-export`, `forecast-engine` |
| `wa-bot-gateway` | Integrasi WhatsApp Bot (webhook masuk pesan, balasan konfirmasi / pertanyaan `perlu_dicek`, perintah `/rekap` & `/excel` untuk kirim file `.xlsx` langsung ke WA). | `nlp-ingestion`, `reporting-export` |

**Urutan Build (Build Order):**  
`core-db-auth` → `nlp-ingestion` → `reporting-export`, `forecast-engine` → `web-dashboard`, `wa-bot-gateway`

---

## 4. Kebutuhan Fungsional (Functional Requirements)

### 4.1. Modul Input Transaksi & Validasi AI (`nlp-ingestion`)
- **FR-01 — Multi-Transaksi dalam 1 Pesan:** Sistem harus mampu memecah 1 pesan panjang (misalnya beberapa baris chat sekaligus) menjadi beberapa baris transaksi terpisah.
- **FR-02 — Klasifikasi & Pemisahan Dana:**
  - `jenis`: `masuk` atau `keluar`.
  - `kategori`: `Bahan baku`, `Upah pengrajin`, `Ongkir`, `Kemasan`, `Penjualan`, `Keperluan pribadi`, `Lainnya`.
  - `uang_dari`: `kas_usaha`, `uang_pribadi`, atau `null` (wajib `null` jika `jenis = masuk`). Default untuk `keluar` adalah `kas_usaha`.
  - `dipakai_untuk`: `usaha`, `pribadi`, atau `null` (wajib `null` jika `jenis = masuk`). Default untuk `keluar` adalah `usaha`.
  - `metode_bayar`: `Transfer`, `Tunai`, atau `null`.
  - `status`: `tercatat`, `perlu_dicek`, `dibatalkan`.
- **FR-03 — Cek Silang Nominal Anti-Halusinasi:** Kode server (`amounts_in()` + `normalisasi()`) wajib membandingkan nominal dari LLM terhadap angka literal pada `pesan_asli` (`430rb`, `1jt3`, `250k`, `Rp 1.500.000`). Jika tidak cocok, kosong, atau `< Rp1.000`, status otomatis menjadi `perlu_dicek` dan kolom `bacaan_bot` diisi pertanyaan klarifikasi untuk owner.
- **FR-04 — Timestamp Otomatis:** `tanggal` dan `jam` diisi otomatis dari waktu server (WITA) saat pesan diterima, dan bersifat read-only.
- **FR-05 — Verifikasi & Koreksi Transaksi:** Pengguna dapat mengedit kolom yang diperbolehkan (`keterangan`, `kategori`, `jenis`, `nominal`, `uang_dari`, `dipakai_untuk`, `metode_bayar`, `status`, `bacaan_bot`) dari tabel web, serta menandai transaksi salah sebagai `dibatalkan` (soft-cancel) tanpa menghapus jejak `pesan_asli`.

### 4.2. Modul Output Rapi: Excel (`.xlsx`), CSV & Opsional Google Sheets (`reporting-export`)
- **FR-06 — Export Excel (`.xlsx`) Rapi:** Endpoint `GET /api/export.xlsx` (mendukung filter tanggal, kategori, status, sumber/tujuan dana yang sama dengan halaman Riwayat) menghasilkan file `.xlsx` dengan struktur:
  - **Sheet 1 (`Transaksi`):** Header berwarna & bold, *freeze panes* di baris header, lebar kolom *auto-fit*, format angka akuntansi Rupiah (`#,##0`), pewarnaan baris ringan untuk status `perlu_dicek` (kuning muda) dan `dibatalkan` (abu-abu/coret).
  - **Sheet 2 (`Ringkasan`):** Tabel rekap bulanan otomatis (Bulan, Pemasukan Riil, Pengeluaran Bisnis, Dana Tercampur, Surplus/Defisit, Jumlah Transaksi Sah, Saldo Kas Akhir) mengikuti format [Mockup_Dataset_JoECraft_Hybrid_MVP.xlsx](file:///C:/Users/asus/.gemini/antigravity/scratch/text-to-table/Mockup_Dataset_JoECraft_Hybrid_MVP.xlsx).
- **FR-07 — Export CSV:** Endpoint `GET /api/export.csv` tetap tersedia dengan BOM UTF-8 (`\ufeff`) agar langsung rapi saat dibuka di Microsoft Excel Windows.
- **FR-08 — Sinkronisasi Google Sheets 2 Arah Terkontrol (Wajib V1):**
  - **Push Otomatis (`DB → Sheets`):** Setiap transaksi baru dari WA/Web atau hasil edit di web langsung ditulis/diperbarui pada sheet `Transaksi` di Google Sheets berdasarkan kunci kolom `nomor`, sekaligus memperbarui sheet `Ringkasan`.
  - **Pull Revisi Manual Owner (`Sheets → DB`):** Menyediakan endpoint `POST /api/sheets/pull` (dan tombol **"Sinkronkan dari Sheets"** di halaman Riwayat/Dashboard) agar jika owner melakukan revisi manual langsung di Google Sheets (misal mengubah nominal, kategori, atau status `perlu_dicek` → `tercatat`), perubahan tersebut ditarik ke DB dengan validasi enum/nominal sehingga Dashboard & Export Excel selalu selaras.
  - **Graceful Degradation (Lokal):** Jika `GOOGLE_SHEETS_CREDENTIALS_PATH` / `GOOGLE_SHEETS_SPREADSHEET_ID` belum diisi saat development lokal, sistem tetap berjalan penuh memakai SQLite dan menampilkan indikator status Sheets belum terhubung tanpa crash.

### 4.3. Modul Dashboard Ringkasan Keuangan (`reporting-export` + `web-dashboard`)
Seluruh perhitungan mengikuti **Aturan Bisnis Resmi Jo-E Craft** (sesuai [hitung.js](file:///C:/Users/asus/.gemini/antigravity/scratch/capstone_asah_joecraft/frontend/src/api/hitung.js)):
- Hanya transaksi berstatus **`tercatat`** yang dihitung dalam kartu KPI dan grafik (`perlu_dicek` dan `dibatalkan` dikecualikan).
- **Saldo Kas Bisnis:**
  $$\text{Saldo Kas} = \text{Saldo Awal} + \sum(\text{Masuk}_{\text{tercatat}}) - \sum(\text{Keluar}_{\text{tercatat}, \text{uang\_dari}=\text{kas\_usaha}})$$
  *(Dihitung kumulatif hingga batas akhir bulan yang dipilih).*
- **Pemasukan Bulan Ini:** Total `nominal` transaksi `masuk` berstatus `tercatat` + jumlah transaksi penjualan.
- **Pengeluaran Bisnis:** Total `nominal` transaksi `keluar` berstatus `tercatat` dengan `dipakai_untuk = usaha` (apa pun sumber uangnya, tidak termasuk keperluan pribadi).
- **Dana Tercampur:** Total `nominal` transaksi `tercatat` yang memenuhi `(uang_dari = kas_usaha AND dipakai_untuk = pribadi)` ATAU `(uang_dari = uang_pribadi AND dipakai_untuk = usaha)`.
- **Visualisasi Dashboard (`Dashboard.jsx`):**
  1. Pemilih bulan dinamis (`GET /api/months`) berdasarkan bulan yang tersedia di DB.
  2. 4 Kartu KPI (Saldo Kas, Pemasukan, Pengeluaran Bisnis, Dana Tercampur dengan tautan ke Riwayat).
  3. Grafik Batang **Arus Kas per Minggu** (Senin–Minggu, menandai minggu berjalan).
  4. Grafik Donat **Pengeluaran per Kategori** (persentase & nominal).
  5. Tabel **5 Transaksi Terbaru** (non-dibatalkan) & Panel **3 Pesan Terakhir ke Bot** (menampilkan kutipan `pesan_asli` + hasil bacaan bot).

### 4.4. Modul Riwayat Transaksi (`web-dashboard`)
- **FR-09 — Filter Multi-Dimensi & Ringkasan Dinamis:** Filter rentang tanggal (`dari`–`sampai`), `kategori`, `uang_dari`, `dipakai_untuk`, `status`, dan pencarian kata kunci. 4 kartu ringkasan atas (`Jumlah transaksi`, `Total masuk`, `Total keluar`, `Perlu dicek`) berubah mengikuti filter aktif.
- **FR-10 — Verifikasi / Edit Transaksi Langsung di Riwayat:** Menambahkan aksi edit/verifikasi pada baris (terutama baris `perlu_dicek`) agar owner dapat mengoreksi nominal/kategori dan mengubah status menjadi `tercatat` atau `dibatalkan` langsung dari React dashboard tanpa perlu pindah ke halaman Flask lama.
- **FR-11 — Tombol Unduh Excel & CSV:** Tombol **Unduh Excel (.xlsx)** dan **Unduh CSV** mengunduh seluruh baris sesuai filter aktif (bukan hanya halaman paginasi saat ini).
- **FR-12 — Input Chat Uji Coba / Manual di Web:** Menyediakan drawer/modal **"Catat Cepat (Chat AI)"** di dashboard agar owner tetap bisa mencatat transaksi lewat web jika sedang tidak membuka WhatsApp.

### 4.5. Modul Estimasi & Prediksi Bahan Baku (`forecast-engine` + `web-dashboard`)
- **FR-13 — API Estimasi Pengeluaran (`GET /api/forecast`) — Baseline Moving Average V1:** Mengembalikan struktur JSON yang kompatibel dengan [Estimasi.jsx](file:///C:/Users/asus/.gemini/antigravity/scratch/capstone_asah_joecraft/frontend/src/pages/Estimasi.jsx) menggunakan perhitungan **Moving Average sementara** di `backend/services/forecast_service.py` dari tabel `transaksi` dan `riwayat_bahan_baku` (didesain modular agar model ML Python tim DS dapat langsung dipasang sebagai pengganti tanpa mengubah API/frontend):
  - `bulan`, `total`, `rendah`, `tinggi`, `jumlah_bulan_data`, `berjalan` (realisasi pengeluaran bisnis bulan berjalan).
  - `realisasi[]` (pengeluaran bisnis per bulan historis).
  - `harga` & `bulan_harga[]` (tren harga per bahan baku dari tabel `riwayat_bahan_baku`).
  - `kategori[]` (perbandingan bulan sebelumnya vs estimasi & rentang rendah–tinggi).
  - `catatan[]` (insight otomatis dalam bahasa Indonesia).
  - `belanja[]` (daftar estimasi belanja bahan baku: `nama`, `satuan`, `harga`, `kebutuhan`, `tren`).
  - `metode` (penjelasan singkat metode perhitungan).
- **FR-14 — Fallback & Empty State:** Jika data historis kurang dari batas minimum model (misalnya < 2 bulan), endpoint mengembalikan `null` (HTTP 200 dengan `{ "forecast": null }`) sehingga frontend menampilkan *empty state* rapi ("Perkiraan belum tersedia").

### 4.6. Modul WhatsApp Bot Gateway (`wa-bot-gateway` — Meta WhatsApp Cloud API)
- **FR-15 — Integrasi Meta WhatsApp Cloud API + Mode Simulator Lokal:**
  - Endpoint verifikasi `GET /api/webhook/whatsapp` (verifikasi `hub.verify_token` Meta) dan penerima pesan `POST /api/webhook/whatsapp` (memverifikasi `X-Hub-Signature-256` & *allowlist* nomor WA owner/mitra).
  - Menyediakan endpoint simulator lokal (`POST /api/webhook/whatsapp/simulate`, aktif saat mode dev) agar tim bisa menguji alur penuh WA Bot di komputer lokal tanpa perlu internet/tunnel terlebih dahulu.
- **FR-16 — Balasan Otomatis (Konfirmasi & Klarifikasi):**
  - Jika semua transaksi berstatus `tercatat`: bot membalas ringkasan rapi via Meta Cloud API (misal: *"Tercatat 2 transaksi: 1. Jual pouch Rp1.300.000 (masuk)..."*).
  - Jika ada transaksi `perlu_dicek`: bot membalas pertanyaan dari `bacaan_bot` agar mitra segera melengkapi informasi.
- **FR-17 — Perintah Cepat WA Bot:**
  - `/rekap` atau `/ringkasan` → Bot mengirim ringkasan teks saldo kas, pemasukan, pengeluaran, dan dana tercampur bulan berjalan.
  - `/excel` atau `/laporan` → Bot men-generate file **`.xlsx` rapi**, mengunggahnya lewat Meta Media API, lalu mengirimkannya langsung sebagai dokumen di chat WhatsApp.
  - `/sheet` → Bot mengirimkan tautan langsung ke Google Sheets Jo-E Craft yang sudah tersinkron.

### 4.7. Modul Autentikasi & Konfigurasi (`core-db-auth`)
- **FR-18 — Login & Sesi Aman:** Endpoint `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` menggunakan password hash (`werkzeug.security`) dan HTTP-only session cookie (atau JWT) sehingga halaman Dashboard, Riwayat, Estimasi, dan API data terlindungi dari akses publik.
- **FR-19 — Pengaturan Konfigurasi:** Menyimpan `saldo_awal` (default Rp2.780.000), `tanggal_acuan` (opsional mode demo vs real-time WITA), dan waktu `diperbarui_pada` di tabel `konfigurasi`.

---

## 5. Model Data (Database Schema)

Menggunakan SQLAlchemy 2.0 (kompatibel SQLite, MySQL/MariaDB, PostgreSQL):

1. **`transaksi`** *(sudah ada di `app.py`, dipertahankan dengan indeks tambahan)*
   - `nomor` (PK, Integer, auto-increment)
   - `tanggal` (Date, indexed)
   - `jam` (String(5))
   - `pesan_asli` (Text)
   - `keterangan` (String(255), nullable)
   - `kategori` (String(50), indexed)
   - `jenis` (String(10)) — `masuk` | `keluar`
   - `nominal` (BigInteger, nullable)
   - `uang_dari` (String(20), nullable) — `kas_usaha` | `uang_pribadi`
   - `dipakai_untuk` (String(20), nullable) — `usaha` | `pribadi`
   - `metode_bayar` (String(20), nullable) — `Transfer` | `Tunai`
   - `status` (String(20), default `tercatat`, indexed) — `tercatat` | `perlu_dicek` | `dibatalkan`
   - `bacaan_bot` (Text, nullable)
   - `sumber` (String(20), default `web`) — `whatsapp` | `web` | `import` *(kolom baru)*
   - `created_at` / `updated_at` (DateTime UTC) *(kolom baru)*

2. **`konfigurasi`** *(baru — diselaraskan dengan sheet `Konfigurasi` di Excel)*
   - `parameter` (PK, String(50)) — mis. `saldo_awal`, `mode_demo_tanggal`, `wa_allowed_numbers`
   - `nilai` (Text)
   - `keterangan` (String(255))

3. **`riwayat_bahan_baku`** *(baru — diselaraskan dengan sheet `Riwayat_Bahan_Baku` di Excel)*
   - `id` (PK, Integer)
   - `bulan` (String(7), indexed) — format `YYYY-MM`
   - `nama_bahan` (String(100))
   - `satuan` (String(30))
   - `harga_satuan` (BigInteger)
   - `jumlah_kebutuhan` (Integer)

4. **`users`** *(baru)*
   - `id` (PK, Integer)
   - `email` (String(120), unique)
   - `password_hash` (String(255))
   - `nama` (String(100))
   - `role` (String(20)) — `owner` | `admin`

---

## 6. Kontrak REST API

Semua endpoint berada di bawah prefix `/api/`. Endpoint selain `/api/auth/login`, `/api/health`, dan `/api/webhook/whatsapp` (yang memakai validasi token webhook) wajib terautentikasi.

| Method | Endpoint | Parameter / Body | Fungsi & Respons Utama |
|---|---|---|---|
| `GET` | `/api/health` | — | Cek status server & koneksi DB |
| `POST` | `/api/auth/login` | `{"email", "password"}` | Login & set session cookie |
| `POST` | `/api/auth/logout` | — | Hapus sesi |
| `GET` | `/api/auth/me` | — | Info user yang sedang login |
| `POST` | `/api/proses` | `{"pesan": "..."}` | Parse pesan lewat Gemini + validasi + simpan ke DB (`{ "rows": [...] }`) |
| `GET` / `POST` | `/api/webhook/whatsapp` | Query verify Meta (`GET`) / Payload webhook (`POST`) | Verifikasi Meta & terima pesan WA, proses transaksi / `/rekap` / `/excel` / `/sheet` |
| `POST` | `/api/webhook/whatsapp/simulate` | `{"pesan": "..."}` | Simulator lokal balasan WA Bot (mode dev) |
| `GET` | `/api/sheets/status` | — | Cek apakah Google Sheets terhubung + waktu sinkronisasi terakhir |
| `POST` | `/api/sheets/pull` | — | Tarik revisi manual owner dari Google Sheets ke database lokal |
| `POST` | `/api/sheets/push` | — | Sinkronisasi ulang penuh (rebuild) sheet `Transaksi` & `Ringkasan` dari DB ke Google Sheets |
| `GET` | `/api/months` | — | Daftar bulan (`YYYY-MM`) yang memiliki transaksi untuk dropdown Dashboard |
| `GET` | `/api/summary` | `?bulan=YYYY-MM` | Objek ringkasan lengkap sesuai format `Dashboard.jsx` (`saldoKas`, `pemasukan`, `pengeluaranBisnis`, `danaTercampur`, `mingguan`, `kategori`, `terbaru`, `pesanBot`) |
| `GET` | `/api/transaksi` | `?dari=&sampai=&kategori=&uang_dari=&dipakai_untuk=&status=&q=&limit=&offset=` | Daftar transaksi terurut terbaru |
| `PATCH` | `/api/transaksi/<nomor>` | Field editable JSON | Ubah/verifikasi satu transaksi (`{ "row": {...} }`) |
| `DELETE` | `/api/transaksi/<nomor>` | — | Hapus transaksi (opsional; standar bisnis mengutamakan `status = dibatalkan`) |
| `GET` | `/api/forecast` | — | Objek prediksi pengeluaran & belanja bahan baku untuk `Estimasi.jsx` |
| `GET` | `/api/export.xlsx` | Query filter sama dengan `/api/transaksi` | Unduh file Excel `.xlsx` rapi (Sheet `Transaksi` + `Ringkasan`) |
| `GET` | `/api/export.csv` | Query filter sama dengan `/api/transaksi` | Unduh file CSV UTF-8 BOM |

---

## 7. Tech Stack, Struktur Proyek & Commands

### Tech Stack
- **Backend:** Python 3.10+, Flask 3.x, Flask-CORS, SQLAlchemy 2.x, OpenAI SDK (endpoint Gemini), `openpyxl` & `pandas`, `gspread` + `google-auth` (Google Sheets API), `requests` (Meta WhatsApp Cloud API), `python-dotenv`, `pytest`.
- **Frontend:** React 19, Vite 8, Tailwind CSS v4, React Router v7, Recharts v3.
- **Database:** SQLite lokal default (`sqlite:///joecraft.db`), siap switch ke MySQL (`pymysql`) / PostgreSQL (`psycopg2-binary`).
- **WA Gateway:** **Meta WhatsApp Cloud API (resmi)** — stabil, gratis untuk tier developer/service conversation, mendukung pengiriman dokumen `.xlsx` langsung via Media API, dan aman dari risiko pemblokiran akun; diisolasi di `services/whatsapp_service.py` + dilengkapi simulator lokal.

### Struktur Proyek Monorepo (`capstone_asah_joecraft`)
```text
capstone_asah_joecraft/
├── backend/                     # Menggantikan kerangka Node kosong
│   ├── app.py                   # Entry point Flask & registrasi blueprint
│   ├── config.py                # Konfigurasi .env, TZ WITA, model Gemini, Sheets, Meta WA
│   ├── models.py                # SQLAlchemy models (Transaksi, Konfigurasi, BahanBaku, User)
│   ├── services/
│   │   ├── llm_parser.py        # SYSTEM_PROMPT, amounts_in(), normalisasi()
│   │   ├── summary_service.py   # Perhitungan saldo kas, dana tercampur, mingguan, kategori
│   │   ├── export_service.py    # Generator Excel (.xlsx) rapi & CSV
│   │   ├── forecast_service.py  # Baseline Moving Average (modular, siap plug-in model DS)
│   │   ├── sheets_service.py    # 2-way sync DB <-> Google Sheets (push otomatis + pull revisi)
│   │   └── whatsapp_service.py  # Meta WhatsApp Cloud API (webhook, reply, kirim .xlsx)
│   ├── scripts/
│   │   └── import_excel.py      # Impor dataset Excel (Transaksi, Bahan Baku, Konfigurasi)
│   ├── tests/                   # Unit & integration tests (pytest)
│   ├── requirements.txt
│   └── .env.example
├── frontend/                    # React dashboard (sudah ada di capstone_asah_joecraft)
│   ├── src/
│   │   ├── api/index.js         # Client fetch ke Flask /api/*
│   │   ├── auth/                # Integrasi /api/auth/*
│   │   ├── pages/               # Dashboard, Riwayat (+edit, Excel, Sync Sheets), Estimasi, Login
│   │   └── components/          # Grafik, Tabel, Modal Catat Cepat
│   └── package.json
├── data/
│   └── Mockup_Dataset_JoECraft_Hybrid_MVP.xlsx
└── docs/
    └── PRD_JoECraft_V1.md
```

### Commands
```bash
# Backend (Dev & Test)
cd backend
python -m venv .venv && .venv\Scripts\activate
pip install -r requirements.txt
python app.py
pytest -v

# Impor Data Mockup Awal
python scripts/import_excel.py ../Mockup_Dataset_JoECraft_Hybrid_MVP.xlsx

# Frontend (Dev, Lint, Build)
cd frontend
npm install
npm run dev
npm run lint
npm run build
```

---

## 8. Code Style & Testing Strategy

### Code Style
- **Python (Backend):** PEP 8, fungsi service terpisah dari route Flask agar mudah diuji tanpa HTTP server. Validasi ketat terhadap enum & nominal sebelum menyentuh DB.
- **JavaScript/React (Frontend):** Mengikuti konvensi existing `capstone_asah_joecraft` (penamaan domain berbahasa Indonesia seperti `hitungRingkasan`, `saring`, `getDashboard`; styling Tailwind v4; ESLint lolos tanpa error).

Contoh pola service backend yang bersih:
```python
def is_mixed_fund(t: Transaksi) -> bool:
    return (
        (t.uang_dari == "kas_usaha" and t.dipakai_untuk == "pribadi")
        or (t.uang_dari == "uang_pribadi" and t.dipakai_untuk == "usaha")
    )
```

### Testing Strategy
- **Unit Test (`pytest` di `backend/tests/`):**
  - `amounts_in()` & `normalisasi()` untuk berbagai format bahasa santai (`430rb`, `1jt3`, `Rp 1.500.000`, nominal `< 1000`, campuran kas/pribadi, batal).
  - `summary_service.py`: memverifikasi angka `saldoKas`, `pemasukan`, `pengeluaranBisnis`, dan `danaTercampur` cocok 100% dengan aturan bisnis (`perlu_dicek` & `dibatalkan` tidak dihitung).
  - `export_service.py`: memverifikasi file `.xlsx` valid, memiliki sheet `Transaksi` dan `Ringkasan`, dan jumlah baris sesuai filter.
- **Integration Test (Flask Test Client + SQLite in-memory):**
  - Uji penuh endpoint `/api/auth/login`, `/api/proses` (dengan mock Gemini), `/api/transaksi`, `PATCH`, `/api/summary`, `/api/export.xlsx`, `/api/webhook/whatsapp`.
- **Frontend Verification:**
  - `npm run lint` dan `npm run build` wajib lulus tanpa error, serta uji end-to-end manual dari input pesan → muncul di Dashboard & Riwayat → unduh `.xlsx` → buka di Excel.

---

## 9. Batasan Pengembangan (Boundaries)

- **Always Do:**
  - Jalankan `pytest` dan `npm run build` sebelum commit/merge.
  - Validasi ulang semua output LLM dengan aturan deterministik (`amounts_in` & enum check).
  - Pertahankan `pesan_asli` bersifat *immutable* sebagai jejak audit.
  - Pastikan semua perhitungan keuangan hanya menyertakan status `tercatat`.
- **Ask First:**
  - Perubahan struktur tabel database / skema kolom yang berdampak ke format Excel atau API frontend.
  - Penambahan library berbayar atau pemilihan provider WhatsApp API / layanan cloud hosting.
  - Perubahan rumus akuntansi (misalnya definisi `saldo_awal` atau `danaTercampur`).
- **Never Do:**
  - Commit file `.env`, `GEMINI_API_KEY`, kredensial Google Sheets, atau file `.db` produksi ke Git.
  - Menjalankan Flask dengan `debug=True` di server publik/production.
  - Mengubah nominal transaksi secara diam-diam tanpa menandai `perlu_dicek` ketika terjadi ketidakcocokan antara hasil AI dan pesan asli.

---

## 10. Kriteria Keberhasilan (Success Criteria — V1)

1. **End-to-End WA/Web → Dashboard:** Pesan transaksi yang dikirim ke `POST /api/proses` (atau webhook WA) tersimpan ke database dan langsung tampil di halaman **Dashboard** & **Riwayat** React dalam `< 3 detik` (di luar latensi eksternal Gemini).
2. **Akurasi Validasi & Rumus Keuangan:**
   - 100% test case unit untuk `amounts_in()`, `normalisasi()`, `saldoKas`, `pengeluaranBisnis`, dan `danaTercampur` lulus (`pytest`).
   - Transaksi `perlu_dicek` dan `dibatalkan` tidak pernah ikut terjumlah di kartu KPI dan grafik Dashboard.
3. **Output Excel Rapi & Google Sheets Sync:**
   - Tombol **Unduh Excel** di halaman Riwayat (dan perintah `/excel` di WA Bot) menghasilkan file `.xlsx` yang valid, rapi, memiliki sheet `Transaksi` & `Ringkasan`, format Rupiah benar, dan mengikuti filter aktif.
   - Transaksi baru otomatis ter-push ke Google Sheets (saat kredensial aktif), dan revisi manual owner di Google Sheets berhasil ditarik kembali ke DB melalui tombol **Sinkronkan dari Sheets** (`POST /api/sheets/pull`) tanpa duplikasi data.
4. **Halaman Estimasi Terhubung:** Halaman `Estimasi.jsx` memuat data dari `GET /api/forecast` berbasis Moving Average lokal (bukan lagi hardcoded `contoh.js`) dan menampilkan *empty state* rapi saat data historis belum mencukupi.
5. **Keamanan Dasar & Uji Lokal:** Semua endpoint data menolak akses tanpa sesi login (`401 Unauthorized`), webhook WA menolak request dengan signature/token tidak sah (`403 Forbidden`), dan seluruh alur dapat dijalankan serta diuji 100% secara lokal.

---

## 11. Di Luar Lingkup V1 (Out of Scope / V2 Backlog)

- **Deployment Cloud Production:** V1 berjalan penuh di lokal; deployment ke Render/Railway/VPS + domain HTTPS permanen masuk tahap V2/pasca-integrasi.
- **Model ML Lanjutan Tim DS:** V1 menggunakan baseline Moving Average; integrasi model time-series/ML tim DS tinggal mengganti modul `forecast_service.py` di V1.2/V2.
- **Multi-tenant / Banyak UMKM:** V1 khusus untuk 1 usaha (Jo-E Craft); isolasi multi-bisnis ditunda ke V2.
- **Pembatalan Kontekstual Otomatis Multi-Turn di WA** (mis. *"yang barusan tadi batal ya"* yang otomatis melacak ID transaksi sebelumnya): V1 menggunakan edit/batal lewat web, Google Sheets, atau perintah eksplisit `/batal <nomor>`; memori percakapan AI lintas pesan ditunda ke V2.
- **Input Foto Struk / OCR & Voice Note WA:** V1 fokus pada input pesan teks; ekstraksi gambar struk dan audio ditunda ke V2.
- **Migrasi Database Otomatis (Alembic) & Manajemen Stok Produk Jadi:** Ditunda ke V2 setelah skema V1 stabil di mitra.

---

## 12. Keputusan Final yang Disetujui (Locked Decisions)

| Topik | Keputusan Final V1 | Catatan Teknis |
|---|---|---|
| **Provider WA Bot** | **Meta WhatsApp Cloud API (resmi)** | Gratis (tier developer/service), resmi & anti-ban, mendukung kirim dokumen `.xlsx` via Media API; dilengkapi simulator lokal untuk uji offline. |
| **Output & Google Sheets** | **Excel (`.xlsx`) + Google Sheets 2 Arah** | Push otomatis `DB → Sheets` saat transaksi masuk + tombol **Tarik Revisi dari Sheets** (`POST /api/sheets/pull`) agar revisi manual owner di Sheets aman dan tidak hilang. |
| **Model Estimasi (`Estimasi.jsx`)** | **Baseline Moving Average (sementara)** | Dihitung di `forecast_service.py` dari tabel `transaksi` & `riwayat_bahan_baku`, modular agar siap diganti model tim DS kapan saja. |
| **Struktur Repositori** | **Monorepo di `capstone_asah_joecraft`** | `backend/` diisi Python Flask (dari `text-to-table`), `frontend/` tetap React Vite. |
| **Target Deployment** | **Lokal terlebih dahulu** | SQLite lokal default + opsional `cloudflared`/`ngrok` saat uji webhook Meta WA dari lokal. |
