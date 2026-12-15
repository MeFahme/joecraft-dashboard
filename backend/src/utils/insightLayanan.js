// Mengatur kapan saran keuangan diambil dari database (tabel insight_ai) dan kapan dibuat ulang oleh AI.
//  - Saran untuk angka yang sama disimpan sekali dan dipakai ulang (tetap ada setelah restart/tidur).
//  - Saran cadangan (bukan dari Gemini) ditampilkan dulu, lalu dicoba diperbarui Gemini di belakang layar.
//  - Kalau tabel belum ada atau database bermasalah, semuanya tetap jalan tanpa penyimpanan.

const crypto = require('crypto');

const BASI_CADANGAN_MS = 5 * 60 * 1000; // jawaban cadangan lebih tua dari ini dicoba diperbarui Gemini

const sidikDari = (body) => crypto.createHash('sha256').update(JSON.stringify(body)).digest('hex');

/** Penyimpanan di PostgreSQL. `pool` boleh diganti objek tiruan saat uji. */
function buatPenyimpanan(pool) {
  return {
    async ambil(periode, sidik) {
      const { rows } = await pool.query(
        'SELECT hasil, dibuat_pada FROM insight_ai WHERE periode = $1 AND sidik = $2',
        [periode, sidik],
      );
      return rows[0] ? { hasil: rows[0].hasil, dibuat: new Date(rows[0].dibuat_pada).getTime() } : null;
    },
    async simpan(periode, sidik, hasil) {
      await pool.query(
        `INSERT INTO insight_ai (periode, sidik, hasil, sumber_generasi)
         VALUES ($1, $2, $3::jsonb, $4)
         ON CONFLICT (periode, sidik)
         DO UPDATE SET hasil = EXCLUDED.hasil, sumber_generasi = EXCLUDED.sumber_generasi, dibuat_pada = CURRENT_TIMESTAMP`,
        [periode, sidik, JSON.stringify(hasil), hasil.sumber_generasi],
      );
    },
  };
}

const sedangDiperbarui = new Set();

/**
 * @param body      isi permintaan ke AI (dari susunPermintaan)
 * @param deps      { minta(body) -> {data, alasan}, simpanan: {ambil, simpan}|null, sekarang?: () => ms }
 * @returns { data, alasan, tersimpan }
 */
async function ambilInsight(body, { minta, simpanan, sekarang = Date.now }) {
  const periode = body.periode;
  const sidik = sidikDari(body);

  const catat = (apa, e) => console.log(`[insight] penyimpanan ${apa} gagal: ${e.message}`);

  if (simpanan) {
    try {
      const ada = await simpanan.ambil(periode, sidik);
      if (ada) {
        const basiCadangan = ada.hasil.sumber_generasi !== 'gemini' && sekarang() - ada.dibuat > BASI_CADANGAN_MS;
        if (basiCadangan && !sedangDiperbarui.has(sidik)) {
          sedangDiperbarui.add(sidik);
          minta(body)
            .then((r) => (r.data && r.data.sumber_generasi === 'gemini' ? simpanan.simpan(periode, sidik, r.data) : null))
            .catch((e) => catat('memperbarui', e))
            .finally(() => sedangDiperbarui.delete(sidik));
        }
        return { data: ada.hasil, alasan: null, tersimpan: true };
      }
    } catch (e) {
      catat('membaca', e);
    }
  }

  const baru = await minta(body);
  if (baru.data && simpanan) {
    try {
      await simpanan.simpan(periode, sidik, baru.data);
    } catch (e) {
      catat('menyimpan', e);
    }
  }
  return { ...baru, tersimpan: false };
}

module.exports = { ambilInsight, buatPenyimpanan, sidikDari, BASI_CADANGAN_MS, _sedangDiperbarui: sedangDiperbarui };
