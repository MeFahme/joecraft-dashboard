// Lapisan data. Dua mode, dipilih lewat VITE_API_URL:
//   - Diisi (mis. http://localhost:5000/api/v1): data diambil dari backend (/summary, /transactions, /forecast).
//   - Kosong: memakai data contoh di src/data/contoh.js, tanpa backend.
// Halaman-halaman tidak perlu tahu mode yang dipakai.
//
// Khusus mode data contoh, kondisi khusus bisa dicoba dengan menambah di alamat:
//   ?simulasi=memuat   tampilan sedang memuat (lama)
//   ?simulasi=error    tampilan gagal dimuat
//   ?simulasi=kosong   tampilan data kosong
//   ?simulasi=normal   kembali normal
// Pilihannya diingat selama tab terbuka.

import axios from 'axios'
import { bacaToken, hapusSesi } from './sesi'
import { konfigurasi, prediksi, transaksi } from '../data/contoh'
import { hitungRingkasan, urutkanTerbaru } from './hitung'

const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')

export const PAKAI_DATA_CONTOH = !API_URL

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

async function jalankan(fn) {
  const simulasi = bacaSimulasi()
  await tunggu(simulasi === 'memuat' ? 10 * 60 * 1000 : 400)
  if (simulasi === 'error') throw new Error('Tidak bisa terhubung ke server')
  return fn(simulasi)
}

/** Tanggal hari ini di WITA (YYYY-MM-DD). */
const hariIniWITA = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Makassar' })

/** Enam bulan terakhir, terbaru dulu. Data contoh berhenti di tanggal acuannya. */
function daftarBulan(acuan) {
  let [t, b] = acuan.slice(0, 7).split('-').map(Number)
  const hasil = []
  for (let i = 0; i < 6; i++) {
    hasil.push(`${t}-${String(b).padStart(2, '0')}`)
    b -= 1
    if (b === 0) {
      b = 12
      t -= 1
    }
  }
  return hasil
}

/** Bulan yang bisa dipilih di Dashboard. */
// VITE_TANGGAL_ACUAN (YYYY-MM-DD) hanya untuk demo dengan data mockup, samakan dengan TANGGAL_ACUAN di backend.
const ACUAN_DEMO = /^\d{4}-\d{2}-\d{2}$/.test(import.meta.env.VITE_TANGGAL_ACUAN ?? '') ? import.meta.env.VITE_TANGGAL_ACUAN : null
export const BULAN_PILIHAN = daftarBulan(PAKAI_DATA_CONTOH ? konfigurasi.tanggal_acuan : (ACUAN_DEMO ?? hariIniWITA()))

/** Dipanggil saat backend menolak token (sesi habis atau tidak sah): hapus sesi dan beri tahu aplikasi. */
export const PERISTIWA_SESI_HABIS = 'jc-sesi-habis'

/** Klien HTTP untuk backend. Token login dilampirkan otomatis. */
const klien = axios.create({ baseURL: API_URL, timeout: 15000 })

klien.interceptors.request.use((konfig) => {
  const token = bacaToken()
  if (token) konfig.headers.Authorization = `Bearer ${token}`
  return konfig
})

klien.interceptors.response.use(
  (respons) => respons,
  (galat) => {
    // 401 dari rute selain /login berarti sesi habis. Di /login artinya email atau kata sandi salah.
    if (galat.response?.status === 401 && !galat.config?.url?.endsWith('/login')) {
      hapusSesi()
      window.dispatchEvent(new Event(PERISTIWA_SESI_HABIS))
    }
    return Promise.reject(galat)
  },
)

/** Pesan galat yang bisa langsung ditampilkan ke pengguna. */
function pesanGalat(galat) {
  if (!axios.isAxiosError(galat)) return galat.message
  if (galat.response) return galat.response.data?.message ?? `Backend menjawab ${galat.response.status}`
  if (galat.code === 'ECONNABORTED') return 'Server terlalu lama menjawab. Coba lagi dalam beberapa saat.'
  return 'Tidak bisa terhubung ke server. Coba lagi dalam beberapa saat.'
}

