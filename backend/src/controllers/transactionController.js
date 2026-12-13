const db = require('../config/db');
const { rapikanBaris } = require('../utils/batch');
const { waktuSekarangWITA } = require('../utils/helpers');


// Kolom yang dikirim ke frontend. Tanggal diformat di SQL (bukan lewat objek Date) supaya
// tidak bergeser oleh zona waktu server, dan nomor memakai id.
const KOLOM = `id AS nomor, to_char(tanggal, 'YYYY-MM-DD') AS tanggal, jam, pesan_asli, keterangan,
  kategori, jenis, nominal, uang_dari, dipakai_untuk, metode_bayar, status, bacaan_bot`;

const rapikan = (row) => ({ ...row, nominal: Number(row.nominal) });

// 1. Mengambil semua data transaksi (untuk halaman Riwayat)
exports.getAllTransactions = async (req, res) => {
  try {
    const { rows } = await db.query(`SELECT ${KOLOM} FROM transactions ORDER BY tanggal DESC, jam DESC`);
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

    const result = await db.query(
      `INSERT INTO transactions
        (tanggal, jam, pesan_asli, keterangan, kategori, jenis, nominal, uang_dari, dipakai_untuk, metode_bayar, status, bacaan_bot)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING id`,
      [t.tanggal, t.jam, t.pesan_asli, t.keterangan, t.kategori, t.jenis, t.nominal, t.uang_dari, t.dipakai_untuk, t.metode_bayar, t.status, t.bacaan_bot]
    );

    return res.status(201).json({
      status: 'success',
      message: 'Transaksi berhasil ditambahkan',
      data: { nomor: result.rows[0].id, ...t },
    });
  } catch (error) {
    console.error('Error creating transaction:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Gagal menyimpan transaksi ke database',
    });
  }
};

// 2b. Menyimpan beberapa transaksi sekaligus dari bot WhatsApp (POST /api/v1/transactions/batch).
// Semua baris disimpan dalam satu perintah SQL, jadi berhasil semua atau gagal semua.
exports.createBatch = async (req, res) => {
  try {
    const waktu = waktuSekarangWITA();
    const baris = req.body.transaksi.map((t) => rapikanBaris(t, waktu)).filter(Boolean);
    if (baris.length === 0) {
      return res.status(422).json({ status: 'error', message: 'Tidak ada transaksi valid untuk disimpan.' });
    }

    const KOLOM_ISI = ['tanggal', 'jam', 'pesan_asli', 'keterangan', 'kategori', 'jenis', 'nominal', 'uang_dari', 'dipakai_untuk', 'metode_bayar', 'status', 'bacaan_bot'];
    const nilai = [];
    const tanda = baris.map((b, i) => {
      nilai.push(...KOLOM_ISI.map((k) => b[k]));
      return `(${KOLOM_ISI.map((_, j) => `$${i * KOLOM_ISI.length + j + 1}`).join(', ')})`;
    });

    const { rows } = await db.query(
      `INSERT INTO transactions (${KOLOM_ISI.join(', ')}) VALUES ${tanda.join(', ')} RETURNING id`,
      nilai
    );

    return res.status(201).json({
      status: 'success',
      message: `${rows.length} transaksi berhasil disimpan`,
      data: baris.map((b, i) => ({ nomor: rows[i].id, ...b })),
    });
  } catch (error) {
    console.error('Error creating batch transactions:', error);
    return res.status(500).json({ status: 'error', message: 'Gagal menyimpan transaksi ke database' });
  }
};

// 3. Mengubah status atau data transaksi (PUT /api/transactions/:id)
exports.updateTransaction = async (req, res) => {
  try {
    const { id } = req.params;
    // Kolom yang tidak dikirim berisi null, sehingga COALESCE mempertahankan nilai lama.
    const { status = null, nominal = null, kategori = null, uang_dari = null, dipakai_untuk = null, keterangan = null, jenis = null } = req.body;

    // Pemasukan tidak punya sumber uang maupun peruntukan, jadi keduanya dikosongkan bila jenis akhirnya "masuk".
    const query = `
      UPDATE transactions
      SET status = COALESCE($1::status_transaksi, status),
          nominal = COALESCE($2::numeric, nominal),
          kategori = COALESCE($3::varchar, kategori),
          jenis = COALESCE($7::jenis_transaksi, jenis),
          uang_dari = CASE WHEN COALESCE($7::jenis_transaksi, jenis) = 'masuk' THEN NULL
                           ELSE COALESCE($4::varchar, uang_dari) END,
          dipakai_untuk = CASE WHEN COALESCE($7::jenis_transaksi, jenis) = 'masuk' THEN NULL
                               ELSE COALESCE($5::varchar, dipakai_untuk) END,
          keterangan = COALESCE($6::text, keterangan)
      WHERE id = $8::int
    `;

    const result = await db.query(query, [
      status,
      nominal,
      kategori,
      uang_dari,
      dipakai_untuk,
      keterangan,
      jenis,
      id,
    ]);

    if (result.rowCount === 0) {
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
    const result = await db.query('DELETE FROM transactions WHERE id = $1::int', [id]);

    if (result.rowCount === 0) {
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