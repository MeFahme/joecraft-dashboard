const db = require('../config/db');

function formatBulanYYYYMM(tanggal) {
  if (!tanggal) return '';

  // Jika tipe DATE dari pg dikembalikan sebagai string 'YYYY-MM-DD'
  if (typeof tanggal === 'string') {
    return tanggal.slice(0, 7);
  }

  // Jika dikembalikan sebagai objek Date, gunakan komponen lokal agar tidak bergeser hari
  const dt = new Date(tanggal);
  const tahun = dt.getFullYear();
  const bulan = String(dt.getMonth() + 1).padStart(2, '0');
  return `${tahun}-${bulan}`;
}

exports.getForecast = async (req, res) => {
  try {
    // Ambil data transaksi 'keluar' yang dipakai untuk 'usaha' dan berstatus 'tercatat'
    const result = await db.query(
      "SELECT tanggal, nominal FROM transactions WHERE jenis = 'keluar' AND dipakai_untuk = 'usaha' AND status = 'tercatat'"
    );
    const rows = result.rows;

    if (rows.length === 0) {
      return res.status(200).json({ status: 'success', data: null });
    }

    // Hitung total pengeluaran per bulan untuk rata-rata sederhana
    const perBulan = {};
    let totalSemua = 0;

    rows.forEach((row) => {
      const bulanStr = formatBulanYYYYMM(row.tanggal); // YYYY-MM
      const nilai = Number(row.nominal) || 0;
      if (bulanStr) {
        perBulan[bulanStr] = (perBulan[bulanStr] || 0) + nilai;
      }
      totalSemua += nilai;
    });

    const daftarBulan = Object.keys(perBulan).sort();
    const jumlahBulan = daftarBulan.length || 1;
    const rataRata = Math.round(totalSemua / jumlahBulan);

    // Bulan berjalan berdasarkan waktu lokal saat ini
    const sekarang = new Date();
    const bulanSekarang = `${sekarang.getFullYear()}-${String(sekarang.getMonth() + 1).padStart(2, '0')}`;
    const berjalan = perBulan[bulanSekarang] || 0;

    // Struktur return disesuaikan dengan ekspektasi frontend (prediksi + berjalan)
    return res.status(200).json({
      status: 'success',
      data: {
        perkiraan: rataRata,
        berjalan: berjalan,
        catatan: `Dihitung dari rata-rata ${jumlahBulan} bulan transaksi usaha tercatat.`,
      },
    });
  } catch (error) {
    console.error('Error calculating forecast:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Gagal menghitung perkiraan pengeluaran',
    });
  }
};