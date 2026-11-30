// Validasi dan normalisasi transaksi baru (POST /api/transactions).
// Aturan skema: pemasukan tidak punya uang_dari/dipakai_untuk (selalu kosong);
// pengeluaran wajib mengisinya.

const JENIS = ['masuk', 'keluar'];
const UANG_DARI = ['kas_usaha', 'uang_pribadi'];
const DIPAKAI_UNTUK = ['usaha', 'pribadi'];
const STATUS = ['tercatat', 'perlu_dicek', 'dibatalkan'];

const adaIsi = (v) => v !== undefined && v !== null && String(v).trim() !== '';

/** @returns {{ error: string } | { nilai: object }} */
function validasiTransaksi(body = {}) {
  const { tanggal, jam, jenis, kategori } = body;
  const nominal = Number(body.nominal);

  if (!adaIsi(tanggal) || !/^\d{4}-\d{2}-\d{2}$/.test(String(tanggal))) {
    return { error: 'Tanggal wajib diisi dengan format YYYY-MM-DD.' };
  }
  if (!adaIsi(jam)) return { error: 'Jam wajib diisi.' };
  if (!JENIS.includes(jenis)) return { error: "Jenis harus 'masuk' atau 'keluar'." };
  if (!adaIsi(kategori)) return { error: 'Kategori wajib diisi.' };
  if (!Number.isFinite(nominal) || nominal <= 0) return { error: 'Nominal harus berupa angka lebih dari 0.' };

  const status = adaIsi(body.status) ? body.status : 'tercatat';
  if (!STATUS.includes(status)) return { error: 'Status tidak dikenal.' };

  let uangDari = null;
  let dipakaiUntuk = null;
  if (jenis === 'keluar') {
    if (!UANG_DARI.includes(body.uang_dari)) return { error: "Pengeluaran wajib mengisi uang_dari ('kas_usaha' atau 'uang_pribadi')." };
    if (!DIPAKAI_UNTUK.includes(body.dipakai_untuk)) return { error: "Pengeluaran wajib mengisi dipakai_untuk ('usaha' atau 'pribadi')." };
    uangDari = body.uang_dari;
    dipakaiUntuk = body.dipakai_untuk;
  }

  return {
    nilai: {
      tanggal: String(tanggal),
      jam: String(jam),
      pesan_asli: adaIsi(body.pesan_asli) ? String(body.pesan_asli) : null,
      keterangan: adaIsi(body.keterangan) ? String(body.keterangan) : '',
      kategori: String(kategori),
      jenis,
      nominal,
      uang_dari: uangDari,
      dipakai_untuk: dipakaiUntuk,
      metode_bayar: adaIsi(body.metode_bayar) ? String(body.metode_bayar) : null,
      status,
      bacaan_bot: adaIsi(body.bacaan_bot) ? String(body.bacaan_bot) : null,
    },
  };
}

module.exports = { validasiTransaksi };
