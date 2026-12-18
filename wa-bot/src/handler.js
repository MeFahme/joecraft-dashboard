import { normalizePhone } from './config.js'

function formatRp(val) {
  return 'Rp' + Number(val || 0).toLocaleString('id-ID')
}

export class SenderRateLimiter {
  constructor(maxPerMin = 15) {
    this.maxPerMin = maxPerMin
    this.hits = new Map()
  }

  allow(senderKey, nowMs = Date.now()) {
    const arr = (this.hits.get(senderKey) || []).filter((t) => nowMs - t < 60_000)
    if (arr.length >= this.maxPerMin) {
      this.hits.set(senderKey, arr)
      return false
    }
    arr.push(nowMs)
    this.hits.set(senderKey, arr)
    return true
  }
}

export function createMessageHandler({ config, apiClient, rateLimiter }) {
  const limiter = rateLimiter || new SenderRateLimiter(config.rateLimitPerMin)

  return async function handleMessage(message) {
    // 1. Abaikan grup, broadcast status, pesan dari bot sendiri, atau non-teks
    if (
      !message ||
      message.isGroupMsg ||
      message.fromMe ||
      message.from === 'status@broadcast' ||
      message.type !== 'chat'
    ) {
      return { action: 'ignore' }
    }

    const body = String(message.body || '').trim()
    if (!body) return { action: 'ignore' }

    // 2. Cek allowlist pengirim (jika dikonfigurasi)
    const senderDigits = normalizePhone(message.from)
    if (config.allowedNumbers.size > 0 && !config.allowedNumbers.has(senderDigits)) {
      return { action: 'blocked', reason: 'not_in_allowlist' }
    }

    // 3. Rate limit per pengirim
    if (!limiter.allow(senderDigits)) {
      return {
        action: 'reply_text',
        text: 'Terlalu banyak pesan dalam 1 menit. Tunggu sebentar lalu kirim lagi ya Bu.',
      }
    }

    const cmd = body.toLowerCase().split(/\s+/)[0]

    if (cmd === '/help' || cmd === '/bantuan') {
      return {
        action: 'reply_text',
        text:
          'Halo! Kirim catatan transaksi seperti biasa, contoh:\n' +
          '• jual pouch ulap doyo 2 tunai 1jt3\n' +
          '• pake uang pribadi beli pewarna 320rb\n\n' +
          'Perintah cepat:\n' +
          '• /rekap — ringkasan kas bulan ini\n' +
          '• /insight — saran keuangan AI\n' +
          '• /excel — kirim file Excel (.xlsx) rapi\n' +
          '• /sheet — link Google Sheets\n' +
          '• /lupapassword — buat kata sandi sementara untuk masuk dashboard',
      }
    }

    if (cmd === '/lupapassword' || cmd === '/lupa' || cmd === '/resetpassword' || cmd === '/reset') {
      try {
        const r = await apiClient.resetPassword()
        return {
          action: 'reply_text',
          text:
            `Kata sandi sementara untuk dashboard:\n\n${r.passwordSementara}\n\n` +
            `Email masuk: ${r.email}\n` +
            'Setelah berhasil masuk, segera ganti di menu Pengaturan. Hapus pesan ini dari chat setelah dipakai.',
        }
      } catch (err) {
        return { action: 'reply_text', text: `Kata sandi belum bisa direset: ${err.message}` }
      }
    }

    if (cmd === '/rekap' || cmd === '/ringkasan') {
      const s = await apiClient.getSummary()
      return {
        action: 'reply_text',
        text:
          `Rekap Jo-E Craft (${s.periodeLabel || s.bulan}):\n` +
          `• Saldo kas bisnis: ${formatRp(s.saldoKas)}\n` +
          `• Pemasukan: ${formatRp(s.pemasukan)} (${s.jumlahPenjualan} penjualan)\n` +
          `• Pengeluaran bisnis: ${formatRp(s.pengeluaranBisnis)}\n` +
          `• Dana tercampur: ${formatRp(s.danaTercampur)}`,
      }
    }

    if (cmd === '/insight' || cmd === '/saran') {
      const s = await apiClient.getSummary()
      const ins = await apiClient.getInsight(s)
      const lines = [
        `Insight Keuangan Jo-E Craft (${ins.periode}):`,
        ins.ringkasan,
        '',
        'Saran:',
        ...(ins.saran || []).map((x, i) => `${i + 1}. ${x}`),
      ]
      if (ins.peringatan?.length) {
        lines.push('', 'Perhatian:', ...ins.peringatan.map((p) => `• ${p}`))
      }
      return { action: 'reply_text', text: lines.join('\n') }
    }

    if (cmd === '/excel' || cmd === '/laporan') {
      const file = await apiClient.getExcelFile()
      return {
        action: 'reply_file',
        dataUri: file.dataUri,
        filename: file.filename,
        caption: 'Berikut laporan Excel (.xlsx) Jo-E Craft (Sheet Transaksi & Ringkasan).',
      }
    }

    if (cmd === '/sheet' || cmd === '/sheets') {
      const st = await apiClient.getSheetsStatus()
      if (st.spreadsheet_url) {
        return {
          action: 'reply_text',
          text: `Link Google Sheets Jo-E Craft:\n${st.spreadsheet_url}`,
        }
      }
      return {
        action: 'reply_text',
        text: 'Google Sheets belum dihubungkan di server lokal. Ketik /excel untuk mengunduh file .xlsx rapi.',
      }
    }

    // 4. Default: kirim chat transaksi ke ai-service -> simpan ke backend DB
    const parsed = await apiClient.parseChat(body)

    // Pesan tanpa nominal terbaca (mis. "halo", "bayar tadi") tidak disimpan: tidak ada yang bisa diperiksa
    // pemilik, dan hanya mengotori Riwayat. Bot tetap membalas supaya pengirim tahu catatannya belum masuk.
    const hasil = parsed.transaksi || []
    const bisaDisimpan = hasil.filter((t) => Number(t.nominal) > 0)
    if (hasil.length > 0 && bisaDisimpan.length === 0) {
      return {
        action: 'reply_text',
        text:
          'Pesan ini belum dicatat karena nominalnya tidak terbaca. ' +
          'Kirim ulang lengkap dengan nominal, contoh: jual pouch ulap doyo 2 tunai 1jt3.',
      }
    }

    let savedNote = ''
    try {
      if (bisaDisimpan.length) {
        const savedRows = await apiClient.saveBatch(bisaDisimpan)
        savedNote = `\n(Tersimpan ke database: ${savedRows.length} baris)`
        if (savedRows.some((r) => r.status === 'perlu_dicek')) {
          savedNote += '\nCatatan yang perlu dicek sudah disimpan. Perbaiki di dashboard, menu Riwayat, tombol Periksa.'
        }
      }
    } catch (err) {
      savedNote = `\n(Catatan: hasil terbaca AI, namun belum tersimpan ke DB: ${err.message})`
    }

    return {
      action: 'reply_text',
      text: `${parsed.balasan_wa}${savedNote}`,
    }
  }
}
