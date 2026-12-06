# Jo-E Craft Gen AI Service (`ai-service/`)

Microservice **FastAPI** untuk path **Gen AI** (Tim A26-CS103 — Jo-E Craft) yang mengubah pesan transaksi WhatsApp berbahasa Indonesia santai menjadi data keuangan terstruktur, menyusun balasan klarifikasi natural untuk pesan ambigu, dan menghasilkan saran/insight keuangan UMKM secara aman untuk deployment online.

---

## 1. Permasalahan, Profil Pengguna & Alur Sebelum Solusi

### Profil Pengguna Sasaran
Pemilik (owner) UMKM kerajinan **Jo-E Craft** yang mengelola produksi, pengrajin, pembelian bahan baku, dan penjualan secara langsung sehingga membutuhkan pencatatan kas cepat lewat WhatsApp tanpa membuka spreadsheet setiap saat.

### Alur Pencatatan Manual Sebelum Solusi
1. Owner menerima pembayaran atau membayar pengrajin/bahan baku, lalu menulis catatan singkat seadanya di chat atau kertas (contoh: `jual pouch ulap doyo 2 tunai 1jt3`, `pake uang pribadi beli pewarna 320rb`).
2. Di akhir minggu/bulan, catatan disalin manual ke spreadsheet.
3. **Dampak masalah:** Transaksi sering terlewat, nominal singkatan rawan salah input, **kas usaha dan uang pribadi tercampur**, dan tidak ada umpan balik cepat ketika catatan tidak jelas (misalnya `bayar tadi 75`).

### Solusi Model AI
`ai-service/` menggabungkan:
1. **Tahap Preprocessing Teks Chat** (`app/preprocessing.py`) sebelum input masuk ke model.
2. **Model Klasifikasi Utama** yang dilatih pada dataset berlabel tim Data Science (`dataset_chat_umkm.csv` / bootstrap dari dataset Jo-E Craft) untuk memprediksi `kategori`, `jenis`, `uang_dari`, dan `dipakai_untuk`.
3. **Validasi Deterministik & Confidence Guard** untuk menandai transaksi ambigu sebagai `perlu_dicek`.
4. **Fitur Generatif Gemini API** (`app/generative.py`) khusus untuk:
   - Menyusun **balasan klarifikasi WA natural** saat status `perlu_dicek`.
   - Merangkai **narasi saran & insight keuangan** (`POST /ai/insight`) dari ringkasan kas & proyeksi tim DS.

---

## 2. Tahapan Preprocessing Data (Sebelum Model AI)

Diimplementasikan di [app/preprocessing.py](app/preprocessing.py) (`preprocess_chat` & `preprocess_line`):
1. **Sanitasi karakter kontrol & noise** (`\x00-\x1f`), pemisahan multi-baris (maks. 10 transaksi/request).
2. **Penyeragaman huruf (*lowercasing*)** sambil tetap menjaga `pesan_asli` sebagai jejak audit.
3. **Normalisasi singkatan nominal rupiah Indonesia**:
   - `2jt3` / `2,3jt` / `2.3 juta` → `2300000`
   - `580rb` / `580 ribu` / `580k` → `580000`
   - `Rp 1.500.000` → `1500000`
4. **Ekstraksi sinyal deterministik**: kandidat nominal, deteksi metode bayar (`Transfer` / `Tunai`), dan deteksi pembatalan (`batal`, `salah ketik`).
5. **Masking angka panjang (`NOMINAL`)** untuk fitur TF-IDF agar model fokus pada konteks kata transaksi.

---

## 3. Eksperimen & Perbandingan Model

Evaluasi dilakukan pada dataset & skema validasi yang identik (**Stratified K-Fold Cross-Validation** + **Hold-out 20% Test Split**) menggunakan metrik yang sama: **Accuracy**, **Macro F1-Score**, dan **Rata-rata Latency Inferensi (ms)**.

<!-- BENCHMARK_TABLE_START -->
**Dataset uji saat ini:** Bootstrap Excel (`Mockup_Dataset_JoECraft_Hybrid_MVP.xlsx` — sheet `Transaksi`, **139 transaksi berlabel**).

| Model / Konfigurasi | CV Accuracy | CV Macro F1 | Hold-out Test Macro F1 | Rata-rata Latency / pesan |
|---|---:|---:|---:|---:|
| **TF-IDF (word+char) + Random Forest** *(Pemenang)* | **1.0000** | **1.0000** | **1.0000** | **1.001 ms** |
| TF-IDF (word+char) + Logistic Regression | 0.9856 | 0.9750 | 1.0000 | 0.081 ms |
| TF-IDF (word+char) + Calibrated LinearSVC | 0.9856 | 0.9750 | 1.0000 | 0.145 ms |

**Alasan Pemilihan Model Pemenang (`tfidf_random_forest_v1`):**
1. **CV Macro F1 tertinggi (`1.0000`)** dibandingkan Logistic Regression (`0.9750`) dan LinearSVC (`0.9750`), menandakan pemisahan kelas yang lebih akurat termasuk pada kelas kategori minoritas (mis. `Kemasan`, `Keperluan pribadi`, `Lainnya`).
2. **Latency sangat ringan (`~1.0 ms/pesan`)** dan ukuran artefak kecil sehingga mudah di-deploy di server gratis/RAM 512MB tanpa GPU.
3. **Catatan Evaluasi Jujur:** Skor sempurna pada dataset bootstrap disebabkan pola kalimat di dataset mockup masih cukup seragam (139 baris). Ketika `dataset_chat_umkm.csv` final yang lebih variatif dari tim Data Science siap, jalankan ulang `python training/train.py --data ../data/dataset_chat_umkm.csv` untuk memperbarui tabel dan pemenang secara otomatis.
<!-- BENCHMARK_TABLE_END -->

