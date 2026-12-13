// Perhitungan perkiraan pengeluaran bulan depan.
// Ini penghitung dasar (rata-rata bergerak + daftar kebutuhan bahan) supaya halaman Estimasi
// bisa jalan sebelum model tim DS siap. Kalau model sudah ada, cukup ganti isi
// hitungForecast() dengan hasil model; bentuk keluarannya sudah mengikuti halaman Estimasi.

const { namaBulan } = require('./helpers');

const KATEGORI = ['Bahan baku', 'Upah pengrajin', 'Ongkir', 'Kemasan', 'Lainnya'];
const BULAN_PENDEK = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

const labelBulan = (b) => BULAN_PENDEK[parseInt(b.slice(5, 7), 10)];
const bulatkan = (n) => Math.round(n / 10000) * 10000; // ke puluhan ribu terdekat
const rata = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
const simpangan = (a) => {
  const m = rata(a);
  return Math.sqrt(rata(a.map((x) => (x - m) ** 2)));
};

function bulanBerikut(b) {
  const [t, m] = b.split('-').map(Number);
  return m === 12 ? `${t + 1}-01` : `${t}-${String(m + 1).padStart(2, '0')}`;
}

/**
 * @param {{bulan:string, kategori:string, total:number}[]} pengeluaran  total pengeluaran usaha
 *        berstatus tercatat per bulan dan kategori
 * @param {{bulan:string, nama_bahan:string, satuan:string, harga_satuan:number, jumlah_kebutuhan:number}[]} bahan
 * @param {string} acuan  tanggal hari ini (YYYY-MM-DD, WITA)
 * @returns objek untuk halaman Estimasi, atau null kalau belum ada satu bulan penuh
 */
function hitungForecast(pengeluaran, bahan, acuan) {
  const bulanAcuan = acuan.slice(0, 7);
  const perBulan = new Map(); // bulan -> Map(kategori -> total)
  for (const r of pengeluaran) {
    const kat = KATEGORI.includes(r.kategori) ? r.kategori : 'Lainnya';
    const m = perBulan.get(r.bulan) ?? new Map();
    m.set(kat, (m.get(kat) ?? 0) + Number(r.total));
    perBulan.set(r.bulan, m);
  }

  const lengkap = [...perBulan.keys()].filter((b) => b < bulanAcuan).sort().slice(-5);
  if (lengkap.length === 0) return null;

  const berjalan = [...(perBulan.get(bulanAcuan)?.values() ?? [])].reduce((s, x) => s + x, 0);
  const nilaiBulan = (b, kat) => perBulan.get(b)?.get(kat) ?? 0;
  const totalBulan = (b) => KATEGORI.reduce((s, k) => s + nilaiBulan(b, k), 0);

  // Riwayat bahan baku: bulan terbaru dipakai sebagai kebutuhan bulan depan.
  const bulanBahan = [...new Set(bahan.map((b) => b.bulan))].sort();
  const bulanKebutuhan = bulanBahan.at(-1) ?? null;
  const bulanSeri = bulanBahan.filter((b) => b <= lengkap.at(-1)).slice(-5);
  const baris = (b) => bahan.filter((x) => x.bulan === b);

  const harga = {};
  for (const x of baris(bulanSeri.at(-1) ?? '')) {
    harga[x.nama_bahan] = {
      satuan: x.satuan,
      nilai: bulanSeri.map((b) => Number(baris(b).find((y) => y.nama_bahan === x.nama_bahan)?.harga_satuan ?? 0)),
    };
  }

  const belanja = baris(bulanKebutuhan ?? '').map((x) => {
    const seri = harga[x.nama_bahan]?.nilai ?? [];
    const awal = seri.length >= 4 ? seri.at(-4) : seri[0];
    const tren = awal ? Math.round(((seri.at(-1) - awal) / awal) * 100) : 0;
    return {
      nama: x.nama_bahan,
      satuan: x.satuan,
      harga: Number(x.harga_satuan),
      kebutuhan: Number(x.jumlah_kebutuhan),
      tren,
    };
  });
  const totalBelanja = belanja.reduce((s, b) => s + b.harga * b.kebutuhan, 0);

  const kategori = KATEGORI.map((nama) => {
    const nilai = lengkap.map((b) => nilaiBulan(b, nama));
    const estimasi = nama === 'Bahan baku' && totalBelanja > 0 ? totalBelanja : bulatkan(rata(nilai.slice(-3)));
    const sd = simpangan(nilai);
    return {
      nama,
      oktober: nilai.at(-1), // bulan lengkap terakhir (nama kolom mengikuti halaman Estimasi)
      estimasi,
      rendah: Math.max(0, bulatkan(estimasi - sd)),
      tinggi: bulatkan(estimasi + sd),
    };
  });

  const total = kategori.reduce((s, k) => s + k.estimasi, 0);
  const catatan = [];
  const terbesar = [...kategori].sort((a, b) => b.estimasi - a.estimasi)[0];
  if (total > 0) {
    catatan.push(`${terbesar.nama} sekitar ${Math.round((terbesar.estimasi / total) * 100)}% dari total estimasi, kategori terbesar.`);
  }
  const naik = Object.entries(harga)
    .map(([nama, h]) => [nama, h.nilai[0] ? Math.round(((h.nilai.at(-1) - h.nilai[0]) / h.nilai[0]) * 100) : 0])
    .sort((a, b) => b[1] - a[1])[0];
  if (naik && naik[1] > 0) {
    catatan.push(`Harga ${naik[0].toLowerCase()} naik sekitar ${naik[1]}% sejak ${namaBulan(bulanSeri[0])}.`);
  }
  catatan.push(`Perkiraan dihitung dari transaksi ${namaBulan(lengkap[0])} sampai ${namaBulan(lengkap.at(-1))} dan riwayat harga bahan.`);

  return {
    bulan: bulanBerikut(bulanAcuan),
    total,
    rendah: kategori.reduce((s, k) => s + k.rendah, 0),
    tinggi: kategori.reduce((s, k) => s + k.tinggi, 0),
    jumlah_bulan_data: lengkap.length,
    berjalan,
    realisasi: lengkap.map((b) => ({ bulan: labelBulan(b), nilai: totalBulan(b) })),
    harga,
    bulan_harga: bulanSeri.map(labelBulan),
    kategori,
    catatan,
    belanja,
    metode:
      'Metode: rata-rata bergerak dari bulan-bulan sebelumnya, disesuaikan tren harga bahan. Perkiraan diperbarui oleh model setiap akhir bulan.',
  };
}

module.exports = { hitungForecast, bulanBerikut };
