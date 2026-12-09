/**
 * HTTP Client untuk menghubungkan OpenWA ke:
 * 1) ai-service (FastAPI): /ai/parse-chat & /ai/insight dengan header X-API-Key
 * 2) backend (Flask): /api/auth/login, /api/transaksi/batch, /api/summary, /api/export.xlsx, /api/sheets/status
 */

export class JoECraftApiClient {
  constructor(config) {
    this.config = config
    this.sessionCookie = null
  }

  async _ensureBackendAuth() {
    if (this.sessionCookie) return
    const res = await fetch(`${this.config.backendUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: this.config.backendEmail,
        password: this.config.backendPassword,
        remember: true,
      }),
    })
    if (!res.ok) {
      throw new Error(`Gagal login ke backend (${res.status}). Pastikan backend Flask berjalan.`)
    }
    const setCookie = res.headers.get('set-cookie')
    if (setCookie) {
      this.sessionCookie = setCookie.split(';')[0]
    }
  }

  async _backendFetch(path, options = {}, retried = false) {
    await this._ensureBackendAuth()
    const headers = {
      ...(options.headers || {}),
      ...(this.sessionCookie ? { Cookie: this.sessionCookie } : {}),
    }
    const res = await fetch(`${this.config.backendUrl}${path}`, { ...options, headers })
    if (res.status === 401 && !retried) {
      this.sessionCookie = null
      return this._backendFetch(path, options, true)
    }
    return res
  }

  async parseChat(pesan) {
    const res = await fetch(`${this.config.aiServiceUrl}/ai/parse-chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': this.config.aiServiceApiKey,
      },
      body: JSON.stringify({ pesan, sender_role: 'owner' }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(data.detail || `ai-service error (${res.status})`)
    }
    return data
  }

  async saveBatch(transaksi) {
    const res = await this._backendFetch('/api/transaksi/batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transaksi, sumber: 'whatsapp' }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(data.error || `Gagal menyimpan ke database (${res.status})`)
    }
    return data.rows || []
  }

  async getSummary() {
    const res = await this._backendFetch('/api/summary')
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(data.error || `Gagal memuat ringkasan (${res.status})`)
    }
    return data
  }

  async getInsight(summary) {
    const topKat = summary.kategori?.[0]?.nama || null
    const res = await fetch(`${this.config.aiServiceUrl}/ai/insight`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': this.config.aiServiceApiKey,
      },
      body: JSON.stringify({
        periode: summary.bulan,
        ringkasan_kas: {
          saldo_kas: summary.saldoKas,
          pemasukan: summary.pemasukan,
          pengeluaran_bisnis: summary.pengeluaranBisnis,
          dana_tercampur: summary.danaTercampur,
          kategori_terbesar: topKat,
        },
      }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(data.detail || `Gagal memuat insight AI (${res.status})`)
    }
    return data
  }

  async getExcelFile() {
    const res = await this._backendFetch('/api/export.xlsx')
    if (!res.ok) {
      throw new Error(`Gagal membuat file Excel (${res.status})`)
    }
    const buf = Buffer.from(await res.arrayBuffer())
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '')
    return {
      filename: `Laporan_JoECraft_${today}.xlsx`,
      dataUri: `data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,${buf.toString('base64')}`,
    }
  }

  async getSheetsStatus() {
    const res = await this._backendFetch('/api/sheets/status')
    if (!res.ok) return { configured: false, spreadsheet_url: null }
    return res.json()
  }
}