### Cara Melatih Ulang dengan `dataset_chat_umkm.csv` Final dari Tim DS
Saat file final `dataset_chat_umkm.csv` dari tim Data Science siap, letakkan di `data/dataset_chat_umkm.csv` lalu jalankan:
```bash
python training/train.py --data ../data/dataset_chat_umkm.csv
```
Skrip otomatis mengevaluasi 3 model, memilih pemenang berdasarkan **CV Macro F1 tertinggi**, menyimpan `artifacts/model_bundle.joblib`, memperbarui `artifacts/evaluation_report.json`, dan menghitung checksum integritas **SHA-256** di `artifacts/manifest.json`.

---

## 4. Kontrak REST API (FastAPI Online Serving)

Semua endpoint `/ai/*` wajib menyertakan header `X-API-Key: <AI_SERVICE_API_KEY>`.

| Method | Endpoint | Auth | Rate Limit | Deskripsi |
|---|---|---|---|---|
| `GET` | `/health` | Publik | 60 req/menit | Cek kesiapan server & status model |
| `POST` | `/ai/parse-chat` | `X-API-Key` | 30 req/menit | Preprocess + klasifikasi + validasi nominal + klarifikasi Gemini jika `perlu_dicek` |
| `POST` | `/ai/insight` | `X-API-Key` | 10 req/menit | Narasi saran & peringatan keuangan UMKM dari angka kas + prediksi DS via Gemini |

---

## 5. Arsitektur Keamanan & Hardening

Dirancang mengacu pada **OWASP Top 10** & **OWASP Top 10 for LLM Applications (2025)**:
- **Autentikasi Service-to-Service (`X-API-Key`)**: Diverifikasi secara *constant-time* menggunakan `hmac.compare_digest()` (anti timing-attack). Di `ENV=production`, server **fail-closed** (menolak menyala bila key kosong/lemah/placeholder).
- **Rate Limiting & Anti-Token Exhaustion**: Sliding-window rate limiter (`30/min` parse, `10/min` insight), batas teks `<= 1.000` karakter, maks `10` baris/request, batas payload `<= 32 KB` (`413`), batas `max_tokens <= 450` & timeout `15 detik` untuk Gemini API.
- **Pertahanan Prompt Injection & Output Sanitization**: Input user diisolasi dalam delimiter `<USER_MESSAGE>`, keputusan finansial dikunci oleh model lokal & aturan deterministik, serta output Gemini dibersihkan dari tag HTML/script & pola kebocoran API key sebelum dikirim ke client.
- **Validasi Input Strict (Pydantic v2)**: Semua schema memakai `extra="forbid"` (`422` untuk field asing/ilegal).
- **Verifikasi Integritas Model (Anti Pickle Tampering)**: Sebelum `joblib.load()`, path di-pin ke `artifacts/` dan checksum **SHA-256** diverifikasi terhadap `artifacts/manifest.json`.
- **Hardening HTTP & Container**: Security headers otomatis (`nosniff`, `DENY`, `no-referrer`, `no-store`), CORS strict allowlist (tanpa wildcard `*`), Swagger `/docs` otomatis mati di `ENV=production`, global exception handler tanpa stack trace, dan `Dockerfile` berjalan sebagai user **non-root** (`appuser`).

---

## 6. Sumber Data, Dataset, API & Library

| Item | Jenis | Sumber / Keterangan |
|---|---|---|
| Dataset Transaksi & Bahan Baku Jo-E Craft | Data Pribadi / Mitra | Data riil & hybrid MVP UMKM Jo-E Craft (`Mockup_Dataset_JoECraft_Hybrid_MVP.xlsx`) & `dataset_chat_umkm.csv` oleh Tim Data Science A26-CS103 |
| Google Gemini API | Proprietary LLM API | Google AI Studio (`https://aistudio.google.com`) via endpoint OpenAI-compatible untuk fitur klarifikasi WA & insight keuangan |
| FastAPI & Uvicorn | Web Framework & ASGI Server | `https://fastapi.tiangolo.com` |
| scikit-learn & joblib | Machine Learning Library | `https://scikit-learn.org` (TF-IDF, Logistic Regression, LinearSVC, Random Forest) |
| Pydantic v2 | Validasi Schema | `https://docs.pydantic.dev` |
| pandas & openpyxl | Pengolahan Dataset | `https://pandas.pydata.org` |
| pytest & httpx | Testing & Security Abuse Tests | `https://docs.pytest.org` |

---

## 7. Menjalankan Lokal & Deploy Online

### Lokal
```bash
cd ai-service
python -m venv .venv
.venv\Scripts\activate          # Windows
pip install -r requirements.txt
copy .env.example .env

# Latih & bandingkan 3 model
python training/train.py

# Jalankan seluruh test fungsional & keamanan
pytest -v

# Jalankan FastAPI lokal
uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload
```

### Deploy Online (Render / Docker)
Gunakan [render.yaml](render.yaml) atau [Dockerfile](Dockerfile) (non-root). Atur environment variables di dashboard hosting: `ENV=production`, `AI_SERVICE_API_KEY` (min. 32 karakter acak), `GEMINI_API_KEY`, dan `ALLOWED_ORIGINS` (URL backend Express tim Full-Stack).
