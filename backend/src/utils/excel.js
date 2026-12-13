// Membuat file Excel (.xlsx) laporan: lembar "Transaksi" dan lembar "Ringkasan".
// Tampilan mengikuti unduhan Excel di dashboard (frontend/src/lib/excel.js).
const ExcelJS = require('exceljs');

const KOLOM = [
  ['nomor', 'Nomor', 8],
  ['tanggal', 'Tanggal', 13],
  ['jam', 'Jam', 8],
  ['keterangan', 'Keterangan', 34],
  ['pesan_asli', 'Pesan asli', 42],
  ['kategori', 'Kategori', 18],
  ['jenis', 'Jenis', 10],
  ['uang_dari', 'Uang dari', 14],
  ['dipakai_untuk', 'Dipakai untuk', 15],
  ['metode_bayar', 'Bayar', 11],
  ['status', 'Status', 13],
  ['nominal', 'Nominal', 16],
];

const LABEL = {
  masuk: 'Masuk',
  keluar: 'Keluar',
  kas_usaha: 'Kas usaha',
  uang_pribadi: 'Uang pribadi',
  usaha: 'Usaha',
  pribadi: 'Pribadi',
  tercatat: 'Tercatat',
  perlu_dicek: 'Perlu dicek',
  dibatalkan: 'Dibatalkan',
};

const TENGAH = new Set(['nomor', 'tanggal', 'jam', 'jenis', 'metode_bayar', 'status']);
const MERAH = 'FFC1272D';
const RUPIAH = '"Rp" #,##0';

function gayaJudul(baris) {
  baris.height = 24;
  baris.eachCell((sel) => {
    sel.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sel.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: MERAH } };
    sel.alignment = { vertical: 'middle', horizontal: 'center' };
  });
}

/**
 * @param {object[]} transaksi  baris dari tabel transactions (tanggal berupa "YYYY-MM-DD", nominal angka)
 * @param {object} ringkasan    hasil hitungRingkasan()
 * @returns {Promise<Buffer>}
 */
async function buatLaporanExcel(transaksi, ringkasan) {
  const buku = new ExcelJS.Workbook();
  buku.creator = 'Jo-E Craft';

  const lt = buku.addWorksheet('Transaksi', { views: [{ state: 'frozen', ySplit: 1 }] });
  lt.columns = KOLOM.map(([key, header, width]) => ({ header, key, width }));
  for (const t of transaksi) {
    const [th, bl, tg] = String(t.tanggal).slice(0, 10).split('-').map(Number);
    lt.addRow(
      Object.fromEntries(
        KOLOM.map(([k]) => {
          if (k === 'tanggal') return [k, new Date(Date.UTC(th, bl - 1, tg))];
          if (k === 'nominal' || k === 'nomor') return [k, Number(t[k])];
          const v = t[k];
          return [k, v == null || v === '' ? '' : LABEL[v] ?? String(v)];
        })
      )
    );
  }
  KOLOM.forEach(([k], i) => {
    const kol = lt.getColumn(i + 1);
    kol.alignment = {
      vertical: 'top',
      horizontal: TENGAH.has(k) ? 'center' : k === 'nominal' ? 'right' : 'left',
      wrapText: k === 'pesan_asli' || k === 'keterangan',
    };
    if (k === 'tanggal') kol.numFmt = 'dd/mm/yyyy';
    if (k === 'nominal') kol.numFmt = RUPIAH;
  });
  gayaJudul(lt.getRow(1));
  lt.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: KOLOM.length } };

  const lr = buku.addWorksheet('Ringkasan');
  lr.columns = [{ width: 30 }, { width: 20 }, { width: 14 }];
  lr.addRow(['Ringkasan', ringkasan.periodeLabel]);
  gayaJudul(lr.getRow(1));
  const angka = [
    ['Saldo kas bisnis', ringkasan.saldoKas],
    ['Pemasukan', ringkasan.pemasukan],
    ['Jumlah penjualan', ringkasan.jumlahPenjualan],
    ['Pengeluaran bisnis', ringkasan.pengeluaranBisnis],
    ['Dana tercampur', ringkasan.danaTercampur],
  ];
  angka.forEach(([nama, nilai], i) => {
    const baris = lr.addRow([nama, nilai]);
    baris.getCell(2).alignment = { horizontal: 'right' };
    if (i !== 2) baris.getCell(2).numFmt = RUPIAH;
  });
  lr.addRow([]);
  const judulKat = lr.addRow(['Pengeluaran bisnis per kategori', 'Nilai', 'Persen']);
  gayaJudul(judulKat);
  for (const k of ringkasan.kategori) {
    const baris = lr.addRow([k.nama, k.nilai, k.persen / 100]);
    baris.getCell(2).numFmt = RUPIAH;
    baris.getCell(3).numFmt = '0%';
  }

  return Buffer.from(await buku.xlsx.writeBuffer());
}

module.exports = { buatLaporanExcel };
