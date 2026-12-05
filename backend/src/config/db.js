const { Pool } = require('pg');
require('dotenv').config();

// Membuat pool koneksi ke database PostgreSQL db_joecraft
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'db_joecraft',
  port: Number(process.env.DB_PORT) || 5432,
  max: 10,
});

// Fungsi untuk menguji koneksi database
async function testConnection() {
  try {
    const result = await pool.query('SELECT NOW()');
    if (result.rows.length > 0) {
      console.log('✅ Berhasil terhubung ke database PostgreSQL db_joecraft!');
    }
  } catch (error) {
    console.error('❌ Gagal terhubung ke database PostgreSQL db_joecraft:', error.message);
  }
}

testConnection();

module.exports = pool;