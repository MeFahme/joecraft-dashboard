const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const sama = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

// Rute yang boleh dipakai bot WhatsApp dengan kunci BOT_API_KEY (selain ini tetap wajib login).
const RUTE_BOT = new Set(['POST /transactions', 'POST /transactions/batch', 'GET /summary', 'GET /export.xlsx']);

/**
 * Semua rute setelah middleware ini butuh login.
 * Dua cara masuk:
 *  1. Header "Authorization: Bearer <token>" dari POST /api/v1/login (dashboard).
 *  2. Header "x-api-key" yang sama dengan BOT_API_KEY, hanya untuk RUTE_BOT di atas (bot WhatsApp).
 *     Kalau BOT_API_KEY tidak diisi, cara ini mati.
 */
function wajibMasuk(req, res, next) {
  const kunciBot = process.env.BOT_API_KEY;
  const kirimKunci = req.get('x-api-key');
  if (kunciBot && kirimKunci && RUTE_BOT.has(`${req.method} ${req.path}`) && sama(kirimKunci, kunciBot)) {
    return next();
  }

  const [skema, token] = (req.get('authorization') || '').split(' ');
  if (skema !== 'Bearer' || !token) {
    return res.status(401).json({ status: 'error', message: 'Silakan masuk terlebih dahulu.' });
  }
  try {
    req.pengguna = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    return next();
  } catch {
    return res.status(401).json({ status: 'error', message: 'Sesi habis. Silakan masuk lagi.' });
  }
}

/**
 * Khusus rute yang hanya boleh dipanggil bot (mis. reset kata sandi): wajib x-api-key = BOT_API_KEY.
 * Token login dashboard tidak berlaku di sini. Kalau BOT_API_KEY kosong, rute ini mati.
 */
function wajibKunciBot(req, res, next) {
  const kunciBot = process.env.BOT_API_KEY;
  const kirimKunci = req.get('x-api-key');
  if (!kunciBot || !kirimKunci || !sama(kirimKunci, kunciBot)) {
    return res.status(401).json({ status: 'error', message: 'Kunci bot tidak valid.' });
  }
  return next();
}

module.exports = { wajibMasuk, wajibKunciBot };
