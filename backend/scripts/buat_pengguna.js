// Membuat akun, atau mengganti kata sandi kalau emailnya sudah ada.
//   node scripts/buat_pengguna.js email@contoh.com "Nama Pengguna"
// Kata sandi diketik di terminal (tidak tampil) dan disimpan sebagai hash bcrypt.
require('dotenv').config();
const readline = require('readline');
const bcrypt = require('bcryptjs');
const db = require('../src/config/db');

const [email, nama] = process.argv.slice(2);
if (!email || !email.includes('@')) {
  console.error('Pemakaian: node scripts/buat_pengguna.js email@contoh.com "Nama Pengguna"');
  process.exit(1);
}

function tanya(pertanyaan) {
  return new Promise((selesai) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => {
      if (s.includes(pertanyaan)) process.stdout.write(s);
    };
    rl.question(pertanyaan, (jawab) => {
      rl.close();
      process.stdout.write('\n');
      selesai(jawab);
    });
  });
}

(async () => {
  const sandi = await tanya('Kata sandi (minimal 8 karakter): ');
  if (sandi.length < 8) throw new Error('Kata sandi minimal 8 karakter.');
  if (sandi !== (await tanya('Ulangi kata sandi: '))) throw new Error('Kedua kata sandi tidak sama.');

  await db.query(`CREATE TABLE IF NOT EXISTS pengguna (
    id INT NOT NULL AUTO_INCREMENT,
    email VARCHAR(150) NOT NULL,
    nama VARCHAR(100) NOT NULL DEFAULT '',
    password_hash VARCHAR(100) NOT NULL,
    dibuat_pada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_email (email)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  const hash = await bcrypt.hash(sandi, 12);
  await db.query(
    `INSERT INTO pengguna (email, nama, password_hash) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), nama = IF(VALUES(nama) = '', nama, VALUES(nama))`,
    [email.trim().toLowerCase(), nama ?? '', hash]
  );
  console.log(`Akun ${email.trim().toLowerCase()} siap dipakai.`);
  process.exit(0);
})().catch((e) => {
  console.error('Gagal:', e.message);
  process.exit(1);
});
