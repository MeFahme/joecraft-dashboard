const test = require('node:test');
const assert = require('node:assert/strict');
const { susunPermintaan, mintaInsight, _cache } = require('../src/utils/insightAi');

const ringkasan = { bulan: '2026-11', saldoKas: 3500000, pemasukan: 9000000, pengeluaranBisnis: 5150000, danaTercampur: 320000, kategori: [{ nama: 'Bahan baku' }] };
const ds = { bulan: '2026-12', total: 8400000, harga: { A: { nilai: [100, 110] }, B: { nilai: [50, 40] }, C: { nilai: [0, 5] } } };
const ok = { periode: '2026-11', ringkasan: 'r', saran: ['s'], peringatan: [], sumber_generasi: 'gemini' };
const balas = (status, isi) => async () => ({ ok: status < 400, status, json: async () => isi });

test('susunPermintaan: kas, kategori terbesar, bahan naik tertinggi', () => {
  const b = susunPermintaan(ringkasan, ds);
  assert.deepEqual(b.ringkasan_kas, { saldo_kas: 3500000, pemasukan: 9000000, pengeluaran_bisnis: 5150000, dana_tercampur: 320000, kategori_terbesar: 'Bahan baku' });
  assert.deepEqual(b.prediksi_ds, { bulan_target: '2026-12', estimasi_pengeluaran: 8400000, bahan_naik_tertinggi: { nama: 'A', tren_persen: 10 } });
});

test('susunPermintaan: prediksi bulan lain atau tanpa DS tidak disertakan', () => {
  assert.equal(susunPermintaan(ringkasan, { ...ds, bulan: '2027-01' }).prediksi_ds, undefined);
  assert.equal(susunPermintaan(ringkasan, null).prediksi_ds, undefined);
});

test('mintaInsight: tanpa konfigurasi tidak memanggil apa pun', async () => {
  const r = await mintaInsight({ x: 1 }, { url: '', kunci: '', fetchFn: () => { throw new Error('jangan'); } });
  assert.equal(r.data, null);
});

test('mintaInsight: sukses, header kunci, dan cache', async () => {
  _cache.clear();
  let n = 0, header;
  const f = async (u, o) => { n++; header = o.headers['X-API-Key']; return balas(200, ok)(); };
  const a = await mintaInsight({ k: 'cache' }, { url: 'http://ai/', kunci: 'rahasia', fetchFn: f });
  const b = await mintaInsight({ k: 'cache' }, { url: 'http://ai/', kunci: 'rahasia', fetchFn: f });
  assert.equal(a.data.ringkasan, 'r');
  assert.equal(header, 'rahasia');
  assert.equal(n, 1);
  assert.deepEqual(a, b);
});

test('mintaInsight: 401, jawaban salah bentuk, dan jaringan mati menjadi alasan, bukan galat', async () => {
  _cache.clear();
  const o = { url: 'http://ai', kunci: 'k' };
  assert.match((await mintaInsight({ k: 1 }, { ...o, fetchFn: balas(401, { detail: 'x' }) })).alasan, /401/);
  assert.match((await mintaInsight({ k: 2 }, { ...o, fetchFn: balas(200, { ringkasan: 5 }) })).alasan, /kontrak/);
  assert.match((await mintaInsight({ k: 3 }, { ...o, fetchFn: async () => { throw new Error('ECONNREFUSED'); } })).alasan, /tidak bisa dihubungi/);
});

test('mintaInsight: kegagalan di-cache singkat lalu dicoba lagi', async () => {
  _cache.clear();
  let t = 1000, n = 0;
  const o = { url: 'http://ai', kunci: 'k', sekarang: () => t, fetchFn: async () => { n++; throw new Error('x'); } };
  await mintaInsight({ k: 9 }, o); await mintaInsight({ k: 9 }, o);
  assert.equal(n, 1);
  t += 31000; await mintaInsight({ k: 9 }, o);
  assert.equal(n, 2);
});

test('mintaInsight: permintaan kembar yang bersamaan hanya memanggil AI sekali', async () => {
  _cache.clear();
  let n = 0;
  const f = async () => { n++; await new Promise((r) => setTimeout(r, 20)); return balas(200, ok)(); };
  const o = { url: 'http://ai', kunci: 'k', fetchFn: f };
  const [a, b] = await Promise.all([mintaInsight({ k: 'dua' }, o), mintaInsight({ k: 'dua' }, o)]);
  assert.equal(n, 1);
  assert.equal(a.data.ringkasan, b.data.ringkasan);
});

test('mintaInsight: jawaban Gemini disimpan 6 jam, jawaban cadangan hanya 5 menit', async () => {
  _cache.clear();
  let t = 0, n = 0;
  const gemini = async () => { n++; return balas(200, ok)(); };
  const cadangan = async () => { n++; return balas(200, { ...ok, sumber_generasi: 'fallback_rule' })(); };
  const o = (fetchFn) => ({ url: 'http://ai', kunci: 'k', sekarang: () => t, fetchFn });
  await mintaInsight({ k: 'g' }, o(gemini)); t = 5 * 3600 * 1000; await mintaInsight({ k: 'g' }, o(gemini));
  assert.equal(n, 1); // masih di cache setelah 5 jam
  t = 7 * 3600 * 1000; await mintaInsight({ k: 'g' }, o(gemini));
  assert.equal(n, 2);
  t = 0; await mintaInsight({ k: 'c' }, o(cadangan)); t = 6 * 60 * 1000; await mintaInsight({ k: 'c' }, o(cadangan));
  assert.equal(n, 4); // cadangan kedaluwarsa setelah 5 menit
});
