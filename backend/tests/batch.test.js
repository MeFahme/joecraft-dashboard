// Jalankan: npm test   (tanpa database; hanya menguji perapian baris kiriman bot)
const test = require('node:test');
const assert = require('node:assert/strict');
const { rapikanBaris } = require('../src/utils/batch');

const waktu = { tanggal: '2026-12-09', jam: '14:30' };

test('baris penjualan yang lengkap tetap tercatat', () => {
  const b = rapikanBaris(
    { pesan_asli: 'jual pouch ulap doyo 2 tunai 1jt3', keterangan: 'Jual pouch', kategori: 'Penjualan', jenis: 'masuk', nominal: 1300000, metode_bayar: 'Tunai', status: 'tercatat', uang_dari: 'kas_usaha' },
    waktu
  );
  assert.equal(b.status, 'tercatat');
  assert.equal(b.nominal, 1300000);
  assert.equal(b.uang_dari, null); // pemasukan tidak punya uang_dari
  assert.equal(b.dipakai_untuk, null);
  assert.equal(b.tanggal, '2026-12-09');
});

test('pengeluaran lengkap dari uang pribadi dipertahankan', () => {
  const b = rapikanBaris(
    { pesan_asli: 'pake uang pribadi beli pewarna 320rb', kategori: 'Bahan baku', jenis: 'keluar', nominal: 320000, uang_dari: 'uang_pribadi', dipakai_untuk: 'usaha', status: 'tercatat' },
    waktu
  );
  assert.equal(b.uang_dari, 'uang_pribadi');
  assert.equal(b.dipakai_untuk, 'usaha');
  assert.equal(b.status, 'tercatat');
});

test('data kurang lengkap ditandai perlu_dicek, bukan ditebak diam-diam', () => {
  const tanpaNominal = rapikanBaris({ pesan_asli: 'bayar tadi', jenis: 'keluar', status: 'tercatat', uang_dari: 'kas_usaha', dipakai_untuk: 'usaha' }, waktu);
  assert.equal(tanpaNominal.nominal, 0);
  assert.equal(tanpaNominal.status, 'perlu_dicek');

  const tanpaSumberUang = rapikanBaris({ pesan_asli: 'beli kain 100rb', jenis: 'keluar', nominal: 100000, status: 'tercatat' }, waktu);
  assert.equal(tanpaSumberUang.status, 'perlu_dicek');

  const jenisAneh = rapikanBaris({ pesan_asli: 'x', jenis: 'lainnya', nominal: 5, status: 'tercatat' }, waktu);
  assert.equal(jenisAneh.jenis, 'keluar');
  assert.equal(jenisAneh.status, 'perlu_dicek');
});

test('status dari ai-service yang sudah perlu_dicek atau dibatalkan tidak dinaikkan', () => {
  const b = rapikanBaris({ pesan_asli: 'x', jenis: 'masuk', nominal: 10, status: 'dibatalkan' }, waktu);
  assert.equal(b.status, 'dibatalkan');
});

test('kategori dan metode tak dikenal dibersihkan, teks dipotong, tanpa pesan asli dibuang', () => {
  const b = rapikanBaris({ pesan_asli: 'a'.repeat(2000), kategori: 'Sembarang', jenis: 'masuk', nominal: 10, metode_bayar: 'Kartu', status: 'tercatat', keterangan: 'k'.repeat(400) }, waktu);
  assert.equal(b.kategori, 'Lainnya');
  assert.equal(b.metode_bayar, null);
  assert.equal(b.pesan_asli.length, 1000);
  assert.equal(b.keterangan.length, 255);
  assert.equal(rapikanBaris({ pesan_asli: '   ', jenis: 'masuk', nominal: 1 }, waktu), null);
  assert.equal(rapikanBaris(null, waktu), null);
});

test('nominal tidak masuk akal tidak disimpan apa adanya', () => {
  assert.equal(rapikanBaris({ pesan_asli: 'x', jenis: 'masuk', nominal: -5 }, waktu).nominal, 0);
  assert.equal(rapikanBaris({ pesan_asli: 'x', jenis: 'masuk', nominal: 1e15 }, waktu).nominal, 0);
  assert.equal(rapikanBaris({ pesan_asli: 'x', jenis: 'masuk', nominal: '1300000' }, waktu).nominal, 1300000);
});

test('keterangan kosong diisi pesan asli', () => {
  assert.equal(rapikanBaris({ pesan_asli: 'jual pouch 2 tunai 1jt3', jenis: 'masuk', nominal: 1300000 }, waktu).keterangan, 'jual pouch 2 tunai 1jt3');
  assert.equal(rapikanBaris({ pesan_asli: 'x', keterangan: 'Jual pouch', jenis: 'masuk', nominal: 1 }, waktu).keterangan, 'Jual pouch');
});
