import assert from 'node:assert/strict'
import test from 'node:test'
import { createMessageHandler, SenderRateLimiter } from '../src/handler.js'

const baseConfig = {
  allowedNumbers: new Set(['628111111111']),
  rateLimitPerMin: 2,
}

function makeFakeApi() {
  const calls = []
  return {
    calls,
    async parseChat(pesan) {
      calls.push(['parseChat', pesan])
      return {
        transaksi: [
          {
            pesan_asli: pesan,
            keterangan: 'Jual pouch 2',
            kategori: 'Penjualan',
            jenis: 'masuk',
            nominal: 1300000,
            status: 'tercatat',
          },
        ],
        balasan_wa: '1 transaksi tercatat: Jual pouch 2 (Rp1.300.000).',
      }
    },
    async saveBatch(rows) {
      calls.push(['saveBatch', rows.length])
      return rows
    },
    async getSummary() {
      return {
        bulan: '2026-11',
        periodeLabel: '1-9 November 2026',
        saldoKas: 21390000,
        pemasukan: 2400000,
        jumlahPenjualan: 3,
        pengeluaranBisnis: 5150000,
        danaTercampur: 620000,
        kategori: [{ nama: 'Bahan baku', nilai: 3000000 }],
      }
    },
    async getInsight() {
      return {
        periode: '2026-11',
        ringkasan: 'Saldo kas cukup aman.',
        saran: ['Pisahkan uang pribadi dan usaha.'],
        peringatan: ['Dana tercampur Rp620.000.'],
      }
    },
    async getExcelFile() {
      return {
        filename: 'Laporan_JoECraft_20261209.xlsx',
        dataUri: 'data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,UEs=',
      }
    },
    async getSheetsStatus() {
      return { configured: true, spreadsheet_url: 'https://docs.google.com/spreadsheets/d/test' }
    },
  }
}

test('ignores group messages and blocks unauthorized senders', async () => {
  const handle = createMessageHandler({ config: baseConfig, apiClient: makeFakeApi() })

  const grp = await handle({ isGroupMsg: true, type: 'chat', from: '628111111111@c.us', body: 'jual 100rb' })
  assert.equal(grp.action, 'ignore')

  const unauth = await handle({ isGroupMsg: false, type: 'chat', from: '628999999999@c.us', body: 'jual 100rb' })
  assert.equal(unauth.action, 'blocked')
})

test('parses transaction chat, saves batch, and enforces rate limit', async () => {
  const api = makeFakeApi()
  const handle = createMessageHandler({
    config: baseConfig,
    apiClient: api,
    rateLimiter: new SenderRateLimiter(2),
  })

  const r1 = await handle({ isGroupMsg: false, type: 'chat', from: '628111111111@c.us', body: 'jual pouch 2 tunai 1jt3' })
  assert.equal(r1.action, 'reply_text')
  assert.match(r1.text, /Rp1\.300\.000/)
  assert.match(r1.text, /Tersimpan ke database: 1 baris/)

  const r2 = await handle({ isGroupMsg: false, type: 'chat', from: '628111111111@c.us', body: '/rekap' })
  assert.equal(r2.action, 'reply_text')
  assert.match(r2.text, /Rekap Jo-E Craft/)

  // Pesan ke-3 dalam 1 menit kena rate limit
  const r3 = await handle({ isGroupMsg: false, type: 'chat', from: '628111111111@c.us', body: '/rekap' })
  assert.equal(r3.action, 'reply_text')
  assert.match(r3.text, /Terlalu banyak pesan/)
})

