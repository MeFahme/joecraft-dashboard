const db = require('../config/db');
const { waktuSekarangWITA } = require('../utils/helpers');
const { hitungForecast, bulanBerikut } = require('../utils/forecast');
const { bacaPrediksiDS } = require('../utils/prediksiDS');

// GET /api/forecast: perkiraan pengeluaran bulan depan untuk halaman Estimasi.
// Memakai hasil model tim DS (ds-pipeline/prediksi.json) bila file-nya valid dan untuk bulan yang
// dibutuhkan (sumber: 'model_ds'); kalau tidak, memakai penghitung dasar (sumber: 'rata_rata').
// Mengembalikan data: null kalau tidak ada keduanya (belum ada satu bulan penuh transaksi).
exports.getForecast = async (req, res) => {
  try {
    // Dikelompokkan di SQL supaya tidak bergantung pada zona waktu server.
    const { rows: pengeluaran } = await db.query(
      `SELECT to_char(tanggal, 'YYYY-MM') AS bulan, kategori, SUM(nominal) AS total
         FROM transactions
        WHERE jenis = 'keluar' AND dipakai_untuk = 'usaha' AND status = 'tercatat'
        GROUP BY 1, kategori`
    );

    // Tabel riwayat bahan baku belum tentu ada di semua database; kalau tidak ada, lanjut tanpa itu.
    let bahan = [];
    try {
      ({ rows: bahan } = await db.query(
        `SELECT bulan, nama_bahan, satuan, harga_satuan, jumlah_kebutuhan
           FROM riwayat_bahan_baku ORDER BY bulan, id`
      ));
    } catch (e) {
      if (e.code !== '42P01') throw e; // 42P01 = tabel tidak ada
    }

    const acuan = waktuSekarangWITA().tanggal;
    const { data: ds, alasan } = bacaPrediksiDS(bulanBerikut(acuan.slice(0, 7)));
    let data;
    if (ds) {
      // Pengeluaran bulan berjalan tetap dari database (model DS tidak memilikinya).
      const berjalan = pengeluaran
        .filter((r) => r.bulan === acuan.slice(0, 7))
        .reduce((s, r) => s + Number(r.total), 0);
      data = { ...ds, berjalan, sumber: 'model_ds' };
    } else {
      console.log(`[forecast] memakai rata-rata sederhana: ${alasan}`);
      const dasar = hitungForecast(pengeluaran, bahan, acuan);
      data = dasar && { ...dasar, sumber: 'rata_rata' };
    }
    return res.status(200).json({ status: 'success', data });
  } catch (error) {
    console.error('Error calculating forecast:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Gagal menghitung perkiraan pengeluaran',
    });
  }
};
