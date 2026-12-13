// Membaca hasil model tim Data Science (ds-pipeline/prediksi.json) untuk halaman Estimasi.
// File itu dibuat di luar aplikasi (python forecast_pipeline.py), jadi isinya diperiksa dulu:
// kalau rusak, tidak lengkap, atau untuk bulan lain, dianggap tidak ada dan /forecast
// memakai penghitung dasar (utils/forecast.js).

const fs = require('fs');
const path = require('path');

const LOKASI_BAWAAN = path.join(__dirname, '..', '..', '..', 'ds-pipeline', 'prediksi.json');
const KATEGORI = ['Bahan baku', 'Upah pengrajin', 'Ongkir', 'Kemasan', 'Lainnya'];

const angkaValid = (x) => typeof x === 'number' && Number.isFinite(x) && x >= 0;

// Mengembalikan alasan penolakan (teks) atau null kalau isinya layak dipakai.
function periksaBentuk(d, bulanTarget) {
  if (!d || typeof d !== 'object') return 'isi file bukan objek';
  if (d.bulan !== bulanTarget) return `perkiraan untuk ${d.bulan}, sedangkan yang dibutuhkan ${bulanTarget}`;
  for (const k of ['total', 'rendah', 'tinggi', 'jumlah_bulan_data']) {
    if (!angkaValid(d[k])) return `"${k}" bukan angka yang valid`;
  }
  if (d.rendah > d.total || d.total > d.tinggi) return 'kisaran tidak masuk akal (rendah/total/tinggi)';
  if (!Array.isArray(d.realisasi) || d.realisasi.length === 0 || !d.realisasi.every((r) => r && typeof r.bulan === 'string' && angkaValid(r.nilai))) {
    return '"realisasi" tidak valid';
  }
  if (!Array.isArray(d.kategori) || KATEGORI.some((n) => !d.kategori.some((k) => k && k.nama === n))) {
    return '"kategori" tidak lengkap';
  }
  if (!d.kategori.every((k) => ['oktober', 'estimasi', 'rendah', 'tinggi'].every((f) => angkaValid(k[f])))) {
    return 'angka pada "kategori" tidak valid';
  }
  if (!d.harga || typeof d.harga !== 'object' || !Array.isArray(d.bulan_harga)) return '"harga" atau "bulan_harga" tidak valid';
  for (const h of Object.values(d.harga)) {
    if (!h || !Array.isArray(h.nilai) || h.nilai.length !== d.bulan_harga.length || !h.nilai.every(angkaValid)) {
      return 'deret harga tidak sesuai dengan "bulan_harga"';
    }
  }
  if (!Array.isArray(d.catatan) || !Array.isArray(d.belanja) || typeof d.metode !== 'string') return '"catatan", "belanja", atau "metode" tidak valid';
  if (!d.belanja.every((b) => b && typeof b.nama === 'string' && angkaValid(b.harga) && angkaValid(b.kebutuhan) && Number.isFinite(b.tren))) {
    return '"belanja" tidak valid';
  }
  return null;
}

/**
 * @param {string} bulanTarget  bulan yang diperkirakan (YYYY-MM)
 * @param {string} [lokasi]     path file; bawaan: env PREDIKSI_DS_PATH atau ds-pipeline/prediksi.json
 * @returns {{data: object|null, alasan: string|null}}
 */
function bacaPrediksiDS(bulanTarget, lokasi = process.env.PREDIKSI_DS_PATH || LOKASI_BAWAAN) {
  let mentah;
  try {
    mentah = fs.readFileSync(lokasi, 'utf8');
  } catch (e) {
    return { data: null, alasan: e.code === 'ENOENT' ? 'file prediksi tidak ditemukan' : `file tidak bisa dibaca (${e.code})` };
  }
  let d;
  try {
    d = JSON.parse(mentah);
  } catch {
    return { data: null, alasan: 'file bukan JSON yang valid' };
  }
  const alasan = periksaBentuk(d, bulanTarget);
  return alasan ? { data: null, alasan } : { data: d, alasan: null };
}

module.exports = { bacaPrediksiDS, periksaBentuk, KATEGORI };