test('supports /excel, /insight, and /sheet commands', async () => {
  const handle = createMessageHandler({
    config: { ...baseConfig, rateLimitPerMin: 10 },
    apiClient: makeFakeApi(),
  })

  const xl = await handle({ isGroupMsg: false, type: 'chat', from: '628111111111@c.us', body: '/excel' })
  assert.equal(xl.action, 'reply_file')
  assert.match(xl.filename, /\.xlsx$/)

  const ins = await handle({ isGroupMsg: false, type: 'chat', from: '628111111111@c.us', body: '/insight' })
  assert.equal(ins.action, 'reply_text')
  assert.match(ins.text, /Insight Keuangan/)

  const sh = await handle({ isGroupMsg: false, type: 'chat', from: '628111111111@c.us', body: '/sheet' })
  assert.equal(sh.action, 'reply_text')
  assert.match(sh.text, /docs\.google\.com/)
})

test('pesan tanpa nominal dibalas tetapi tidak disimpan ke database', async () => {
  const { createMessageHandler } = await import('../src/handler.js')
  const calls = []
  const apiClient = {
    async parseChat(pesan) {
      return {
        transaksi: [{ pesan_asli: pesan, jenis: 'keluar', kategori: 'Lainnya', nominal: 0, status: 'perlu_dicek' }],
        balasan_wa: 'Perlu konfirmasi: ...',
      }
    },
    async saveBatch(rows) {
      calls.push(rows.length)
      return rows
    },
  }
  const handle = createMessageHandler({ config: { allowedNumbers: new Set(), rateLimitPerMin: 15 }, apiClient })
  const hasil = await handle({ from: '6281@c.us', type: 'chat', isGroupMsg: false, fromMe: false, body: 'halo' })
  assert.equal(hasil.action, 'reply_text')
  assert.match(hasil.text, /belum dicatat karena nominalnya tidak terbaca/)
  assert.equal(calls.length, 0)
})

test('baris perlu dicek disimpan dan pengirim diarahkan ke dashboard', async () => {
  const { createMessageHandler } = await import('../src/handler.js')
  const apiClient = {
    async parseChat(pesan) {
      return {
        transaksi: [{ pesan_asli: pesan, jenis: 'keluar', kategori: 'Bahan baku', nominal: 320, status: 'perlu_dicek' }],
        balasan_wa: 'Perlu konfirmasi: ...',
      }
    },
    async saveBatch(rows) {
      return rows
    },
  }
  const handle = createMessageHandler({ config: { allowedNumbers: new Set(), rateLimitPerMin: 15 }, apiClient })
  const hasil = await handle({ from: '6281@c.us', type: 'chat', isGroupMsg: false, fromMe: false, body: 'beli pewarna 320' })
  assert.match(hasil.text, /Tersimpan ke database: 1 baris/)
  assert.match(hasil.text, /Riwayat, tombol Periksa/)
})

test('/lupapassword membalas kata sandi sementara dari backend', async () => {
  const api = { async resetPassword() { return { email: 'owner@contoh.com', passwordSementara: 'Abc234xyz567' } } }
  const handle = createMessageHandler({ config: baseConfig, apiClient: api })
  const out = await handle({ from: '628111111111@c.us', body: '/lupapassword', type: 'chat' })
  assert.equal(out.action, 'reply_text')
  assert.match(out.text, /Abc234xyz567/)
  assert.match(out.text, /owner@contoh\.com/)
})

test('/lupa gagal -> pesan galat, bukan crash', async () => {
  const api = { async resetPassword() { throw new Error('OWNER_EMAIL belum diisi') } }
  const handle = createMessageHandler({ config: baseConfig, apiClient: api })
  const out = await handle({ from: '628111111111@c.us', body: '/lupa', type: 'chat' })
  assert.match(out.text, /belum bisa direset: OWNER_EMAIL belum diisi/)
})

test('/lupapassword dari nomor di luar daftar izin diblokir', async () => {
  const api = { async resetPassword() { throw new Error('tidak boleh dipanggil') } }
  const handle = createMessageHandler({ config: baseConfig, apiClient: api })
  const out = await handle({ from: '629999999999@c.us', body: '/lupapassword', type: 'chat' })
  assert.equal(out.action, 'blocked')
})
