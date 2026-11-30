// Lapisan data. Dua mode, dipilih lewat VITE_API_URL:
//   - Diisi (mis. http://localhost:5000/api): data diambil dari backend (/summary, /transactions, /forecast).
//   - Kosong: memakai data contoh di src/data/contoh.js, tanpa backend.
// Halaman-halaman tidak perlu tahu mode yang dipakai.
//
// Khusus mode data contoh, kondisi khusus bisa dicoba dengan menambah di alamat:
//   ?simulasi=memuat   tampilan sedang memuat (lama)
//   ?simulasi=error    tampilan gagal dimuat
//   ?simulasi=kosong   tampilan data kosong
//   ?simulasi=normal   kembali normal
// Pilihannya diingat selama tab terbuka.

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
export const BULAN_PILIHAN = daftarBulan(PAKAI_DATA_CONTOH ? konfigurasi.tanggal_acuan : hariIniWITA())

/** Dipanggil saat backend menolak token (sesi habis atau tidak sah): hapus sesi dan beri tahu aplikasi. */
export const PERISTIWA_SESI_HABIS = 'jc-sesi-habis'

/** Panggilan ke backend. Gagal (jaringan, status bukan 2xx, atau status error) menjadi Error. */
async function panggil(jalur, opsi = {}) {
  const token = bacaToken()
  const respons = await fetch(`${API_URL}${jalur}`, {
    ...opsi,
    headers: { ...(opsi.body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  })
  let isi = null
  try {
    isi = await respons.json()
  } catch {
    // isi bukan JSON, ditangani di bawah
  }
  if (!respons.ok || !isi || isi.status !== 'success') {
    // 401 dari rute selain /login berarti sesi habis. Di /login artinya email atau kata sandi salah.
    if (respons.status === 401 && jalur !== '/login') {
      hapusSesi()
      window.dispatchEvent(new Event(PERISTIWA_SESI_HABIS))
    }
    throw new Error(isi?.message ?? `Backend menjawab ${respons.status}`)
  }
  return isi.data
}

const ambil = (jalur) => panggil(jalur)

/**
 * Masuk. Mode backend: memeriksa email dan kata sandi ke /login, mengembalikan { email, nama, token }.
 * Mode data contoh: email apa pun diterima, tanpa token.
 */
export async function login(email, sandi) {
  if (PAKAI_DATA_CONTOH) return { email, nama: '', token: null }
  return panggil('/login', { method: 'POST', body: JSON.stringify({ email, password: sandi }) })
}

/** Ganti kata sandi pengguna yang sedang masuk. Hanya bisa dengan backend. */
export async function gantiSandi(passwordLama, passwordBaru) {
  if (PAKAI_DATA_CONTOH) throw new Error('Mode data contoh tidak tersambung ke backend, kata sandi tidak diubah.')
  await panggil('/password', { method: 'PUT', body: JSON.stringify({ passwordLama, passwordBaru }) })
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

/** Perkiraan bulan depan. Mengembalikan null kalau belum ada. */
export const getPrediksi = () =>
  PAKAI_DATA_CONTOH
    ? jalankan((simulasi) => {
        if (simulasi === 'kosong') return null
        const bulanBerjalan = hitungRingkasan(transaksi, konfigurasi, konfigurasi.tanggal_acuan.slice(0, 7))
        return { ...prediksi, berjalan: bulanBerjalan.pengeluaranBisnis }
      })
    : ambil('/forecast')
