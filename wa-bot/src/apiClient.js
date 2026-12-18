/**
 * HTTP Client untuk menghubungkan OpenWA ke:
 * 1) ai-service (FastAPI): /ai/parse-chat & /ai/insight dengan header X-API-Key
 * 2) backend Express + PostgreSQL (database yang sama dengan dashboard), dengan header x-api-key:
 *    POST /api/v1/transactions/batch, GET /api/v1/summary, GET /api/v1/export.xlsx
 */

export class JoECraftApiClient {
  constructor(config) {
    this.config = config
  }

  async _backendFetch(path, options = {}) {
    if (!this.config.backendApiKey) {
      throw new Error('BACKEND_API_KEY belum diisi di wa-bot/.env (samakan dengan BOT_API_KEY di backend/.env).')
    }
    let res
    try {
      res = await fetch(`${this.config.backendUrl}/api/v1${path}`, {
        ...options,
        headers: { ...(options.headers || {}), 'x-api-key': this.config.backendApiKey },
      })
    } catch {
      throw new Error(`Backend tidak bisa dihubungi di ${this.config.backendUrl}. Pastikan server Express menyala.`)
    }
    if (res.status === 401) {
      throw new Error('Backend menolak kunci bot (401). Samakan BACKEND_API_KEY dengan BOT_API_KEY di backend/.env.')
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
    const res = await this._backendFetch('/transactions/batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transaksi }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(data.message || `Gagal menyimpan ke database (${res.status})`)
    }
    return data.data || []
  }

  async getSummary() {
    const res = await this._backendFetch('/summary?bulan=terkini')
    const body = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(body.message || `Gagal memuat ringkasan (${res.status})`)
    }
    return body.data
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
    const res = await this._backendFetch('/export.xlsx?bulan=terkini')
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      throw new Error(body.message || `Gagal membuat file Excel (${res.status})`)
    }
    const buf = Buffer.from(await res.arrayBuffer())
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '')
    return {
      filename: `Laporan_JoECraft_${today}.xlsx`,
      dataUri: `data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,${buf.toString('base64')}`,
    }
  }

  async resetPassword() {
    const res = await this._backendFetch('/bot/reset-password', { method: 'POST' })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(body.message || `Gagal mereset kata sandi (${res.status})`)
    }
    return body.data
  }

  async getSheetsStatus() {
    return { configured: Boolean(this.config.sheetsUrl), spreadsheet_url: this.config.sheetsUrl || null }
  }
}
