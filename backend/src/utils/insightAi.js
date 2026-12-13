// Menyusun permintaan ke ai-service (/ai/insight) dari ringkasan dashboard + prediksi DS,
// lalu memanggilnya dengan batas waktu dan cache singkat supaya membuka dashboard berulang-ulang
// tidak menghabiskan jatah Gemini. Kegagalan tidak pernah melempar galat: hasilnya { data: null, alasan }.

const { bulanBerikut } = require('./forecast');

const TTL_BERHASIL = 10 * 60 * 1000; // 10 menit
const TTL_GAGAL = 30 * 1000; // jangan menekan layanan yang sedang bermasalah
const cache = new Map(); // kunci (isi permintaan) -> { sampai, hasil }
const berjalan = new Map(); // kunci -> Promise, supaya permintaan kembar yang bersamaan hanya memanggil AI sekali

// ai-service menunggu Gemini sampai 15 detik sebelum memakai cadangan aturan; batas kita harus lebih lama
// dari itu supaya jawaban cadangannya tetap sempat diterima.
const BATAS_BAWAAN_MS = 25000;

const bulat = (n) => Math.max(0, Math.round(Number(n) || 0));

function bahanNaikTertinggi(harga) {
  let terbaik = null;
  for (const [nama, h] of Object.entries(harga || {})) {
    const awal = h.nilai?.[0];
    if (!awal) continue;
    const persen = ((h.nilai.at(-1) - awal) / awal) * 100;
    if (persen > 0 && (!terbaik || persen > terbaik.tren_persen)) {
      terbaik = { nama: String(nama).slice(0, 80), tren_persen: Math.min(500, Math.round(persen * 10) / 10) };
    }
  }
  return terbaik;
}

/** @param ringkasan hasil hitungRingkasan();  @param ds isi prediksi.json yang sudah valid, atau null */
function susunPermintaan(ringkasan, ds) {
  const body = {
    periode: ringkasan.bulan,
    ringkasan_kas: {
      saldo_kas: Math.round(ringkasan.saldoKas),
      pemasukan: bulat(ringkasan.pemasukan),
      pengeluaran_bisnis: bulat(ringkasan.pengeluaranBisnis),
      dana_tercampur: bulat(ringkasan.danaTercampur),
      kategori_terbesar: ringkasan.kategori?.[0]?.nama?.slice(0, 60) || null,
    },
  };
  if (ds && ds.bulan === bulanBerikut(ringkasan.bulan)) {
    body.prediksi_ds = { bulan_target: ds.bulan, estimasi_pengeluaran: bulat(ds.total) };
    const naik = bahanNaikTertinggi(ds.harga);
    if (naik) body.prediksi_ds.bahan_naik_tertinggi = naik;
  }
  return body;
}

async function mintaInsight(body, { url, kunci, batasMs = Number(process.env.AI_SERVICE_TIMEOUT_MS) || BATAS_BAWAAN_MS, sekarang = Date.now, fetchFn = fetch } = {}) {
  if (!url || !kunci) return { data: null, alasan: 'layanan AI belum dikonfigurasi' };
  const k = JSON.stringify(body);
  const ada = cache.get(k);
  if (ada && ada.sampai > sekarang()) return ada.hasil;
  if (berjalan.has(k)) return berjalan.get(k);
  const p = panggilAi(k, { url, kunci, batasMs, sekarang, fetchFn }).finally(() => berjalan.delete(k));
  berjalan.set(k, p);
  return p;
}

async function panggilAi(k, { url, kunci, batasMs, sekarang, fetchFn }) {
  let hasil;
  try {
    const res = await fetchFn(`${url.replace(/\/+$/, '')}/ai/insight`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-Key': kunci },
      body: k,
      signal: AbortSignal.timeout(batasMs),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      hasil = { data: null, alasan: `layanan AI menjawab ${res.status}` };
    } else if (typeof j.ringkasan !== 'string' || !Array.isArray(j.saran) || !Array.isArray(j.peringatan)) {
      hasil = { data: null, alasan: 'jawaban layanan AI tidak sesuai kontrak' };
    } else {
      hasil = {
        data: {
          periode: j.periode,
          ringkasan: j.ringkasan,
          saran: j.saran.filter((s) => typeof s === 'string'),
          peringatan: j.peringatan.filter((s) => typeof s === 'string'),
          sumber_generasi: j.sumber_generasi === 'gemini' ? 'gemini' : 'fallback_rule',
        },
        alasan: null,
      };
    }
  } catch (e) {
    hasil = { data: null, alasan: e.name === 'TimeoutError' ? 'layanan AI terlalu lama menjawab' : 'layanan AI tidak bisa dihubungi' };
  }
  cache.set(k, { sampai: sekarang() + (hasil.data ? TTL_BERHASIL : TTL_GAGAL), hasil });
  if (cache.size > 50) cache.delete(cache.keys().next().value);
  return hasil;
}

module.exports = { susunPermintaan, mintaInsight, bahanNaikTertinggi, _cache: cache };
