import assert from 'node:assert/strict'
import test from 'node:test'
import { JoECraftApiClient } from '../src/apiClient.js'

const config = {
  backendUrl: 'http://backend.test',
  backendApiKey: 'kunci-uji-kunci-uji-kunci-uji',
  aiServiceUrl: 'http://ai.test',
  aiServiceApiKey: 'ai-key',
  sheetsUrl: '',
}

function withFetch(handler, fn) {
  const asli = globalThis.fetch
  const panggilan = []
  globalThis.fetch = async (url, opts = {}) => {
    panggilan.push({ url: String(url), opts })
    return handler(String(url), opts)
  }
  return fn(panggilan).finally(() => {
    globalThis.fetch = asli
  })
}

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } })

test('saveBatch memakai /api/v1/transactions/batch dengan header x-api-key', async () => {
  await withFetch(
    () => json({ status: 'success', data: [{ nomor: 1 }, { nomor: 2 }] }, 201),
    async (panggilan) => {
      const rows = await new JoECraftApiClient(config).saveBatch([{ pesan_asli: 'a' }, { pesan_asli: 'b' }])
      assert.equal(rows.length, 2)
      assert.equal(panggilan[0].url, 'http://backend.test/api/v1/transactions/batch')
      assert.equal(panggilan[0].opts.headers['x-api-key'], config.backendApiKey)
      assert.deepEqual(JSON.parse(panggilan[0].opts.body), { transaksi: [{ pesan_asli: 'a' }, { pesan_asli: 'b' }] })
    },
  )
})

test('getSummary meminta bulan terkini dan membuka pembungkus data', async () => {
  await withFetch(
    () => json({ status: 'success', data: { bulan: '2026-12', saldoKas: 100 } }),
    async (panggilan) => {
      const s = await new JoECraftApiClient(config).getSummary()
      assert.equal(s.saldoKas, 100)
      assert.equal(panggilan[0].url, 'http://backend.test/api/v1/summary?bulan=terkini')
    },
  )
})

test('pesan galat jelas bila kunci kosong, ditolak, atau backend mati', async () => {
  await assert.rejects(new JoECraftApiClient({ ...config, backendApiKey: '' }).getSummary(), /BACKEND_API_KEY belum diisi/)

  await withFetch(
    () => json({ status: 'error' }, 401),
    async () => {
      await assert.rejects(new JoECraftApiClient(config).getSummary(), /menolak kunci bot/)
    },
  )

  await withFetch(
    () => {
      throw new TypeError('fetch failed')
    },
    async () => {
      await assert.rejects(new JoECraftApiClient(config).getSummary(), /Backend tidak bisa dihubungi/)
    },
  )
})

test('getExcelFile mengembalikan data URI xlsx', async () => {
  await withFetch(
    () => new Response(Buffer.from('PK'), { status: 200 }),
    async (panggilan) => {
      const f = await new JoECraftApiClient(config).getExcelFile()
      assert.match(f.filename, /^Laporan_JoECraft_\d{8}\.xlsx$/)
      assert.ok(f.dataUri.startsWith('data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,'))
      assert.equal(panggilan[0].url, 'http://backend.test/api/v1/export.xlsx?bulan=terkini')
    },
  )
})

test('getSheetsStatus memakai GOOGLE_SHEETS_URL bila diisi', async () => {
  const kosong = await new JoECraftApiClient(config).getSheetsStatus()
  assert.equal(kosong.spreadsheet_url, null)
  const isi = await new JoECraftApiClient({ ...config, sheetsUrl: 'https://docs.google.com/x' }).getSheetsStatus()
  assert.equal(isi.spreadsheet_url, 'https://docs.google.com/x')
})
