const test = require('node:test');
const assert = require('node:assert/strict');
const { ambilInsight, buatPenyimpanan, sidikDari, BASI_CADANGAN_MS, _sedangDiperbarui } = require('../src/utils/insightLayanan');

const body = { periode: '2026-11', ringkasan_kas: { saldo_kas: 1 } };
const gemini = { ringkasan: 'g', saran: [], peringatan: [], sumber_generasi: 'gemini' };
const cadangan = { ringkasan: 'c', saran: [], peringatan: [], sumber_generasi: 'fallback_rule' };

function simpananTiruan() {
  const baris = new Map();
  return {
    baris,
    async ambil(p, s) { return baris.get(`${p}|${s}`) ?? null; },
    async simpan(p, s, h) { baris.set(`${p}|${s}`, { hasil: h, dibuat: Date.now() }); },
  };
}
const tunggu = () => new Promise((r) => setImmediate(r));

test('sidik sama untuk angka sama, beda bila angka berubah', () => {
  assert.equal(sidikDari(body), sidikDari({ ...body }));
  assert.notEqual(sidikDari(body), sidikDari({ ...body, ringkasan_kas: { saldo_kas: 2 } }));
});

test('belum ada tersimpan: AI dipanggil lalu hasilnya disimpan; panggilan berikutnya dari database', async () => {
  const simpanan = simpananTiruan();
  let n = 0;
  const minta = async () => { n++; return { data: gemini, alasan: null }; };
  const a = await ambilInsight(body, { minta, simpanan });
  const b = await ambilInsight(body, { minta, simpanan });
  assert.equal(a.tersimpan, false);
  assert.equal(b.tersimpan, true);
  assert.equal(b.data.ringkasan, 'g');
  assert.equal(n, 1);
});

test('AI gagal: tidak ada yang disimpan', async () => {
  const simpanan = simpananTiruan();
  const r = await ambilInsight(body, { minta: async () => ({ data: null, alasan: 'mati' }), simpanan });
  assert.equal(r.data, null);
  assert.equal(simpanan.baris.size, 0);
});

test('jawaban cadangan baru: dipakai tanpa memanggil AI lagi', async () => {
  const simpanan = simpananTiruan();
  await simpanan.simpan('2026-11', sidikDari(body), cadangan);
  let n = 0;
  const r = await ambilInsight(body, { minta: async () => { n++; return { data: gemini, alasan: null }; }, simpanan });
  await tunggu();
  assert.equal(r.data.ringkasan, 'c');
  assert.equal(n, 0);
});

test('jawaban cadangan basi: ditampilkan dulu, Gemini dicoba di belakang layar dan disimpan', async () => {
  const simpanan = simpananTiruan();
  await simpanan.simpan('2026-11', sidikDari(body), cadangan);
  simpanan.baris.get(`2026-11|${sidikDari(body)}`).dibuat = Date.now() - BASI_CADANGAN_MS - 1000;
  let n = 0;
  const r = await ambilInsight(body, { minta: async () => { n++; return { data: gemini, alasan: null }; }, simpanan });
  assert.equal(r.data.ringkasan, 'c'); // yang lama langsung tampil
  await tunggu(); await tunggu();
  assert.equal(n, 1);
  assert.equal((await simpanan.ambil('2026-11', sidikDari(body))).hasil.ringkasan, 'g');
  assert.equal(_sedangDiperbarui.size, 0);
});

test('jawaban Gemini tersimpan tidak pernah dibuat ulang, seberapa pun lamanya', async () => {
  const simpanan = simpananTiruan();
  await simpanan.simpan('2026-11', sidikDari(body), gemini);
  simpanan.baris.get(`2026-11|${sidikDari(body)}`).dibuat = 0;
  let n = 0;
  await ambilInsight(body, { minta: async () => { n++; return { data: cadangan, alasan: null }; }, simpanan });
  await tunggu();
  assert.equal(n, 0);
});

test('pembaruan latar yang hanya menghasilkan cadangan tidak menimpa simpanan', async () => {
  const simpanan = simpananTiruan();
  await simpanan.simpan('2026-11', sidikDari(body), cadangan);
  simpanan.baris.get(`2026-11|${sidikDari(body)}`).dibuat = 0;
  await ambilInsight(body, { minta: async () => ({ data: { ...cadangan, ringkasan: 'c2' }, alasan: null }), simpanan });
  await tunggu(); await tunggu();
  assert.equal((await simpanan.ambil('2026-11', sidikDari(body))).hasil.ringkasan, 'c');
});

test('tabel belum ada atau database error: tetap jalan tanpa penyimpanan', async () => {
  const rusak = { ambil: async () => { throw new Error('relation "insight_ai" does not exist'); }, simpan: async () => { throw new Error('x'); } };
  const r = await ambilInsight(body, { minta: async () => ({ data: gemini, alasan: null }), simpanan: rusak });
  assert.equal(r.data.ringkasan, 'g');
});

test('buatPenyimpanan: SQL memakai parameter dan upsert', async () => {
  const dipanggil = [];
  const pool = { query: async (sql, p) => { dipanggil.push([sql, p]); return { rows: [] }; } };
  const s = buatPenyimpanan(pool);
  assert.equal(await s.ambil('2026-11', 'abc'), null);
  await s.simpan('2026-11', 'abc', gemini);
  assert.match(dipanggil[0][0], /WHERE periode = \$1 AND sidik = \$2/);
  assert.match(dipanggil[1][0], /ON CONFLICT \(periode, sidik\)/);
  assert.deepEqual(dipanggil[1][1], ['2026-11', 'abc', JSON.stringify(gemini), 'gemini']);
});
