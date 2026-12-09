require('dotenv').config();
const express = require('express');
const cors = require('cors');
require('./config/db');

const apiRoutes = require('./routes/apiRoutes');

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error('JWT_SECRET belum diisi di .env (minimal 32 karakter). Buat dengan:');
  console.error(`  node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`);
  process.exit(1);
}

if (process.env.BOT_API_KEY && process.env.BOT_API_KEY.length < 24) {
  console.error('BOT_API_KEY terlalu pendek (minimal 24 karakter). Buat dengan:');
  console.error(`  node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"`);
  process.exit(1);
}

const app = express();
const PORT = process.env.PORT || 5000;

// Di belakang proxy hosting (Render, dll.) alamat asli pengunjung ada di header X-Forwarded-For.
// Isi TRUST_PROXY=1 di server online agar pembatas login menghitung per pengunjung, bukan per proxy.
// Kosongkan di komputer sendiri supaya header itu tidak bisa dipalsukan.
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY));

// Hanya alamat frontend yang diizinkan memanggil API dari browser (pisahkan dengan koma).
const asalDiizinkan = (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((a) => a.trim());
app.use(cors({ origin: asalDiizinkan }));
app.use(express.json());

// Route Health Check
app.get('/api/v1/health', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'Backend JoeCraft siap digunakan!',
  });
});

// Pasang semua rute API
app.use('/api/v1', apiRoutes);

app.listen(PORT, () => {
  console.log(`Server backend berjalan di http://localhost:${PORT}`);
});