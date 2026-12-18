const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const db = require('../src/config/db');
const auth = require('../src/controllers/authController');
const { wajibKunciBot } = require('../src/middleware/auth');

function res() {
  return { kode: 200, isi: null, status(k) { this.kode = k; return this; }, json(b) { this.isi = b; return this; } };
}
const req = { ip: '1.1.1.1', get: () => undefined };

test('reset: OWNER_EMAIL kosong -> 503', async () => {
  delete process.env.OWNER_EMAIL;
  const r = res();
  await auth.resetPasswordBot(req, r);
  assert.equal(r.kode, 503);
});

test('reset: sukses membuat sandi sementara yang cocok dengan hash tersimpan', async () => {
  auth._ulangiBatasReset();
  process.env.OWNER_EMAIL = 'Owner@Contoh.com';
  let hashTersimpan, emailDipakai;
  db.query = async (sql, params) => { hashTersimpan = params[0]; emailDipakai = params[1]; return { rowCount: 1 }; };
  const r = res();
  await auth.resetPasswordBot(req, r);
  assert.equal(r.kode, 200);
  assert.equal(emailDipakai, 'owner@contoh.com');
  assert.equal(r.isi.data.passwordSementara.length, 12);
  assert.ok(await bcrypt.compare(r.isi.data.passwordSementara, hashTersimpan));
});

test('reset: akun tidak ada -> 404', async () => {
  auth._ulangiBatasReset();
  process.env.OWNER_EMAIL = 'tidakada@contoh.com';
  db.query = async () => ({ rowCount: 0 });
  const r = res();
  await auth.resetPasswordBot(req, r);
  assert.equal(r.kode, 404);
});

test('reset: lebih dari 3 kali per jam -> 429', async () => {
  auth._ulangiBatasReset();
  process.env.OWNER_EMAIL = 'owner@contoh.com';
  db.query = async () => ({ rowCount: 1 });
  for (let i = 0; i < 3; i++) await auth.resetPasswordBot(req, res());
  const r = res();
  await auth.resetPasswordBot(req, r);
  assert.equal(r.kode, 429);
});

test('wajibKunciBot: tanpa kunci / kunci salah ditolak, kunci benar lolos', () => {
  process.env.BOT_API_KEY = 'k'.repeat(24);
  const coba = (kunci) => {
    const r = res(); let lolos = false;
    wajibKunciBot({ get: () => kunci }, r, () => { lolos = true; });
    return { kode: r.kode, lolos };
  };
  assert.deepEqual(coba(undefined), { kode: 401, lolos: false });
  assert.deepEqual(coba('salah'), { kode: 401, lolos: false });
  assert.deepEqual(coba('k'.repeat(24)), { kode: 200, lolos: true });
  delete process.env.BOT_API_KEY;
  assert.deepEqual(coba('k'.repeat(24)), { kode: 401, lolos: false });
});
