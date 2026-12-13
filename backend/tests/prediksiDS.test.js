const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { bacaPrediksiDS } = require('../src/utils/prediksiDS');

const ASLI = path.join(__dirname, '..', '..', 'ds-pipeline', 'prediksi.json');
const baca = () => JSON.parse(fs.readFileSync(ASLI, 'utf8'));
const simpan = (obj) => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ds-')), 'p.json');
  fs.writeFileSync(f, typeof obj === 'string' ? obj : JSON.stringify(obj));
  return f;
};

test('file asli tim DS valid untuk 2026-12', () => {
  const r = bacaPrediksiDS('2026-12', ASLI);
  assert.equal(r.alasan, null);
  assert.equal(r.data.total, 8400000);
});

test('bulan berbeda ditolak (perkiraan basi)', () => {
  const r = bacaPrediksiDS('2027-01', ASLI);
  assert.equal(r.data, null);
  assert.match(r.alasan, /2026-12/);
});

test('file tidak ada / bukan JSON ditolak', () => {
  assert.match(bacaPrediksiDS('2026-12', '/tidak/ada.json').alasan, /tidak ditemukan/);
  assert.match(bacaPrediksiDS('2026-12', simpan('{rusak')).alasan, /JSON/);
});

test('angka tidak valid dan kisaran terbalik ditolak', () => {
  const a = baca(); a.total = '8400000';
  assert.equal(bacaPrediksiDS('2026-12', simpan(a)).data, null);
  const b = baca(); b.rendah = b.tinggi + 1;
  assert.match(bacaPrediksiDS('2026-12', simpan(b)).alasan, /kisaran/);
});

test('kategori kurang atau deret harga tidak sepanjang bulan_harga ditolak', () => {
  const a = baca(); a.kategori = a.kategori.slice(1);
  assert.match(bacaPrediksiDS('2026-12', simpan(a)).alasan, /kategori/);
  const b = baca(); b.harga['Benang sulam'].nilai.pop();
  assert.match(bacaPrediksiDS('2026-12', simpan(b)).alasan, /harga/);
});
