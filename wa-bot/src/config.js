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
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ]
  return candidates.find((p) => fs.existsSync(p)) || undefined
}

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
    backendUrl: (env.BACKEND_URL || 'http://127.0.0.1:8000').replace(/\/+$/, ''),
    backendEmail: env.BACKEND_LOGIN_EMAIL || 'owner@joecraft.id',
    backendPassword: env.BACKEND_LOGIN_PASSWORD || 'joecraft123',
  }
}
