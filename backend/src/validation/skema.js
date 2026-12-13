// Skema validasi (Joi) untuk semua masukan yang diterima API.
// Pesan galat berbahasa Indonesia dan langsung bisa ditampilkan ke pengguna.
const Joi = require('joi');

const JENIS = ['masuk', 'keluar'];
const UANG_DARI = ['kas_usaha', 'uang_pribadi'];
const DIPAKAI_UNTUK = ['usaha', 'pribadi'];
const STATUS = ['tercatat', 'perlu_dicek', 'dibatalkan'];

const PESAN = {
  'any.required': '{#label} wajib diisi.',
  'string.base': '{#label} harus berupa teks.',
  'string.empty': '{#label} wajib diisi.',
  'string.min': '{#label} minimal {#limit} karakter.',
  'string.max': '{#label} maksimal {#limit} karakter.',
  'string.email': '{#label} tidak valid.',
  'string.pattern.base': '{#label} formatnya tidak sesuai.',
  'number.base': '{#label} harus berupa angka.',
  'number.positive': '{#label} harus lebih dari 0.',
  'number.max': '{#label} terlalu besar.',
  'number.precision': '{#label} maksimal 2 angka di belakang koma.',
  'number.integer': '{#label} harus bilangan bulat.',
  'any.only': '{#label} tidak dikenal.',
  'any.invalid': '{#label} harus berbeda dari yang lama.',
  'object.min': 'Tidak ada data yang diubah.',
  'array.min': '{#label} tidak boleh kosong.',
  'array.max': '{#label} maksimal {#limit} baris per kiriman.',
  'array.base': '{#label} harus berupa daftar.',
  'tanggal.tidakValid': '{#label} bukan tanggal yang valid.',
};

// Tanggal "YYYY-MM-DD" yang benar-benar ada di kalender (menolak 2026-06-31).
const tanggal = Joi.string()
  .pattern(/^\d{4}-\d{2}-\d{2}$/)
  .custom((nilai, helpers) => {
    const [t, b, h] = nilai.split('-').map(Number);
    const d = new Date(Date.UTC(t, b - 1, h));
    return d.getUTCFullYear() === t && d.getUTCMonth() === b - 1 && d.getUTCDate() === h
      ? nilai
      : helpers.error('tanggal.tidakValid');
  });

const teksOpsional = (maks) => Joi.string().trim().max(maks).allow('', null).empty(['', null]).default(null);

const nominal = Joi.number().positive().precision(2).max(9999999999);

const login = Joi.object({
  email: Joi.string().trim().lowercase().email({ tlds: false }).max(150).required().label('Email'),
  password: Joi.string().max(200).required().label('Kata sandi'),
});

const gantiPassword = Joi.object({
  passwordLama: Joi.string().max(200).required().label('Kata sandi lama'),
  // bcrypt hanya membaca 72 byte pertama, jadi batasnya 72.
  passwordBaru: Joi.string().min(8).max(72).invalid(Joi.ref('passwordLama')).required().label('Kata sandi baru'),
});

const transaksiBaru = Joi.object({
  tanggal: tanggal.required().label('Tanggal'),
  jam: Joi.string().pattern(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/).required().label('Jam'),
  jenis: Joi.string().valid(...JENIS).required().label('Jenis'),
  kategori: Joi.string().trim().max(50).required().label('Kategori'),
  nominal: nominal.required().label('Nominal'),
  keterangan: Joi.string().trim().max(255).allow('').default('').label('Keterangan'),
  // Pemasukan tidak punya uang_dari dan dipakai_untuk: nilai yang terkirim dibuang.
  uang_dari: Joi.when('jenis', {
    is: 'keluar',
    then: Joi.string().valid(...UANG_DARI).required(),
    otherwise: Joi.any().strip(),
  }).label('Uang dari'),
  dipakai_untuk: Joi.when('jenis', {
    is: 'keluar',
    then: Joi.string().valid(...DIPAKAI_UNTUK).required(),
    otherwise: Joi.any().strip(),
  }).label('Dipakai untuk'),
  status: Joi.string().valid(...STATUS).default('tercatat').label('Status'),
  pesan_asli: teksOpsional(1000).label('Pesan asli'),
  metode_bayar: teksOpsional(50).label('Metode bayar'),
  bacaan_bot: teksOpsional(1000).label('Bacaan bot'),
});

// Mengubah jenis ke "keluar" wajib menyertakan uang_dari dan dipakai_untuk. Mengubah ke "masuk" mengosongkan keduanya.
const transaksiUbah = Joi.object({
  status: Joi.string().valid(...STATUS).label('Status'),
  jenis: Joi.string().valid(...JENIS).label('Jenis'),
  nominal: nominal.label('Nominal'),
  kategori: Joi.string().trim().max(50).label('Kategori'),
  uang_dari: Joi.string().valid(...UANG_DARI).label('Uang dari'),
  dipakai_untuk: Joi.string().valid(...DIPAKAI_UNTUK).label('Dipakai untuk'),
  keterangan: Joi.string().trim().max(255).allow('').label('Keterangan'),
})
  .when(Joi.object({ jenis: Joi.valid('keluar').required() }).unknown(), {
    then: Joi.object({
      uang_dari: Joi.required(),
      dipakai_untuk: Joi.required(),
    }),
  })
  .min(1);

// Kiriman bot WhatsApp: hanya bentuk luarnya yang diperiksa di sini. Isi tiap baris dirapikan oleh utils/batch.js.
const transaksiBatch = Joi.object({
  transaksi: Joi.array().items(Joi.object().unknown(true)).min(1).max(20).required().label('Daftar transaksi'),
});

const idTransaksi = Joi.object({
  id: Joi.number().integer().positive().required().label('Nomor transaksi'),
});

/**
 * Middleware: memeriksa req[bagian] dengan skema, lalu menggantinya dengan hasil yang sudah dirapikan
 * (nilai default terisi, kolom asing dibuang). Gagal -> 400 dengan pesan pertama.
 */
function validasi(skema, bagian = 'body') {
  return (req, res, next) => {
    const { error, value } = skema.validate(req[bagian] ?? {}, {
      abortEarly: true,
      stripUnknown: true,
      convert: true,
      messages: PESAN,
      errors: { wrap: { label: false } },
    });
    if (error) {
      return res.status(400).json({ status: 'error', message: error.details[0].message });
    }
    req[bagian] = value;
    return next();
  };
}

module.exports = { validasi, skema: { login, gantiPassword, transaksiBaru, transaksiBatch, transaksiUbah, idTransaksi } };