/** Panggilan ke backend. Gagal (jaringan, status bukan 2xx, atau status error) menjadi Error. */
async function panggil(jalur, { method = 'get', data } = {}) {
  try {
    const { data: isi } = await klien.request({ url: jalur, method, data })
    if (isi?.status !== 'success') throw new Error(isi?.message ?? 'Jawaban backend tidak dikenali')
    return isi.data
  } catch (galat) {
    throw new Error(pesanGalat(galat), { cause: galat })
  }
}

const ambil = (jalur) => panggil(jalur)

/**
 * Masuk. Mode backend: memeriksa email dan kata sandi ke /login, mengembalikan { email, nama, token }.
 * Mode data contoh: email apa pun diterima, tanpa token.
 */
export async function login(email, sandi) {
  if (PAKAI_DATA_CONTOH) return { email, nama: '', token: null }
  return panggil('/login', { method: 'post', data: { email, password: sandi } })
}

/** Ganti kata sandi pengguna yang sedang masuk. Hanya bisa dengan backend. */
export async function gantiSandi(passwordLama, passwordBaru) {
  if (PAKAI_DATA_CONTOH) throw new Error('Mode data contoh tidak tersambung ke backend, kata sandi tidak diubah.')
  await panggil('/password', { method: 'put', data: { passwordLama, passwordBaru } })
}

/** Ringkasan satu bulan untuk Dashboard. */
export const getDashboard = (bulan) =>
  PAKAI_DATA_CONTOH
    ? jalankan((simulasi) => hitungRingkasan(simulasi === 'kosong' ? [] : transaksi, konfigurasi, bulan))
    : ambil(`/summary?bulan=${encodeURIComponent(bulan)}`)

/** Semua transaksi, terbaru di atas. Penyaringan dan halaman dikerjakan di frontend. */
export const getTransaksi = () =>
  PAKAI_DATA_CONTOH
    ? jalankan((simulasi) => (simulasi === 'kosong' ? [] : urutkanTerbaru(transaksi)))
    : ambil('/transactions')

/** Ubah sebagian isi transaksi (status, nominal, kategori, dll). Hanya bisa dengan backend. */
export async function ubahTransaksi(nomor, perubahan) {
  if (PAKAI_DATA_CONTOH) throw new Error('Mode data contoh tidak tersambung ke backend, perubahan tidak disimpan.')
  await panggil(`/transactions/${nomor}`, { method: 'put', data: perubahan })
}

/** Hapus transaksi secara permanen. Hanya bisa dengan backend. */
export async function hapusTransaksi(nomor) {
  if (PAKAI_DATA_CONTOH) throw new Error('Mode data contoh tidak tersambung ke backend, transaksi tidak dihapus.')
  await panggil(`/transactions/${nomor}`, { method: 'delete' })
}

/**
 * Saran keuangan dari layanan AI untuk satu bulan. Mengembalikan null kalau tidak tersedia
 * (layanan AI belum disambungkan, mati, atau mode data contoh); kartunya lalu disembunyikan.
 */
export const getInsight = (bulan) =>
  PAKAI_DATA_CONTOH ? Promise.resolve(null) : ambil(`/insight?bulan=${encodeURIComponent(bulan)}`)

/** Perkiraan bulan depan. Mengembalikan null kalau belum ada. */
export const getPrediksi = () =>
  PAKAI_DATA_CONTOH
    ? jalankan((simulasi) => {
        if (simulasi === 'kosong') return null
        const bulanBerjalan = hitungRingkasan(transaksi, konfigurasi, konfigurasi.tanggal_acuan.slice(0, 7))
        return { ...prediksi, berjalan: bulanBerjalan.pengeluaranBisnis }
      })
    : ambil('/forecast')
