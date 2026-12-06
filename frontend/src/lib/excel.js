// Unduh riwayat transaksi sebagai file Excel (.xlsx) yang sudah rapi.
// Pustaka exceljs besar, jadi baru dimuat saat tombol ditekan.
import { KOLOM, teksBaris, unduhBerkas } from './csv.js'

const LEBAR = {
  nomor: 8,
  tanggal: 13,
  jam: 8,
  keterangan: 34,
  pesan_asli: 42,
  kategori: 18,
  jenis: 10,
  uang_dari: 14,
  dipakai_untuk: 15,
  metode_bayar: 11,
  status: 13,
  nominal: 16,
}

const HURUF_TENGAH = new Set(['nomor', 'tanggal', 'jam', 'jenis', 'metode_bayar', 'status'])

/** Membuat isi file .xlsx (ArrayBuffer). Dipisah dari unduhan supaya bisa diuji tanpa browser. */
export async function buatExcel(baris) {
  const { default: ExcelJS } = await import('exceljs')
  const buku = new ExcelJS.Workbook()
  buku.creator = 'Jo-E Craft'
  const lembar = buku.addWorksheet('Riwayat transaksi', { views: [{ state: 'frozen', ySplit: 1 }] })

  lembar.columns = KOLOM.map(([kunci, nama]) => ({ header: nama, key: kunci, width: LEBAR[kunci] ?? 14 }))

  for (const t of baris) {
    const [th, bl, tg] = String(t.tanggal).slice(0, 10).split('-').map(Number)
    lembar.addRow(
      Object.fromEntries(
        KOLOM.map(([kunci]) => {
          if (kunci === 'tanggal') return [kunci, new Date(Date.UTC(th, bl - 1, tg))]
          if (kunci === 'nominal') return [kunci, Number(t.nominal)]
          if (kunci === 'nomor') return [kunci, Number(t.nomor)]
          return [kunci, teksBaris(t[kunci])]
        })
      )
    )
  }

  KOLOM.forEach(([kunci], i) => {
    const kolom = lembar.getColumn(i + 1)
    kolom.alignment = {
      vertical: 'top',
      horizontal: HURUF_TENGAH.has(kunci) ? 'center' : kunci === 'nominal' ? 'right' : 'left',
      wrapText: kunci === 'pesan_asli' || kunci === 'keterangan',
    }
    if (kunci === 'tanggal') kolom.numFmt = 'dd/mm/yyyy'
    if (kunci === 'nominal') kolom.numFmt = '"Rp" #,##0'
  })

  const judul = lembar.getRow(1)
  judul.height = 24
  judul.eachCell((sel) => {
    sel.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    sel.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFC1272D' } }
    sel.alignment = { vertical: 'middle', horizontal: 'center' }
  })
  lembar.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: KOLOM.length } }

  return buku.xlsx.writeBuffer()
}

export async function unduhExcel(baris, namaFile = 'riwayat-transaksi-jo-e-craft.xlsx') {
  const isi = await buatExcel(baris)
  const blob = new Blob([isi], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  unduhBerkas(blob, namaFile)
}
