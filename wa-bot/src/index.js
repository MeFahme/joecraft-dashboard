import { create } from '@open-wa/wa-automate'
import pengaturanBrowser from '@open-wa/wa-automate/dist/config/puppeteer.config.js'
import { JoECraftApiClient } from './apiClient.js'
import { loadConfig, normalizePhone } from './config.js'
import { createMessageHandler } from './handler.js'

const config = loadConfig()
const apiClient = new JoECraftApiClient(config)
const handleMessage = createMessageHandler({ config, apiClient })

async function start() {
  console.log('Menyalakan OpenWA Bot Jo-E Craft...')
  console.log(`• AI Service : ${config.aiServiceUrl}`)
  console.log(`• Backend DB : ${config.backendUrl}`)
  console.log(
    `• Allowlist  : ${config.allowedNumbers.size ? [...config.allowedNumbers].join(', ') : 'Semua chat pribadi (mode dev lokal)'}`,
  )
  console.log('Scan QR Code di terminal menggunakan WhatsApp nomor bot (+62 821-8972-3884)...\n')

  // Opsi customUserAgent milik OpenWA hanya berlaku di mode Docker, jadi penanda bawaan library diganti langsung.
  pengaturanBrowser.useragent = config.userAgent

  const client = await create({
    sessionId: config.sessionId,
    multiDevice: true,
    useChrome: config.useChrome,
    ...(config.chromePath ? { executablePath: config.chromePath } : {}),
    authTimeout: 120,
    blockCrashLogs: true,
    disableSpins: true,
    headless: config.headless,
    killProcessOnBrowserClose: false,
    logConsole: false,
    popup: false,
    qrLogSkip: false,
    qrTimeout: 0,
    cacheEnabled: false,
    sessionDataPath: './session',
    // Argumen ini hanya diperlukan di Linux/Docker. Di Windows, library memperingatkan bahwa argumen ini bisa mengganggu sesi.
    ...(process.platform === 'linux' ? { chromiumArgs: ['--no-sandbox', '--disable-setuid-sandbox'] } : {}),
  })

  console.log('OpenWA Bot Jo-E Craft aktif dan siap menerima pesan!')

  client.onMessage(async (message) => {
    // Log diagnostik (isi pesan tidak dicetak). Berguna bila bot terlihat diam.
    console.log(
      `[WA] pesan masuk dari=${message.from} tipe=${message.type} grup=${Boolean(message.isGroupMsg)} dariAkunBot=${Boolean(message.fromMe)}`,
    )
    try {
      const result = await handleMessage(message)
      if (result.action === 'blocked') {
        console.log(
          `[WA] diblokir: nomor "${normalizePhone(message.from)}" tidak ada di WA_ALLOWED_NUMBERS. ` +
            'Jika angka ini berbeda dari nomor HP Anda, WhatsApp memakai ID internal; salin angka ini ke WA_ALLOWED_NUMBERS.',
        )
      } else {
        console.log(`[WA] aksi=${result.action}`)
      }
      if (result.action === 'reply_text') {
        await client.sendText(message.from, result.text)
      } else if (result.action === 'reply_file') {
        await client.sendFile(message.from, result.dataUri, result.filename, result.caption)
      }
    } catch (err) {
      console.error('Error memproses pesan WA:', err.message)
      try {
        await client.sendText(
          message.from,
          'Maaf Bu, sistem sedang sibuk atau belum terhubung ke server AI. Coba kirim ulang sebentar lagi ya.',
        )
      } catch {
        // Abaikan jika gagal kirim balasan error
      }
    }
  })
}

start().catch((err) => {
  console.error('Gagal menjalankan OpenWA:', err)
  process.exit(1)
})
