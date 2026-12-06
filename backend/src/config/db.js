const { Pool } = require('pg');
require('dotenv').config();

// Dua cara menyambung ke PostgreSQL:
//  1. DATABASE_URL (dari Neon atau layanan cloud lain), sudah berisi alamat, akun, dan sslmode.
//  2. Variabel terpisah DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME untuk database lokal.
const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
      max: 10,
    })
  : new Pool({
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT) || 5432,
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'db_joecraft',
      max: 10,
    });

// Uji koneksi saat server mulai.
pool
  .query('SELECT NOW()')
  .then(() => console.log('✅ Berhasil terhubung ke database PostgreSQL!'))
  .catch((error) => console.error('❌ Gagal terhubung ke database PostgreSQL:', error.message));

module.exports = pool;
