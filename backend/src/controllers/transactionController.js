const db = require('../config/db');


// Kolom yang dikirim ke frontend. Tanggal diformat di SQL (bukan lewat objek Date) supaya
// tidak bergeser oleh zona waktu server, dan nomor memakai id.
const KOLOM = `id AS nomor, DATE_FORMAT(tanggal, '%Y-%m-%d') AS tanggal, jam, pesan_asli, keterangan,
  kategori, jenis, nominal, uang_dari, dipakai_untuk, metode_bayar, status, bacaan_bot`;

const rapikan = (row) => ({ ...row, nominal: Number(row.nominal) });

// 1. Mengambil semua data transaksi (untuk halaman Riwayat)
exports.getAllTransactions = async (req, res) => {
  try {
    const [rows] = await db.query(`SELECT ${KOLOM} FROM transactions ORDER BY tanggal DESC, jam DESC`);
    return res.status(200).json({
      status: 'success',
      data: rows.map(rapikan),
    });
  } catch (error) {
    console.error('Error fetching transactions:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Gagal mengambil data transaksi dari database',
    });
  }
};

// 2. Menambah transaksi baru (POST /api/transactions)
exports.createTransaction = async (req, res) => {
  try {
    // req.body sudah divalidasi dan dirapikan oleh middleware (validation/skema.js).
    const t = { uang_dari: null, dipakai_untuk: null, ...req.body };

    const [result] = await db.query(
      `INSERT INTO transactions
        (tanggal, jam, pesan_asli, keterangan, kategori, jenis, nominal, uang_dari, dipakai_untuk, metode_bayar, status, bacaan_bot)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [t.tanggal, t.jam, t.pesan_asli, t.keterangan, t.kategori, t.jenis, t.nominal, t.uang_dari, t.dipakai_untuk, t.metode_bayar, t.status, t.bacaan_bot]
    );

    return res.status(201).json({
      status: 'success',
      message: 'Transaksi berhasil ditambahkan',
      data: { nomor: result.insertId, ...t },
    });
  } catch (error) {
    console.error('Error creating transaction:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Gagal menyimpan transaksi ke database',
    });
  }
};

// 3. Mengubah status atau data transaksi (PUT /api/transactions/:id)
exports.updateTransaction = async (req, res) => {
  try {
    const { id } = req.params;
    // Kolom yang tidak dikirim berisi null, sehingga COALESCE mempertahankan nilai lama.
    const { status = null, nominal = null, kategori = null, uang_dari = null, dipakai_untuk = null, keterangan = null } = req.body;

    const query = `
      UPDATE transactions 
      SET status = COALESCE(?, status),
          nominal = COALESCE(?, nominal),
          kategori = COALESCE(?, kategori),
          uang_dari = COALESCE(?, uang_dari),
          dipakai_untuk = COALESCE(?, dipakai_untuk),
          keterangan = COALESCE(?, keterangan)
      WHERE id = ?
    `;

    const [result] = await db.query(query, [
      status,
      nominal,
      kategori,
      uang_dari,
      dipakai_untuk,
      keterangan,
      id,
    ]);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Transaksi tidak ditemukan',
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Transaksi berhasil diperbarui',
    });
  } catch (error) {
    console.error('Error updating transaction:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Gagal memperbarui transaksi',
    });
  }
};

// 4. Menghapus transaksi (DELETE /api/transactions/:id)
exports.deleteTransaction = async (req, res) => {
  try {
    const { id } = req.params;
    const [result] = await db.query('DELETE FROM transactions WHERE id = ?', [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Transaksi tidak ditemukan',
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Transaksi berhasil dihapus',
    });
  } catch (error) {
    console.error('Error deleting transaction:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Gagal menghapus transaksi',
    });
  }
};