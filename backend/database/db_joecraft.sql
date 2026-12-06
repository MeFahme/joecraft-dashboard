-- Struktur database PostgreSQL untuk Dashboard Jo-E Craft.
-- Jalankan sekali pada database kosong, misalnya:
--   createdb db_joecraft
--   psql -d db_joecraft -f database/db_joecraft.sql
-- Untuk Neon: buka SQL Editor, tempel isi file ini, lalu jalankan.
-- Data contoh ada di seed_mockup.sql (opsional). Akun login dibuat dengan: node scripts/buat_pengguna.js

DO $$ BEGIN
  CREATE TYPE jenis_transaksi AS ENUM ('masuk', 'keluar');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE status_transaksi AS ENUM ('tercatat', 'perlu_dicek', 'dibatalkan');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Pengaturan tunggal (id selalu 1). saldo_awal = kas usaha sebelum transaksi pertama dicatat.
CREATE TABLE IF NOT EXISTS konfigurasi (
  id INTEGER PRIMARY KEY DEFAULT 1,
  saldo_awal NUMERIC(12,2) NOT NULL DEFAULT 2780000.00
);
INSERT INTO konfigurasi (id, saldo_awal) VALUES (1, 2780000.00) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS transactions (
  id SERIAL PRIMARY KEY,
  tanggal DATE NOT NULL,
  jam VARCHAR(10) NOT NULL,
  pesan_asli TEXT,
  keterangan TEXT,
  kategori VARCHAR(100) NOT NULL,
  jenis jenis_transaksi NOT NULL,
  nominal NUMERIC(12,2) NOT NULL,
  uang_dari VARCHAR(50),
  dipakai_untuk VARCHAR(50),
  metode_bayar VARCHAR(50),
  status status_transaksi DEFAULT 'tercatat',
  bacaan_bot TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Riwayat harga dan kebutuhan bahan baku per bulan, dipakai halaman Estimasi.
CREATE TABLE IF NOT EXISTS riwayat_bahan_baku (
  id SERIAL PRIMARY KEY,
  bulan CHAR(7) NOT NULL,
  nama_bahan VARCHAR(100) NOT NULL,
  satuan VARCHAR(30) NOT NULL,
  harga_satuan NUMERIC(12,2) NOT NULL,
  jumlah_kebutuhan NUMERIC(12,2) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_riwayat_bulan ON riwayat_bahan_baku (bulan);

-- Akun yang boleh masuk ke dashboard.
CREATE TABLE IF NOT EXISTS pengguna (
  id SERIAL PRIMARY KEY,
  email VARCHAR(150) NOT NULL UNIQUE,
  nama VARCHAR(100) NOT NULL DEFAULT '',
  password_hash VARCHAR(100) NOT NULL,
  dibuat_pada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
