const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const batasLogin = require('../middleware/batasLogin');

// Hash pembanding supaya waktu respons sama, baik email terdaftar maupun tidak.
const HASH_PALSU = bcrypt.hashSync('bukan-kata-sandi-sungguhan', 10);

// POST /api/login  { email, password }  ->  { token, email, nama }
exports.login = async (req, res) => {
  try {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const sandi = String(req.body?.password ?? '');
    if (!email || !sandi) {
      return res.status(400).json({ status: 'error', message: 'Isi email dan kata sandi terlebih dahulu.' });
    }

    const [rows] = await db.query('SELECT id, email, nama, password_hash FROM pengguna WHERE email = ? LIMIT 1', [email]);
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
    const lama = String(req.body?.passwordLama ?? '');
    const baru = String(req.body?.passwordBaru ?? '');
    if (!lama || !baru) {
      return res.status(400).json({ status: 'error', message: 'Isi kata sandi lama dan kata sandi baru.' });
    }
    if (baru.length < 8) {
      return res.status(400).json({ status: 'error', message: 'Kata sandi baru minimal 8 karakter.' });
    }
    if (baru === lama) {
      return res.status(400).json({ status: 'error', message: 'Kata sandi baru harus berbeda dari yang lama.' });
    }

    const [rows] = await db.query('SELECT id, password_hash FROM pengguna WHERE id = ? LIMIT 1', [req.pengguna.sub]);
    const pengguna = rows[0];
    if (!pengguna || !(await bcrypt.compare(lama, pengguna.password_hash))) {
      batasLogin.catatGagal(req.ip);
      return res.status(400).json({ status: 'error', message: 'Kata sandi lama salah.' });
    }

    await db.query('UPDATE pengguna SET password_hash = ? WHERE id = ?', [await bcrypt.hash(baru, 12), pengguna.id]);
    batasLogin.hapus(req.ip);
    return res.status(200).json({ status: 'success', message: 'Kata sandi berhasil diganti.' });
  } catch (error) {
    console.error('Error ganti password:', error);
    return res.status(500).json({ status: 'error', message: 'Terjadi kesalahan pada server' });
  }
};
