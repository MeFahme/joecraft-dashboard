-- Migrasi 001: tabel penyimpan saran keuangan (kartu "Saran keuangan" di Dashboard).
-- Untuk database yang SUDAH berjalan (mis. Neon): buka SQL Editor, tempel isi file ini, jalankan sekali.
-- Aman dijalankan berulang (IF NOT EXISTS) dan tidak menyentuh tabel atau data yang sudah ada.
-- Database baru tidak perlu file ini: tabelnya sudah ada di db_joecraft.sql.

CREATE TABLE IF NOT EXISTS insight_ai (
  id SERIAL PRIMARY KEY,
  periode CHAR(7) NOT NULL,              -- bulan yang diringkas, YYYY-MM
  sidik CHAR(64) NOT NULL,               -- SHA-256 dari angka yang dikirim ke AI; berubah bila datanya berubah
  hasil JSONB NOT NULL,                  -- ringkasan, saran, peringatan
  sumber_generasi VARCHAR(20) NOT NULL,  -- 'gemini' atau 'fallback_rule'
  dibuat_pada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT insight_ai_unik UNIQUE (periode, sidik)
);
CREATE INDEX IF NOT EXISTS idx_insight_ai_periode ON insight_ai (periode, dibuat_pada DESC);
