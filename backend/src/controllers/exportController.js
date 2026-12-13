const db = require('../config/db');
const { buatLaporanExcel } = require('../utils/excel');
const { hitungRingkasan, bulanDariParameter } = require('./summaryController');

// GET /api/v1/export.xlsx?bulan=YYYY-MM|terkini  (bulan kosong = semua transaksi, ringkasan bulan berjalan)
exports.exportExcel = async (req, res) => {
  try {
    const bulanRingkasan = bulanDariParameter(req.query.bulan || 'terkini');
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(bulanRingkasan)) {
      return res.status(400).json({ status: 'error', message: 'Format bulan harus YYYY-MM.' });
    }

    const tersaring = Boolean(req.query.bulan);
    const { rows } = await db.query(
      `SELECT id AS nomor, to_char(tanggal, 'YYYY-MM-DD') AS tanggal, jam, pesan_asli, keterangan,
              kategori, jenis, nominal, uang_dari, dipakai_untuk, metode_bayar, status
         FROM transactions
        ${tersaring ? "WHERE to_char(tanggal, 'YYYY-MM') = $1" : ''}
        ORDER BY tanggal ASC, jam ASC, id ASC`,
      tersaring ? [bulanRingkasan] : []
    );

    const isi = await buatLaporanExcel(rows, await hitungRingkasan(bulanRingkasan));
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="Laporan_JoECraft_${bulanRingkasan}.xlsx"`,
    });
    return res.status(200).send(isi);
  } catch (error) {
    console.error('Error exporting excel:', error);
    return res.status(500).json({ status: 'error', message: 'Gagal membuat file Excel' });
  }
};
