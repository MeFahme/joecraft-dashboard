import 'dotenv/config'
import fs from 'node:fs'

export function normalizePhone(raw) {
  return String(raw || '')
    .replace(/@c\.us$/i, '')
    .replace(/\D/g, '')
}

function detectChromePath(explicitPath) {
  if (explicitPath && fs.existsSync(explicitPath)) return explicitPath
  const candidates = [
    // Chrome yang dipasang hanya untuk satu akun Windows ada di AppData, bukan di Program Files.
    process.env.LOCALAPPDATA && `${process.env.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe`,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ]
  return candidates.filter(Boolean).find((p) => fs.existsSync(p)) || undefined
}

// OpenWA 4.76 memakai penanda browser bawaan "Chrome/104", sehingga WhatsApp Web menampilkan "Perbarui Chrome".
// Penanda ini menyamar sebagai Chrome yang lebih baru. Ubah lewat WA_USER_AGENT bila perlu.
const USER_AGENT_BAWAAN =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'

export function loadConfig(env = process.env) {
  const allowedRaw = String(env.WA_ALLOWED_NUMBERS || '').trim()
  const allowedNumbers = new Set(
    allowedRaw
      .split(',')
      .map(normalizePhone)
      .filter(Boolean),
  )

  return {
    sessionId: env.WA_SESSION_ID || 'joecraft-bot',
    headless: String(env.WA_HEADLESS ?? 'false').toLowerCase() === 'true',
    useChrome: String(env.WA_USE_CHROME ?? 'true').toLowerCase() !== 'false',
    chromePath: detectChromePath(env.WA_CHROME_PATH),
    allowedNumbers,
    rateLimitPerMin: Number(env.WA_RATE_LIMIT_PER_MIN || 15),
    aiServiceUrl: (env.AI_SERVICE_URL || 'http://127.0.0.1:8001').replace(/\/+$/, ''),
    aiServiceApiKey: env.AI_SERVICE_API_KEY || '',
    // Backend Express + PostgreSQL (yang juga dibaca dashboard). Kunci ini sama dengan BOT_API_KEY di backend/.env.
    userAgent: env.WA_USER_AGENT || USER_AGENT_BAWAAN,
    backendUrl: (env.BACKEND_URL || 'http://127.0.0.1:5000').replace(/\/+$/, ''),
    backendApiKey: env.BACKEND_API_KEY || '',
    // Opsional: tautan Google Sheets untuk perintah /sheet (sinkronisasi otomatis ke Sheets ditunda).
    sheetsUrl: env.GOOGLE_SHEETS_URL || '',
  }
}
