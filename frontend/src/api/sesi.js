// Penyimpanan sesi login (email dan token) di browser.
// "Ingat saya" memakai localStorage (tetap ada setelah browser ditutup);
// tanpa itu memakai sessionStorage (hilang saat tab ditutup).
// Kalau penyimpanan diblokir, sesi hanya diingat selama halaman terbuka.
const K_EMAIL = 'jc_pengguna'
const K_TOKEN = 'jc_token'

let cadangan = null

export function bacaSesi() {
  try {
    for (const simpanan of [localStorage, sessionStorage]) {
      const email = simpanan.getItem(K_EMAIL)
      if (email) return { email, token: simpanan.getItem(K_TOKEN) }
    }
  } catch {
    // Penyimpanan diblokir: pakai cadangan di memori.
  }
  return cadangan
}

export function hapusSesi() {
  cadangan = null
  try {
    for (const simpanan of [localStorage, sessionStorage]) {
      simpanan.removeItem(K_EMAIL)
      simpanan.removeItem(K_TOKEN)
    }
  } catch {
    // Abaikan.
  }
}

export function simpanSesi({ email, token }, ingat) {
  hapusSesi()
  cadangan = { email, token: token ?? null }
  try {
    const simpanan = ingat ? localStorage : sessionStorage
    simpanan.setItem(K_EMAIL, email)
    if (token) simpanan.setItem(K_TOKEN, token)
  } catch {
    // Tetap jalan lewat cadangan di memori.
  }
}

export const bacaToken = () => bacaSesi()?.token ?? null
