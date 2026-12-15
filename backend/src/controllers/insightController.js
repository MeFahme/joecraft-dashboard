const { hitungRingkasan, bulanDariParameter } = require('./summaryController');
const { bacaPrediksiDS } = require('../utils/prediksiDS');
const { bulanBerikut } = require('../utils/forecast');
const { susunPermintaan, mintaInsight } = require('../utils/insightAi');
const { ambilInsight, buatPenyimpanan } = require('../utils/insightLayanan');
const pool = require('../config/db');

const simpanan = buatPenyimpanan(pool);
const mintaKeAi = (body) =>
  mintaInsight(body, { url: process.env.AI_SERVICE_URL, kunci: process.env.AI_SERVICE_API_KEY });

// GET /api/v1/insight?bulan=YYYY-MM|terkini
// Saran keuangan dari ai-service (Gemini, atau aturan bila Gemini tidak aktif). Hanya membaca data.
// Layanan AI mati bukan galat bagi dashboard: jawabannya 200 dengan data: null dan alasan.
exports.getInsight = async (req, res) => {
  try {
    const bulan = bulanDariParameter(req.query.bulan);
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(bulan || '')) {
      return res.status(400).json({ status: 'error', message: 'Parameter bulan wajib diisi (YYYY-MM)' });
    }
    const ringkasan = await hitungRingkasan(bulan);
    if (ringkasan.kosong) {
      return res.status(200).json({ status: 'success', data: null, alasan: 'belum ada transaksi bulan ini' });
    }
    const { data: ds } = bacaPrediksiDS(bulanBerikut(bulan));
    const { data, alasan, tersimpan } = await ambilInsight(susunPermintaan(ringkasan, ds), { minta: mintaKeAi, simpanan });
    if (!data) console.log(`[insight] tidak tersedia: ${alasan}`);
    return res.status(200).json({ status: 'success', data, alasan, tersimpan });
  } catch (error) {
    console.error('Error insight:', error);
    return res.status(500).json({ status: 'error', message: 'Terjadi kesalahan pada server' });
  }
};
