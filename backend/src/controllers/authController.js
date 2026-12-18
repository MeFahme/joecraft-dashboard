const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const batasLogin = require('../middleware/batasLogin');

// Hash pembanding supaya waktu respons sama, baik email terdaftar maupun tidak.
const HASH_PALSU = bcrypt.hashSync('bukan-kata-sandi-sungguhan', 10);

// POST /api/login  { email, password }  ->  { token, email, nama }
exports.login = async (req, res) => {
  try {
    // Sudah divalidasi dan dirapikan (email huruf kecil) oleh middleware.
    const { email, password: sandi } = req.body;

    const { rows } = await db.query('SELECT id, email, nama, password_hash FROM pengguna WHERE email = $1 LIMIT 1', [email]);
    const pengguna = rows[0];
    const cocok = await bcrypt.compare(sandi, pengguna ? pengguna.password_hash : HASH_PALSU);

    if (!pengguna || !cocok) {
      batasLogin.catatGagal(req.ip);
      return res.status(401).json({ status: 'error', message: 'Email atau kata sandi salah.' });
    }

    batasLogin.hapus(req.ip);
    const token = jwt.sign({ sub: pengguna.id, email: pengguna.email }, process.env.JWT_SECRET, {
      algorithm: 'HS256',
      expiresIn: process.env.JWT_EXPIRES || '8h',
    });
    return res.status(200).json({
      status: 'success',
      data: { token, email: pengguna.email, nama: pengguna.nama },
    });
  } catch (error) {
    console.error('Error login:', error);
    return res.status(500).json({ status: 'error', message: 'Terjadi kesalahan pada server' });
  }
};

// PUT /api/password  { passwordLama, passwordBaru }  (butuh login)
exports.gantiPassword = async (req, res) => {
  try {
    const { passwordLama: lama, passwordBaru: baru } = req.body; // sudah divalidasi oleh middleware

    const { rows } = await db.query('SELECT id, password_hash FROM pengguna WHERE id = $1 LIMIT 1', [req.pengguna.sub]);
    const pengguna = rows[0];
    if (!pengguna || !(await bcrypt.compare(lama, pengguna.password_hash))) {
      batasLogin.catatGagal(req.ip);
      return res.status(400).json({ status: 'error', message: 'Kata sandi lama salah.' });
    }

    await db.query('UPDATE pengguna SET password_hash = $1 WHERE id = $2', [await bcrypt.hash(baru, 12), pengguna.id]);
    batasLogin.hapus(req.ip);
    return res.status(200).json({ status: 'success', message: 'Kata sandi berhasil diganti.' });
  } catch (error) {
    console.error('Error ganti password:', error);
    return res.status(500).json({ status: 'error', message: 'Terjadi kesalahan pada server' });
  }
};

// Huruf dan angka tanpa karakter yang mudah tertukar (0/O, 1/l/I), supaya mudah diketik dari chat.
const HURUF_SANDI = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
function buatSandiSementara(panjang = 12) {
  return Array.from({ length: panjang }, () => HURUF_SANDI[crypto.randomInt(HURUF_SANDI.length)]).join('');
}

// Batas: 3 reset per jam, supaya kunci bot yang bocor atau pesan berulang tidak terus mengganti sandi.
const BATAS_RESET = 3;
const JENDELA_RESET_MS = 60 * 60 * 1000;
let waktuReset = [];
exports._ulangiBatasReset = () => { waktuReset = []; };

// POST /api/v1/bot/reset-password  (hanya x-api-key bot)  ->  { email, passwordSementara }
// Mereset akun pemilik (OWNER_EMAIL). Pemanggilnya, bot WhatsApp, sudah menyaring nomor pengirim lewat daftar izin.
exports.resetPasswordBot = async (req, res) => {
  try {
    const email = String(process.env.OWNER_EMAIL || '').trim().toLowerCase();
    if (!email) {
      return res.status(503).json({ status: 'error', message: 'OWNER_EMAIL belum diisi di server, reset lewat WhatsApp belum aktif.' });
    }
    const sekarang = Date.now();
    waktuReset = waktuReset.filter((t) => sekarang - t < JENDELA_RESET_MS);
    if (waktuReset.length >= BATAS_RESET) {
      return res.status(429).json({ status: 'error', message: 'Terlalu sering reset kata sandi. Coba lagi satu jam lagi, atau hubungi tim pengembang.' });
    }

    const sandi = buatSandiSementara();
    const { rowCount } = await db.query('UPDATE pengguna SET password_hash = $1 WHERE email = $2', [await bcrypt.hash(sandi, 12), email]);
    if (!rowCount) {
      return res.status(404).json({ status: 'error', message: `Akun ${email} belum ada. Buat dulu dengan scripts/buat_pengguna.js.` });
    }

    waktuReset.push(sekarang);
    batasLogin.hapus(req.ip);
    return res.status(200).json({ status: 'success', data: { email, passwordSementara: sandi } });
  } catch (error) {
    console.error('Error reset password bot:', error);
    return res.status(500).json({ status: 'error', message: 'Terjadi kesalahan pada server' });
  }
};
