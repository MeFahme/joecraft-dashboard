// Pembatas percobaan login (disimpan di memori server): maksimal 5 kali gagal per 15 menit
// untuk tiap alamat IP. Berhasil login menghapus hitungannya. Hilang saat server dimulai ulang.
const MAKS_GAGAL = 5;
const JENDELA_MS = 15 * 60 * 1000;
const gagal = new Map(); // ip -> { jumlah, sejak }

function aktif(ip) {
  const c = gagal.get(ip);
  if (c && Date.now() - c.sejak > JENDELA_MS) {
    gagal.delete(ip);
    return null;
  }
  return c ?? null;
}

const batasLogin = {
  /** Middleware: tolak kalau sudah terlalu banyak gagal. */
  periksa(req, res, next) {
    const c = aktif(req.ip);
    if (c && c.jumlah >= MAKS_GAGAL) {
      const menit = Math.ceil((JENDELA_MS - (Date.now() - c.sejak)) / 60000);
      return res.status(429).json({
        status: 'error',
        message: `Terlalu banyak percobaan. Coba lagi dalam ${menit} menit.`,
      });
    }
    return next();
  },
  catatGagal(ip) {
    const c = aktif(ip) ?? { jumlah: 0, sejak: Date.now() };
    c.jumlah += 1;
    gagal.set(ip, c);
  },
  hapus(ip) {
    gagal.delete(ip);
  },
};

module.exports = batasLogin;
