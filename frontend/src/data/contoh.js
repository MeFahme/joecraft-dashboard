// DATA CONTOH untuk pengembangan frontend. Dibuat dari file mockup tim
// (Mockup_Dataset_JoECraft_Hybrid_MVP.xlsx): sheet Transaksi, Riwayat_Bahan_Baku, Konfigurasi.
// Dibuat ulang dengan skrip, jangan diedit tangan. Nanti diganti data asli dari backend.
// Bentuk datanya mengikuti draf skema sheet Transaksi:
//   jenis        : 'masuk' | 'keluar'
//   uang_dari    : 'kas_usaha' | 'uang_pribadi' | null  (kosong untuk pemasukan)
//   dipakai_untuk: 'usaha' | 'pribadi' | null           (kosong untuk pemasukan)
//   status       : 'tercatat' | 'perlu_dicek' | 'dibatalkan'

export const konfigurasi = {
  // Saldo awal dari sheet Konfigurasi. Sejak kapan berlaku masih perlu dipastikan dengan tim.
  saldo_awal: 2780000,
  // Tanggal "hari ini" untuk data contoh. Dengan backend asli: tanggal sekarang di WITA.
  tanggal_acuan: '2026-11-09',
  diperbarui_pada: { tanggal: '2026-11-09', jam: '11:20' },
}

