// Lapisan data React <-> Backend Flask (/api/*).
// Tetap mendukung parameter URL ?simulasi=memuat|error|kosong|normal untuk uji tampilan.

export const PAKAI_DATA_CONTOH = false

const KUNCI_SIMULASI = 'jc_simulasi'

function bacaSimulasi() {
  const dariUrl = new URLSearchParams(window.location.search).get('simulasi')
  try {
    if (dariUrl === 'normal') sessionStorage.removeItem(KUNCI_SIMULASI)
    else if (dariUrl) sessionStorage.setItem(KUNCI_SIMULASI, dariUrl)
    return sessionStorage.getItem(KUNCI_SIMULASI)
  } catch {
    return dariUrl
  }
}

const tunggu = (ms) => new Promise((selesai) => setTimeout(selesai, ms))

async function requestJson(url, options = {}) {
  const res = await fetch(url, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Gagal memuat data (${res.status}).`)
  }
  return data
}

async function jalankan(fn) {
  const simulasi = bacaSimulasi()
  if (simulasi === 'memuat') await tunggu(10 * 60 * 1000)
  if (simulasi === 'error') throw new Error('Tidak bisa terhubung ke server backend.')
  return fn(simulasi)
}

export function buildFilterQuery(f = {}) {
  const params = new URLSearchParams()
  if (f.dari) params.set('dari', f.dari)
  if (f.sampai) params.set('sampai', f.sampai)
  if (f.kategori && f.kategori !== 'semua') params.set('kategori', f.kategori)
  if (f.uangDari && f.uangDari !== 'semua') params.set('uang_dari', f.uangDari)
  if (f.dipakaiUntuk && f.dipakaiUntuk !== 'semua') params.set('dipakai_untuk', f.dipakaiUntuk)
  if (f.status && f.status !== 'semua') params.set('status', f.status)
  if (f.q && f.q.trim()) params.set('q', f.q.trim())
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}

export const getBulanTersedia = () =>
  jalankan(async (simulasi) => {
    if (simulasi === 'kosong') return []
    const data = await requestJson('/api/months')
    return data.months ?? []
  })

export const getDashboard = (bulan) =>
  jalankan(async (simulasi) => {
    if (simulasi === 'kosong') {
      return {
        bulan: bulan || '',
        kosong: true,
        periodeLabel: '',
        diperbaruiLabel: '-',
        saldoKas: 0,
        pemasukan: 0,
        jumlahPenjualan: 0,
        pengeluaranBisnis: 0,
        danaTercampur: 0,
        mingguan: [],
        kategori: [],
        terbaru: [],
        pesanBot: [],
      }
    }
    const qs = bulan ? `?bulan=${encodeURIComponent(bulan)}` : ''
    return requestJson(`/api/summary${qs}`)
  })

export const getTransaksi = () =>
  jalankan(async (simulasi) => {
    if (simulasi === 'kosong') return []
    const data = await requestJson('/api/transaksi')
    return data.rows ?? []
  })

export const getPrediksi = () =>
  jalankan(async (simulasi) => {
    if (simulasi === 'kosong') return null
    const data = await requestJson('/api/forecast')
    return data.forecast ?? null
  })

export const prosesPesan = (pesan) =>
  requestJson('/api/proses', {
    method: 'POST',
    body: JSON.stringify({ pesan }),
  })

export const simulasiWhatsApp = (pesan) =>
  requestJson('/api/webhook/whatsapp/simulate', {
    method: 'POST',
    body: JSON.stringify({ pesan }),
  })

export const ubahTransaksi = (nomor, payload) =>
  requestJson(`/api/transaksi/${nomor}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })

export const getStatusSheets = () => requestJson('/api/sheets/status')

export const tarikRevisiSheets = () =>
  requestJson('/api/sheets/pull', { method: 'POST' })

export const dorongKeSheets = () =>
  requestJson('/api/sheets/push', { method: 'POST' })

export const urlExportExcel = (filter = {}) => `/api/export.xlsx${buildFilterQuery(filter)}`
