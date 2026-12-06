// Unduh daftar transaksi sebagai CSV atau Excel. Isi kedua file sama: semua baris yang cocok dengan filter.

export const KOLOM = [
  ['nomor', 'Nomor'],
  ['tanggal', 'Tanggal'],
  ['jam', 'Jam'],
  ['keterangan', 'Keterangan'],
  ['pesan_asli', 'Pesan asli'],
  ['kategori', 'Kategori'],
  ['jenis', 'Jenis'],
  ['uang_dari', 'Uang dari'],
  ['dipakai_untuk', 'Dipakai untuk'],
  ['metode_bayar', 'Bayar'],
  ['status', 'Status'],
  ['nominal', 'Nominal'],
]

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
}

/** Nilai yang tampil di file: kode seperti "kas_usaha" menjadi "Kas usaha", kosong tetap kosong. */
export const teksBaris = (nilai) => (nilai == null ? '' : (LABEL[nilai] ?? String(nilai)))

// Pemisah titik koma: Excel berbahasa Indonesia memakai titik koma, bukan koma, untuk memecah kolom.
const PEMISAH = ';'
const kutip = (nilai) => `"${String(nilai).replaceAll('"', '""')}"`

export function buatCsv(baris) {
  const judul = KOLOM.map(([, nama]) => kutip(nama)).join(PEMISAH)
  const isi = baris.map((t) =>
    KOLOM.map(([kunci]) => (kunci === 'nominal' ? String(t.nominal ?? '') : kutip(teksBaris(t[kunci])))).join(PEMISAH)
  )
  return [judul, ...isi].join('\r\n')
}

export function unduhBerkas(blob, namaFile) {
  const alamat = URL.createObjectURL(blob)
  const tautan = document.createElement('a')
  tautan.href = alamat
  tautan.download = namaFile
  document.body.appendChild(tautan)
  tautan.click()
  tautan.remove()
  URL.revokeObjectURL(alamat)
}

export function unduhCsv(baris, namaFile = 'riwayat-transaksi-jo-e-craft.csv') {
  // BOM di depan supaya Excel membaca huruf dengan benar.
  unduhBerkas(new Blob(['﻿', buatCsv(baris)], { type: 'text/csv;charset=utf-8' }), namaFile)
}