export const transaksi = [
  { "nomor": 1, "tanggal": "2026-06-02", "jam": "11:20", "pesan_asli": "bayar upah penyulam Kubar 430rb", "keterangan": "Upah penyulam Kubar", "kategori": "Upah pengrajin", "jenis": "keluar", "nominal": 430000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 2, "tanggal": "2026-06-03", "jam": "16:20", "pesan_asli": "beli interfacing dan benang emas 590rb", "keterangan": "Beli interfacing dan benang emas", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 590000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 3, "tanggal": "2026-06-04", "jam": "16:05", "pesan_asli": "jual pouch ulap doyo 2 tunai 1jt3", "keterangan": "Jual pouch ulap doyo 2, tunai", "kategori": "Penjualan", "jenis": "masuk", "nominal": 1300000, "uang_dari": null, "dipakai_untuk": null, "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 4, "tanggal": "2026-06-06", "jam": "13:25", "pesan_asli": "bayar upah potong dan jahit 460rb", "keterangan": "Upah tim potong dan jahit", "kategori": "Upah pengrajin", "jenis": "keluar", "nominal": 460000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 5, "tanggal": "2026-06-06", "jam": "15:30", "pesan_asli": "beli box kemasan kraft 220rb", "keterangan": "Beli box kemasan kraft", "kategori": "Kemasan", "jenis": "keluar", "nominal": 220000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 6, "tanggal": "2026-06-06", "jam": "16:55", "pesan_asli": "ongkir kirim pesanan Bali 250rb", "keterangan": "Ongkir kirim pesanan Bali", "kategori": "Ongkir", "jenis": "keluar", "nominal": 250000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 7, "tanggal": "2026-06-07", "jam": "13:05", "pesan_asli": "beli kain kanvas dan lining 450rb", "keterangan": "Beli kain kanvas dan lining", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 450000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 8, "tanggal": "2026-06-08", "jam": "10:55", "pesan_asli": "jual kain batik pewarna alam 2 transfer 1jt6", "keterangan": "Jual kain batik pewarna alam 2, transfer", "kategori": "Penjualan", "jenis": "masuk", "nominal": 1600000, "uang_dari": null, "dipakai_untuk": null, "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 9, "tanggal": "2026-06-09", "jam": "08:10", "pesan_asli": "beli benang sulam 390rb", "keterangan": "Beli benang sulam", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 390000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 10, "tanggal": "2026-06-09", "jam": "09:15", "pesan_asli": "ambil kas usaha buat belanja dapur 250rb", "keterangan": "Belanja kebutuhan dapur pribadi", "kategori": "Keperluan pribadi", "jenis": "keluar", "nominal": 250000, "uang_dari": "kas_usaha", "dipakai_untuk": "pribadi", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 11, "tanggal": "2026-06-09", "jam": "15:50", "pesan_asli": "bayar upah penenun Samarinda 420rb", "keterangan": "Upah penenun Samarinda", "kategori": "Upah pengrajin", "jenis": "keluar", "nominal": 420000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 12, "tanggal": "2026-06-11", "jam": "11:50", "pesan_asli": "bayar tadi 75", "keterangan": "Bayar tadi 75", "kategori": "Lainnya", "jenis": "keluar", "nominal": 75, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "perlu_dicek", "bacaan_bot": "Bot belum bisa membaca tujuan dan nominalnya, jadi menanyakan ke owner: untuk apa dan berapa rupiah?" },
  { "nomor": 13, "tanggal": "2026-06-13", "jam": "09:25", "pesan_asli": "beli manik kayu dan resleting 570rb", "keterangan": "Beli manik kayu dan resleting", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 570000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 14, "tanggal": "2026-06-14", "jam": "11:35", "pesan_asli": "pake uang pribadi beli kain ulap doyo 570rb", "keterangan": "Beli kain ulap doyo", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 570000, "uang_dari": "uang_pribadi", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 15, "tanggal": "2026-06-14", "jam": "13:20", "pesan_asli": "beli pewarna alam 410rb", "keterangan": "Beli pewarna alam", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 410000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 16, "tanggal": "2026-06-15", "jam": "16:05", "pesan_asli": "beli benang jahit dan lem kain 610rb", "keterangan": "Beli benang jahit dan lem kain", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 610000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 17, "tanggal": "2026-06-18", "jam": "11:50", "pesan_asli": "pake uang pribadi bayar listrik workshop 130rb", "keterangan": "Listrik workshop", "kategori": "Lainnya", "jenis": "keluar", "nominal": 130000, "uang_dari": "uang_pribadi", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 18, "tanggal": "2026-06-20", "jam": "12:00", "pesan_asli": "beli tali webbing dan kancing magnet 560rb", "keterangan": "Beli tali webbing dan kancing magnet", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 560000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 19, "tanggal": "2026-06-21", "jam": "09:00", "pesan_asli": "jual tas sulam tumpar 1 transfer 2jt3", "keterangan": "Jual tas sulam tumpar 1, transfer", "kategori": "Penjualan", "jenis": "masuk", "nominal": 2300000, "uang_dari": null, "dipakai_untuk": null, "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 20, "tanggal": "2026-06-22", "jam": "09:45", "pesan_asli": "ongkir kirim pesanan Jakarta 250rb", "keterangan": "Ongkir kirim pesanan Jakarta", "kategori": "Ongkir", "jenis": "keluar", "nominal": 250000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 21, "tanggal": "2026-06-24", "jam": "12:15", "pesan_asli": "jual tas doyo 1 transfer 1jt8", "keterangan": "Jual tas doyo 1, transfer", "kategori": "Penjualan", "jenis": "masuk", "nominal": 1800000, "uang_dari": null, "dipakai_untuk": null, "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 22, "tanggal": "2026-06-27", "jam": "08:15", "pesan_asli": "beli paket internet admin 100rb", "keterangan": "Paket internet operasional", "kategori": "Lainnya", "jenis": "keluar", "nominal": 100000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 23, "tanggal": "2026-06-28", "jam": "11:05", "pesan_asli": "bayar upah penyulam Kukar 490rb", "keterangan": "Upah penyulam Kukar", "kategori": "Upah pengrajin", "jenis": "keluar", "nominal": 490000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 24, "tanggal": "2026-06-30", "jam": "17:55", "pesan_asli": "beli benang salah ketik 500rb", "keterangan": "Beli benang (batal)", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 500000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "dibatalkan" },
  { "nomor": 25, "tanggal": "2026-07-04", "jam": "12:30", "pesan_asli": "beli tali webbing dan kancing magnet 670rb", "keterangan": "Beli tali webbing dan kancing magnet", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 670000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 26, "tanggal": "2026-07-05", "jam": "11:55", "pesan_asli": "jual tas sulam tumpar eksklusif 2 transfer 4jt6", "keterangan": "Jual tas sulam tumpar eksklusif 2, transfer", "kategori": "Penjualan", "jenis": "masuk", "nominal": 4600000, "uang_dari": null, "dipakai_untuk": null, "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 27, "tanggal": "2026-07-09", "jam": "16:10", "pesan_asli": "beli interfacing dan benang emas 440rb", "keterangan": "Beli interfacing dan benang emas", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 440000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 28, "tanggal": "2026-07-10", "jam": "11:00", "pesan_asli": "ongkir kirim pesanan Jakarta 280rb", "keterangan": "Ongkir kirim pesanan Jakarta", "kategori": "Ongkir", "jenis": "keluar", "nominal": 280000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 29, "tanggal": "2026-07-10", "jam": "14:50", "pesan_asli": "beli benang salah ketik 500rb", "keterangan": "Beli benang (batal)", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 500000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "dibatalkan" },
  { "nomor": 30, "tanggal": "2026-07-13", "jam": "14:45", "pesan_asli": "beli benang sulam 720rb", "keterangan": "Beli benang sulam", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 720000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 31, "tanggal": "2026-07-15", "jam": "08:55", "pesan_asli": "beli benang jahit dan lem kain 440rb", "keterangan": "Beli benang jahit dan lem kain", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 440000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 32, "tanggal": "2026-07-15", "jam": "10:20", "pesan_asli": "jual kain ulap doyo premium (pesanan instansi) 4 transfer 6jt8", "keterangan": "Jual kain ulap doyo premium (pesanan instansi) 4, transfer", "kategori": "Penjualan", "jenis": "masuk", "nominal": 6800000, "uang_dari": null, "dipakai_untuk": null, "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 33, "tanggal": "2026-07-16", "jam": "08:05", "pesan_asli": "bayar upah potong dan jahit 470rb", "keterangan": "Upah tim potong dan jahit", "kategori": "Upah pengrajin", "jenis": "keluar", "nominal": 470000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 34, "tanggal": "2026-07-16", "jam": "14:50", "pesan_asli": "jual paket souvenir tas sulam tumpar (pameran) 5 transfer 11jt", "keterangan": "Jual paket souvenir tas sulam tumpar (pameran) 5, transfer", "kategori": "Penjualan", "jenis": "masuk", "nominal": 11000000, "uang_dari": null, "dipakai_untuk": null, "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 35, "tanggal": "2026-07-16", "jam": "16:10", "pesan_asli": "pake uang pribadi bayar listrik workshop 130rb", "keterangan": "Listrik workshop", "kategori": "Lainnya", "jenis": "keluar", "nominal": 130000, "uang_dari": "uang_pribadi", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 36, "tanggal": "2026-07-17", "jam": "12:40", "pesan_asli": "beli pewarna alam 430rb", "keterangan": "Beli pewarna alam", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 430000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 37, "tanggal": "2026-07-17", "jam": "17:30", "pesan_asli": "beli paket internet admin 90rb", "keterangan": "Paket internet operasional", "kategori": "Lainnya", "jenis": "keluar", "nominal": 90000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 38, "tanggal": "2026-07-18", "jam": "16:20", "pesan_asli": "jual selendang batik pewarna alam 3 transfer 3jt6", "keterangan": "Jual selendang batik pewarna alam 3, transfer", "kategori": "Penjualan", "jenis": "masuk", "nominal": 3600000, "uang_dari": null, "dipakai_untuk": null, "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 39, "tanggal": "2026-07-20", "jam": "11:10", "pesan_asli": "bayar upah penyulam Kubar 530rb", "keterangan": "Upah penyulam Kubar", "kategori": "Upah pengrajin", "jenis": "keluar", "nominal": 530000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 40, "tanggal": "2026-07-21", "jam": "13:35", "pesan_asli": "bayar tadi 75", "keterangan": "Bayar tadi 75", "kategori": "Lainnya", "jenis": "keluar", "nominal": 75, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "perlu_dicek", "bacaan_bot": "Bot belum bisa membaca tujuan dan nominalnya, jadi menanyakan ke owner: untuk apa dan berapa rupiah?" },
  { "nomor": 41, "tanggal": "2026-07-22", "jam": "09:50", "pesan_asli": "beli kain kanvas dan lining 550rb", "keterangan": "Beli kain kanvas dan lining", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 550000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 42, "tanggal": "2026-07-22", "jam": "14:45", "pesan_asli": "pake uang pribadi beli kain ulap doyo 510rb", "keterangan": "Beli kain ulap doyo", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 510000, "uang_dari": "uang_pribadi", "dipakai_untuk": "usaha", "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 43, "tanggal": "2026-07-23", "jam": "11:55", "pesan_asli": "pake kas usaha buat bensin motor pribadi 300rb", "keterangan": "Bensin pribadi", "kategori": "Keperluan pribadi", "jenis": "keluar", "nominal": 300000, "uang_dari": "kas_usaha", "dipakai_untuk": "pribadi", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 44, "tanggal": "2026-07-24", "jam": "15:05", "pesan_asli": "beli box kemasan kraft 230rb", "keterangan": "Beli box kemasan kraft", "kategori": "Kemasan", "jenis": "keluar", "nominal": 230000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 45, "tanggal": "2026-07-24", "jam": "17:30", "pesan_asli": "jual dompet & pouch ulap doyo (bazar) 5 tunai 2jt8", "keterangan": "Jual dompet & pouch ulap doyo (bazar) 5, tunai", "kategori": "Penjualan", "jenis": "masuk", "nominal": 2800000, "uang_dari": null, "dipakai_untuk": null, "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 46, "tanggal": "2026-07-25", "jam": "10:40", "pesan_asli": "bayar upah penyulam Kukar 520rb", "keterangan": "Upah penyulam Kukar", "kategori": "Upah pengrajin", "jenis": "keluar", "nominal": 520000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 47, "tanggal": "2026-07-25", "jam": "12:50", "pesan_asli": "beli manik kayu dan resleting 640rb", "keterangan": "Beli manik kayu dan resleting", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 640000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 48, "tanggal": "2026-07-29", "jam": "17:05", "pesan_asli": "ongkir kirim pesanan Bali 270rb", "keterangan": "Ongkir kirim pesanan Bali", "kategori": "Ongkir", "jenis": "keluar", "nominal": 270000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 49, "tanggal": "2026-07-29", "jam": "17:30", "pesan_asli": "jual tas doyo medium 1 transfer 1jt5", "keterangan": "Jual tas doyo medium 1, transfer", "kategori": "Penjualan", "jenis": "masuk", "nominal": 1500000, "uang_dari": null, "dipakai_untuk": null, "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 50, "tanggal": "2026-07-30", "jam": "08:45", "pesan_asli": "bayar upah penenun Samarinda 380rb", "keterangan": "Upah penenun Samarinda", "kategori": "Upah pengrajin", "jenis": "keluar", "nominal": 380000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 51, "tanggal": "2026-08-03", "jam": "13:00", "pesan_asli": "jual pouch ulap doyo 1 tunai 550rb", "keterangan": "Jual pouch ulap doyo 1, tunai", "kategori": "Penjualan", "jenis": "masuk", "nominal": 550000, "uang_dari": null, "dipakai_untuk": null, "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 52, "tanggal": "2026-08-03", "jam": "16:15", "pesan_asli": "pake uang pribadi beli kain ulap doyo 620rb", "keterangan": "Beli kain ulap doyo", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 620000, "uang_dari": "uang_pribadi", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 53, "tanggal": "2026-08-04", "jam": "08:50", "pesan_asli": "bayar upah potong dan jahit 410rb", "keterangan": "Upah tim potong dan jahit", "kategori": "Upah pengrajin", "jenis": "keluar", "nominal": 410000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 54, "tanggal": "2026-08-04", "jam": "09:50", "pesan_asli": "beli manik kayu dan resleting 630rb", "keterangan": "Beli manik kayu dan resleting", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 630000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 55, "tanggal": "2026-08-04", "jam": "11:15", "pesan_asli": "jual dompet sulam tumpar 1 transfer 550rb", "keterangan": "Jual dompet sulam tumpar 1, transfer", "kategori": "Penjualan", "jenis": "masuk", "nominal": 550000, "uang_dari": null, "dipakai_untuk": null, "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 56, "tanggal": "2026-08-05", "jam": "17:45", "pesan_asli": "beli pewarna alam 490rb", "keterangan": "Beli pewarna alam", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 490000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 57, "tanggal": "2026-08-06", "jam": "12:35", "pesan_asli": "bayar upah penyulam Kukar 590rb", "keterangan": "Upah penyulam Kukar", "kategori": "Upah pengrajin", "jenis": "keluar", "nominal": 590000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 58, "tanggal": "2026-08-07", "jam": "12:15", "pesan_asli": "ambil kas usaha buat belanja dapur 200rb", "keterangan": "Belanja kebutuhan dapur pribadi", "kategori": "Keperluan pribadi", "jenis": "keluar", "nominal": 200000, "uang_dari": "kas_usaha", "dipakai_untuk": "pribadi", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 59, "tanggal": "2026-08-08", "jam": "15:30", "pesan_asli": "beli kain kanvas dan lining 440rb", "keterangan": "Beli kain kanvas dan lining", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 440000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 60, "tanggal": "2026-08-12", "jam": "14:30", "pesan_asli": "beli tali webbing dan kancing magnet 490rb", "keterangan": "Beli tali webbing dan kancing magnet", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 490000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 61, "tanggal": "2026-08-16", "jam": "15:15", "pesan_asli": "ongkir kirim pesanan Bali 280rb", "keterangan": "Ongkir kirim pesanan Bali", "kategori": "Ongkir", "jenis": "keluar", "nominal": 280000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 62, "tanggal": "2026-08-18", "jam": "15:10", "pesan_asli": "bayar upah penyulam Kubar 570rb", "keterangan": "Upah penyulam Kubar", "kategori": "Upah pengrajin", "jenis": "keluar", "nominal": 570000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 63, "tanggal": "2026-08-21", "jam": "09:00", "pesan_asli": "beli interfacing dan benang emas 710rb", "keterangan": "Beli interfacing dan benang emas", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 710000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 64, "tanggal": "2026-08-22", "jam": "15:15", "pesan_asli": "beli benang sulam 490rb", "keterangan": "Beli benang sulam", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 490000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 65, "tanggal": "2026-08-23", "jam": "16:50", "pesan_asli": "beli paket internet admin 140rb", "keterangan": "Paket internet operasional", "kategori": "Lainnya", "jenis": "keluar", "nominal": 140000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 66, "tanggal": "2026-08-24", "jam": "16:00", "pesan_asli": "bayar tadi 75", "keterangan": "Bayar tadi 75", "kategori": "Lainnya", "jenis": "keluar", "nominal": 75, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "perlu_dicek", "bacaan_bot": "Bot belum bisa membaca tujuan dan nominalnya, jadi menanyakan ke owner: untuk apa dan berapa rupiah?" },
  { "nomor": 67, "tanggal": "2026-08-28", "jam": "08:50", "pesan_asli": "beli benang jahit dan lem kain 730rb", "keterangan": "Beli benang jahit dan lem kain", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 730000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 68, "tanggal": "2026-08-28", "jam": "09:35", "pesan_asli": "bayar upah penenun Samarinda 380rb", "keterangan": "Upah penenun Samarinda", "kategori": "Upah pengrajin", "jenis": "keluar", "nominal": 380000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 69, "tanggal": "2026-08-29", "jam": "08:10", "pesan_asli": "beli box kemasan kraft 250rb", "keterangan": "Beli box kemasan kraft", "kategori": "Kemasan", "jenis": "keluar", "nominal": 250000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 70, "tanggal": "2026-08-29", "jam": "16:35", "pesan_asli": "jual tas doyo 1 transfer 1jt5", "keterangan": "Jual tas doyo 1, transfer", "kategori": "Penjualan", "jenis": "masuk", "nominal": 1500000, "uang_dari": null, "dipakai_untuk": null, "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 71, "tanggal": "2026-08-30", "jam": "11:10", "pesan_asli": "ongkir kirim pesanan Jakarta 270rb", "keterangan": "Ongkir kirim pesanan Jakarta", "kategori": "Ongkir", "jenis": "keluar", "nominal": 270000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 72, "tanggal": "2026-08-30", "jam": "15:20", "pesan_asli": "pake uang pribadi bayar listrik workshop 110rb", "keterangan": "Listrik workshop", "kategori": "Lainnya", "jenis": "keluar", "nominal": 110000, "uang_dari": "uang_pribadi", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 73, "tanggal": "2026-08-31", "jam": "08:45", "pesan_asli": "beli benang salah ketik 500rb", "keterangan": "Beli benang (batal)", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 500000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "dibatalkan" },
  { "nomor": 74, "tanggal": "2026-09-01", "jam": "15:45", "pesan_asli": "beli tali webbing dan kancing magnet 530rb", "keterangan": "Beli tali webbing dan kancing magnet", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 530000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 75, "tanggal": "2026-09-02", "jam": "09:50", "pesan_asli": "pake uang pribadi bayar listrik workshop 100rb", "keterangan": "Listrik workshop", "kategori": "Lainnya", "jenis": "keluar", "nominal": 100000, "uang_dari": "uang_pribadi", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 76, "tanggal": "2026-09-02", "jam": "16:05", "pesan_asli": "jual pouch ulap doyo 2 transfer 1jt4", "keterangan": "Jual pouch ulap doyo 2, transfer", "kategori": "Penjualan", "jenis": "masuk", "nominal": 1400000, "uang_dari": null, "dipakai_untuk": null, "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 77, "tanggal": "2026-09-02", "jam": "17:35", "pesan_asli": "jual tas doyo 1 transfer 1jt8", "keterangan": "Jual tas doyo 1, transfer", "kategori": "Penjualan", "jenis": "masuk", "nominal": 1800000, "uang_dari": null, "dipakai_untuk": null, "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 78, "tanggal": "2026-09-04", "jam": "09:40", "pesan_asli": "beli benang jahit dan lem kain 660rb", "keterangan": "Beli benang jahit dan lem kain", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 660000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 79, "tanggal": "2026-09-04", "jam": "10:20", "pesan_asli": "bayar upah potong dan jahit 400rb", "keterangan": "Upah tim potong dan jahit", "kategori": "Upah pengrajin", "jenis": "keluar", "nominal": 400000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 80, "tanggal": "2026-09-05", "jam": "12:20", "pesan_asli": "ongkir kirim pesanan Jakarta 340rb", "keterangan": "Ongkir kirim pesanan Jakarta", "kategori": "Ongkir", "jenis": "keluar", "nominal": 340000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 81, "tanggal": "2026-09-07", "jam": "13:15", "pesan_asli": "ongkir kirim pesanan Bali 310rb", "keterangan": "Ongkir kirim pesanan Bali", "kategori": "Ongkir", "jenis": "keluar", "nominal": 310000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 82, "tanggal": "2026-09-10", "jam": "15:25", "pesan_asli": "beli manik kayu dan resleting 770rb", "keterangan": "Beli manik kayu dan resleting", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 770000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 83, "tanggal": "2026-09-11", "jam": "12:15", "pesan_asli": "beli benang sulam 690rb", "keterangan": "Beli benang sulam", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 690000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 84, "tanggal": "2026-09-13", "jam": "10:50", "pesan_asli": "beli kain kanvas dan lining 480rb", "keterangan": "Beli kain kanvas dan lining", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 480000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 85, "tanggal": "2026-09-14", "jam": "17:45", "pesan_asli": "pake uang pribadi beli kain ulap doyo 660rb", "keterangan": "Beli kain ulap doyo", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 660000, "uang_dari": "uang_pribadi", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 86, "tanggal": "2026-09-17", "jam": "12:10", "pesan_asli": "beli interfacing dan benang emas 680rb", "keterangan": "Beli interfacing dan benang emas", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 680000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 87, "tanggal": "2026-09-17", "jam": "16:10", "pesan_asli": "jual kain batik pewarna alam 2 transfer 1jt7", "keterangan": "Jual kain batik pewarna alam 2, transfer", "kategori": "Penjualan", "jenis": "masuk", "nominal": 1700000, "uang_dari": null, "dipakai_untuk": null, "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 88, "tanggal": "2026-09-20", "jam": "16:00", "pesan_asli": "bayar upah penyulam Kukar 600rb", "keterangan": "Upah penyulam Kukar", "kategori": "Upah pengrajin", "jenis": "keluar", "nominal": 600000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 89, "tanggal": "2026-09-21", "jam": "12:10", "pesan_asli": "ambil kas usaha buat belanja dapur 200rb", "keterangan": "Belanja kebutuhan dapur pribadi", "kategori": "Keperluan pribadi", "jenis": "keluar", "nominal": 200000, "uang_dari": "kas_usaha", "dipakai_untuk": "pribadi", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 90, "tanggal": "2026-09-21", "jam": "12:40", "pesan_asli": "beli box kemasan kraft 250rb", "keterangan": "Beli box kemasan kraft", "kategori": "Kemasan", "jenis": "keluar", "nominal": 250000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 91, "tanggal": "2026-09-23", "jam": "13:15", "pesan_asli": "beli pewarna alam 530rb", "keterangan": "Beli pewarna alam", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 530000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 92, "tanggal": "2026-09-23", "jam": "14:40", "pesan_asli": "bayar tadi 75", "keterangan": "Bayar tadi 75", "kategori": "Lainnya", "jenis": "keluar", "nominal": 75, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "perlu_dicek", "bacaan_bot": "Bot belum bisa membaca tujuan dan nominalnya, jadi menanyakan ke owner: untuk apa dan berapa rupiah?" },
  { "nomor": 93, "tanggal": "2026-09-24", "jam": "13:00", "pesan_asli": "jual tas sulam tumpar 1 transfer 2jt4", "keterangan": "Jual tas sulam tumpar 1, transfer", "kategori": "Penjualan", "jenis": "masuk", "nominal": 2400000, "uang_dari": null, "dipakai_untuk": null, "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 94, "tanggal": "2026-09-24", "jam": "15:40", "pesan_asli": "beli benang salah ketik 500rb", "keterangan": "Beli benang (batal)", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 500000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "dibatalkan" },
  { "nomor": 95, "tanggal": "2026-09-27", "jam": "12:00", "pesan_asli": "beli paket internet admin 150rb", "keterangan": "Paket internet operasional", "kategori": "Lainnya", "jenis": "keluar", "nominal": 150000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 96, "tanggal": "2026-09-27", "jam": "16:20", "pesan_asli": "bayar upah penenun Samarinda 450rb", "keterangan": "Upah penenun Samarinda", "kategori": "Upah pengrajin", "jenis": "keluar", "nominal": 450000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 97, "tanggal": "2026-09-27", "jam": "16:55", "pesan_asli": "bayar upah penyulam Kubar 600rb", "keterangan": "Upah penyulam Kubar", "kategori": "Upah pengrajin", "jenis": "keluar", "nominal": 600000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 98, "tanggal": "2026-09-28", "jam": "10:05", "pesan_asli": "jual dompet sulam tumpar 2 tunai 1jt", "keterangan": "Jual dompet sulam tumpar 2, tunai", "kategori": "Penjualan", "jenis": "masuk", "nominal": 1000000, "uang_dari": null, "dipakai_untuk": null, "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 99, "tanggal": "2026-10-01", "jam": "09:05", "pesan_asli": "jual tas sulam tumpar 1 transfer 2jt4", "keterangan": "Jual tas sulam tumpar 1, transfer", "kategori": "Penjualan", "jenis": "masuk", "nominal": 2400000, "uang_dari": null, "dipakai_untuk": null, "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 100, "tanggal": "2026-10-01", "jam": "16:40", "pesan_asli": "beli paket internet admin 130rb", "keterangan": "Paket internet operasional", "kategori": "Lainnya", "jenis": "keluar", "nominal": 130000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 101, "tanggal": "2026-10-02", "jam": "13:45", "pesan_asli": "jual selendang bordir tumpar 1 transfer 1jt4", "keterangan": "Jual selendang bordir tumpar 1, transfer", "kategori": "Penjualan", "jenis": "masuk", "nominal": 1400000, "uang_dari": null, "dipakai_untuk": null, "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 102, "tanggal": "2026-10-05", "jam": "08:20", "pesan_asli": "jual pouch ulap doyo 2 tunai 1jt4", "keterangan": "Jual pouch ulap doyo 2, tunai", "kategori": "Penjualan", "jenis": "masuk", "nominal": 1400000, "uang_dari": null, "dipakai_untuk": null, "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 103, "tanggal": "2026-10-05", "jam": "11:10", "pesan_asli": "beli benang sulam 740rb", "keterangan": "Beli benang sulam", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 740000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 104, "tanggal": "2026-10-09", "jam": "08:05", "pesan_asli": "ongkir kirim pesanan Jakarta 230rb", "keterangan": "Ongkir kirim pesanan Jakarta", "kategori": "Ongkir", "jenis": "keluar", "nominal": 230000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 105, "tanggal": "2026-10-09", "jam": "08:55", "pesan_asli": "pake uang pribadi bayar listrik workshop 120rb", "keterangan": "Listrik workshop", "kategori": "Lainnya", "jenis": "keluar", "nominal": 120000, "uang_dari": "uang_pribadi", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 106, "tanggal": "2026-10-11", "jam": "08:05", "pesan_asli": "bayar upah potong dan jahit 510rb", "keterangan": "Upah tim potong dan jahit", "kategori": "Upah pengrajin", "jenis": "keluar", "nominal": 510000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 107, "tanggal": "2026-10-13", "jam": "13:20", "pesan_asli": "bayar upah penyulam Kubar 550rb", "keterangan": "Upah penyulam Kubar", "kategori": "Upah pengrajin", "jenis": "keluar", "nominal": 550000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 108, "tanggal": "2026-10-14", "jam": "09:50", "pesan_asli": "beli benang salah ketik 500rb", "keterangan": "Beli benang (batal)", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 500000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "dibatalkan" },
  { "nomor": 109, "tanggal": "2026-10-14", "jam": "13:55", "pesan_asli": "ongkir kirim pesanan Bali 370rb", "keterangan": "Ongkir kirim pesanan Bali", "kategori": "Ongkir", "jenis": "keluar", "nominal": 370000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 110, "tanggal": "2026-10-14", "jam": "17:40", "pesan_asli": "beli box kemasan kraft 250rb", "keterangan": "Beli box kemasan kraft", "kategori": "Kemasan", "jenis": "keluar", "nominal": 250000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 111, "tanggal": "2026-10-17", "jam": "14:50", "pesan_asli": "bayar upah penenun Samarinda 380rb", "keterangan": "Upah penenun Samarinda", "kategori": "Upah pengrajin", "jenis": "keluar", "nominal": 380000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 112, "tanggal": "2026-10-18", "jam": "10:30", "pesan_asli": "jual kain batik pewarna alam 2 transfer 1jt7", "keterangan": "Jual kain batik pewarna alam 2, transfer", "kategori": "Penjualan", "jenis": "masuk", "nominal": 1700000, "uang_dari": null, "dipakai_untuk": null, "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 113, "tanggal": "2026-10-18", "jam": "14:45", "pesan_asli": "pake uang pribadi beli kain ulap doyo 540rb", "keterangan": "Beli kain ulap doyo", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 540000, "uang_dari": "uang_pribadi", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 114, "tanggal": "2026-10-24", "jam": "11:25", "pesan_asli": "pake kas usaha buat bensin motor pribadi 300rb", "keterangan": "Bensin pribadi", "kategori": "Keperluan pribadi", "jenis": "keluar", "nominal": 300000, "uang_dari": "kas_usaha", "dipakai_untuk": "pribadi", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 115, "tanggal": "2026-10-24", "jam": "13:30", "pesan_asli": "beli kain kanvas dan lining 420rb", "keterangan": "Beli kain kanvas dan lining", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 420000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 116, "tanggal": "2026-10-26", "jam": "09:30", "pesan_asli": "beli tali webbing dan kancing magnet 650rb", "keterangan": "Beli tali webbing dan kancing magnet", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 650000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 117, "tanggal": "2026-10-27", "jam": "15:25", "pesan_asli": "beli interfacing dan benang emas 530rb", "keterangan": "Beli interfacing dan benang emas", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 530000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 118, "tanggal": "2026-10-28", "jam": "11:20", "pesan_asli": "beli manik kayu dan resleting 530rb", "keterangan": "Beli manik kayu dan resleting", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 530000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 119, "tanggal": "2026-10-28", "jam": "15:15", "pesan_asli": "beli benang jahit dan lem kain 640rb", "keterangan": "Beli benang jahit dan lem kain", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 640000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 120, "tanggal": "2026-10-29", "jam": "14:00", "pesan_asli": "beli pewarna alam 750rb", "keterangan": "Beli pewarna alam", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 750000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 121, "tanggal": "2026-10-30", "jam": "13:45", "pesan_asli": "bayar tadi 75", "keterangan": "Bayar tadi 75", "kategori": "Lainnya", "jenis": "keluar", "nominal": 75, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "perlu_dicek", "bacaan_bot": "Bot belum bisa membaca tujuan dan nominalnya, jadi menanyakan ke owner: untuk apa dan berapa rupiah?" },
  { "nomor": 122, "tanggal": "2026-10-31", "jam": "10:40", "pesan_asli": "jual tas doyo 1 transfer 1jt9", "keterangan": "Jual tas doyo 1, transfer", "kategori": "Penjualan", "jenis": "masuk", "nominal": 1900000, "uang_dari": null, "dipakai_untuk": null, "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 123, "tanggal": "2026-10-31", "jam": "12:25", "pesan_asli": "bayar upah penyulam Kukar 560rb", "keterangan": "Upah penyulam Kukar", "kategori": "Upah pengrajin", "jenis": "keluar", "nominal": 560000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 124, "tanggal": "2026-11-01", "jam": "10:00", "pesan_asli": "jual pouch ulap doyo 1 transfer 700rb", "keterangan": "Jual pouch ulap doyo 1, transfer", "kategori": "Penjualan", "jenis": "masuk", "nominal": 700000, "uang_dari": null, "dipakai_untuk": null, "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 125, "tanggal": "2026-11-01", "jam": "15:00", "pesan_asli": "beli kain doyo 580rb", "keterangan": "Beli kain doyo", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 580000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 126, "tanggal": "2026-11-02", "jam": "13:00", "pesan_asli": "bayar upah penenun 500rb", "keterangan": "Upah penenun", "kategori": "Upah pengrajin", "jenis": "keluar", "nominal": 500000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 127, "tanggal": "2026-11-03", "jam": "10:00", "pesan_asli": "jual dompet sulam tumpar 2 transfer 1jt", "keterangan": "Jual dompet sulam tumpar 2, transfer", "kategori": "Penjualan", "jenis": "masuk", "nominal": 1000000, "uang_dari": null, "dipakai_untuk": null, "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 128, "tanggal": "2026-11-03", "jam": "14:00", "pesan_asli": "beli kain tenun doyo 1jt4", "keterangan": "Beli kain tenun doyo", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 1400000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 129, "tanggal": "2026-11-04", "jam": "09:00", "pesan_asli": "beli manik dan benang emas 760rb", "keterangan": "Beli manik dan benang emas", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 760000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 130, "tanggal": "2026-11-04", "jam": "11:00", "pesan_asli": "bayar upah finishing 290rb", "keterangan": "Upah finishing", "kategori": "Upah pengrajin", "jenis": "keluar", "nominal": 290000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 131, "tanggal": "2026-11-04", "jam": "15:00", "pesan_asli": "ongkir kirim pesanan Bali 300rb", "keterangan": "Ongkir kirim pesanan Bali", "kategori": "Ongkir", "jenis": "keluar", "nominal": 300000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 132, "tanggal": "2026-11-05", "jam": "08:40", "pesan_asli": "pake uang pribadi beli pewarna alam 2 kg 320rb", "keterangan": "Beli pewarna alam 2 kg", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 320000, "uang_dari": "uang_pribadi", "dipakai_untuk": "usaha", "metode_bayar": "Tunai", "status": "tercatat" },
  { "nomor": 133, "tanggal": "2026-11-05", "jam": "13:00", "pesan_asli": "bayar upah penyulam Kubar 400rb", "keterangan": "Upah penyulam Kubar", "kategori": "Upah pengrajin", "jenis": "keluar", "nominal": 400000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 134, "tanggal": "2026-11-06", "jam": "09:30", "pesan_asli": "pake uang usaha buat bayar listrik rumah 300rb", "keterangan": "Bayar listrik rumah", "kategori": "Keperluan pribadi", "jenis": "keluar", "nominal": 300000, "uang_dari": "kas_usaha", "dipakai_untuk": "pribadi", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 135, "tanggal": "2026-11-07", "jam": "16:20", "pesan_asli": "ongkir kirim pesanan Jepang 450rb", "keterangan": "Ongkir kirim pesanan Jepang", "kategori": "Ongkir", "jenis": "keluar", "nominal": 450000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": "Transfer", "status": "tercatat" },
  { "nomor": 136, "tanggal": "2026-11-08", "jam": "08:30", "pesan_asli": "beli box kemasan 200rb", "keterangan": "Beli box kemasan", "kategori": "Kemasan", "jenis": "keluar", "nominal": 200000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "dibatalkan" },
  { "nomor": 137, "tanggal": "2026-11-08", "jam": "09:05", "pesan_asli": "bayar sesuatu 50", "keterangan": "Bayar sesuatu 50", "kategori": "Lainnya", "jenis": "keluar", "nominal": 50, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "perlu_dicek", "bacaan_bot": "Bot belum bisa membaca tujuan dan nominalnya, jadi menanyakan ke owner: untuk apa dan berapa rupiah?" },
  { "nomor": 138, "tanggal": "2026-11-08", "jam": "15:10", "pesan_asli": "Hari ini beli benang 150 ribu", "keterangan": "Beli benang", "kategori": "Bahan baku", "jenis": "keluar", "nominal": 150000, "uang_dari": "kas_usaha", "dipakai_untuk": "usaha", "metode_bayar": null, "status": "tercatat" },
  { "nomor": 139, "tanggal": "2026-11-09", "jam": "10:42", "pesan_asli": "jual pouch 1 transfer 700rb", "keterangan": "Jual pouch 1, transfer", "kategori": "Penjualan", "jenis": "masuk", "nominal": 700000, "uang_dari": null, "dipakai_untuk": null, "metode_bayar": "Transfer", "status": "tercatat" },
]

// Sheet Prediksi (nanti diisi model tim DS). Sementara dihitung dengan penghitung dasar
// yang sama dengan backend (backend/src/utils/forecast.js) dari file mockup.
// Daftar belanja memakai baris bulan 2026-11 di Riwayat_Bahan_Baku (perkiraan kebutuhan
// bulan depan; perlu dipastikan dengan tim DS).
export const prediksi = {
  bulan: '2026-12',
  total: 8300000,
  rendah: 7840000,
  tinggi: 8760000,
  jumlah_bulan_data: 5,
  realisasi: [{"bulan": "Jun", "nilai": 6900000}, {"bulan": "Jul", "nilai": 7300000}, {"bulan": "Agu", "nilai": 7600000}, {"bulan": "Sep", "nilai": 8200000}, {"bulan": "Okt", "nilai": 7900000}],
  harga: {
  "Benang sulam": {
    "satuan": "gulung",
    "nilai": [
      68000,
      70000,
      70000,
      72000,
      75000
    ]
  },
  "Kain ulap doyo": {
    "satuan": "meter",
    "nilai": [
      250000,
      250000,
      250000,
      250000,
      250000
    ]
  },
  "Pewarna alam": {
    "satuan": "kg",
    "nilai": [
      150000,
      155000,
      157000,
      158000,
      160000
    ]
  },
  "Kain kanvas": {
    "satuan": "meter",
    "nilai": [
      67000,
      67000,
      66300,
      66000,
      65000
    ]
  },
  "Lining waterproof": {
    "satuan": "meter",
    "nilai": [
      38000,
      38000,
      38000,
      38000,
      38000
    ]
  },
  "Resleting": {
    "satuan": "buah",
    "nilai": [
      4000,
      4000,
      4000,
      4000,
      4000
    ]
  },
  "Tali webbing": {
    "satuan": "meter",
    "nilai": [
      8000,
      8000,
      8000,
      8000,
      8000
    ]
  },
  "Kancing magnet": {
    "satuan": "set",
    "nilai": [
      3000,
      3000,
      3000,
      3000,
      3000
    ]
  },
  "Manik kayu": {
    "satuan": "pak",
    "nilai": [
      14500,
      14500,
      14700,
      14800,
      15000
    ]
  },
  "Benang jahit": {
    "satuan": "gulung",
    "nilai": [
      12000,
      12000,
      12000,
      12000,
      12000
    ]
  },
  "Lem kain": {
    "satuan": "botol",
    "nilai": [
      18000,
      18000,
      18000,
      18000,
      18000
    ]
  },
  "Interfacing": {
    "satuan": "meter",
    "nilai": [
      10000,
      10000,
      10000,
      10000,
      10000
    ]
  }
},
  bulan_harga: ["Jun", "Jul", "Agu", "Sep", "Okt"],
  kategori: [{"nama": "Bahan baku", "oktober": 4800000, "estimasi": 5200000, "rendah": 4900000, "tinggi": 5500000}, {"nama": "Upah pengrajin", "oktober": 2000000, "estimasi": 2000000, "rendah": 1910000, "tinggi": 2090000}, {"nama": "Ongkir", "oktober": 600000, "estimasi": 600000, "rendah": 550000, "tinggi": 650000}, {"nama": "Kemasan", "oktober": 250000, "estimasi": 250000, "rendah": 240000, "tinggi": 260000}, {"nama": "Lainnya", "oktober": 250000, "estimasi": 250000, "rendah": 240000, "tinggi": 260000}],
  catatan: ["Bahan baku sekitar 63% dari total estimasi, kategori terbesar.", "Harga benang sulam naik sekitar 10% sejak Juni.", "Perkiraan dihitung dari transaksi Juni sampai Oktober dan riwayat harga bahan."],
  belanja: [
    {"nama": "Benang sulam", "satuan": "gulung", "harga": 75000, "kebutuhan": 24, "tren": 7},
    {"nama": "Kain ulap doyo", "satuan": "meter", "harga": 250000, "kebutuhan": 6, "tren": 0},
    {"nama": "Pewarna alam", "satuan": "kg", "harga": 160000, "kebutuhan": 3, "tren": 3},
    {"nama": "Kain kanvas", "satuan": "meter", "harga": 65000, "kebutuhan": 10, "tren": -3},
    {"nama": "Lining waterproof", "satuan": "meter", "harga": 38000, "kebutuhan": 8, "tren": 0},
    {"nama": "Resleting", "satuan": "buah", "harga": 4000, "kebutuhan": 40, "tren": 0},
    {"nama": "Tali webbing", "satuan": "meter", "harga": 8000, "kebutuhan": 10, "tren": 0},
    {"nama": "Kancing magnet", "satuan": "set", "harga": 3000, "kebutuhan": 20, "tren": 0},
    {"nama": "Manik kayu", "satuan": "pak", "harga": 15000, "kebutuhan": 4, "tren": 3},
    {"nama": "Benang jahit", "satuan": "gulung", "harga": 12000, "kebutuhan": 5, "tren": 0},
    {"nama": "Lem kain", "satuan": "botol", "harga": 18000, "kebutuhan": 2, "tren": 0},
    {"nama": "Interfacing", "satuan": "meter", "harga": 10000, "kebutuhan": 1, "tren": 0},
  ],
  metode:
    'Metode: rata-rata bergerak dari bulan-bulan sebelumnya, disesuaikan tren harga bahan. Perkiraan diperbarui oleh model setiap akhir bulan.',
}
