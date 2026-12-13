// Merapikan hasil baca pesan WhatsApp dari ai-service sebelum disimpan.
// Sifatnya longgar: nilai yang tidak dikenal tidak membuat seluruh kiriman ditolak, tetapi baris itu
// ditandai "perlu_dicek" supaya pemilik memeriksanya di dashboard, bukan ditebak diam-diam.

const JENIS = ['masuk', 'keluar'];
const KATEGORI = ['Bahan baku', 'Upah pengrajin', 'Ongkir', 'Kemasan', 'Penjualan', 'Keperluan pribadi', 'Lainnya'];
const UANG_DARI = ['kas_usaha', 'uang_pribadi'];
const DIPAKAI_UNTUK = ['usaha', 'pribadi'];
const METODE = ['Transfer', 'Tunai'];
const STATUS = ['tercatat', 'perlu_dicek', 'dibatalkan'];
const NOMINAL_MAKS = 9999999999;
const BATAS_BARIS = 20;

const teks = (v, maks) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, maks) : null);

/**
 * @param {object} mentah  satu elemen "transaksi" dari ai-service /ai/parse-chat
 * @param {{tanggal: string, jam: string}} waktu  waktu saat pesan diterima (WITA)
 * @returns {object|null}  baris siap simpan, atau null bila tidak ada pesan asli
 */
function rapikanBaris(mentah, waktu) {
  if (!mentah || typeof mentah !== 'object') return null;
  const pesanAsli = teks(mentah.pesan_asli, 1000);
  if (!pesanAsli) return null;

  let ragu = false;
  let status = STATUS.includes(mentah.status) ? mentah.status : 'perlu_dicek';

  const jenis = JENIS.includes(mentah.jenis) ? mentah.jenis : (ragu = true, 'keluar');
  const kategori = KATEGORI.includes(mentah.kategori) ? mentah.kategori : 'Lainnya';

  let nominal = Number(mentah.nominal);
  if (!Number.isFinite(nominal) || nominal <= 0 || nominal > NOMINAL_MAKS) {
    nominal = 0;
    ragu = true;
  }
  nominal = Math.round(nominal * 100) / 100;

  let uangDari = null;
  let dipakaiUntuk = null;
  if (jenis === 'keluar') {
    uangDari = UANG_DARI.includes(mentah.uang_dari) ? mentah.uang_dari : (ragu = true, 'kas_usaha');
    dipakaiUntuk = DIPAKAI_UNTUK.includes(mentah.dipakai_untuk) ? mentah.dipakai_untuk : (ragu = true, 'usaha');
  }

  if (ragu && status === 'tercatat') status = 'perlu_dicek';

  return {
    tanggal: waktu.tanggal,
    jam: waktu.jam,
    pesan_asli: pesanAsli,
    // Keterangan kosong diisi pesan asli supaya kolom Keterangan di dashboard tidak kosong.
    keterangan: teks(mentah.keterangan, 255) ?? pesanAsli.slice(0, 255),
    kategori,
    jenis,
    nominal,
    uang_dari: uangDari,
    dipakai_untuk: dipakaiUntuk,
    metode_bayar: METODE.includes(mentah.metode_bayar) ? mentah.metode_bayar : null,
    status,
    bacaan_bot: teks(mentah.bacaan_bot, 1000),
  };
}

module.exports = { rapikanBaris, BATAS_BARIS };
