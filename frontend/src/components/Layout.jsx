import { useEffect, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/konteks'

const MENU = [
  { ke: '/', label: 'Dashboard', ujung: true },
  { ke: '/riwayat', label: 'Riwayat' },
  { ke: '/estimasi', label: 'Estimasi bulan depan' },
  { ke: '/pengaturan', label: 'Pengaturan akun' },
]

const IKON_MENU = (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M4 7h16M4 12h16M4 17h16" />
  </svg>
)
const IKON_TUTUP = (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
)

// Layar lebar (md ke atas): menu tetap di kiri. Layar sempit: bilah atas dengan tombol menu,
// menu muncul sebagai laci dari kiri.
export default function Layout() {
  const { keluar } = useAuth()
  const navigate = useNavigate()
  const [terbuka, setTerbuka] = useState(false)

  const tutup = () => setTerbuka(false)

  const tekanKeluar = () => {
    tutup()
    keluar()
    navigate('/masuk')
  }

  // Tombol Esc menutup laci.
  useEffect(() => {
    if (!terbuka) return undefined
    const tekan = (e) => e.key === 'Escape' && setTerbuka(false)
    window.addEventListener('keydown', tekan)
    return () => window.removeEventListener('keydown', tekan)
  }, [terbuka])

  return (
    <div className="min-h-screen bg-latar md:flex">
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-garis bg-white px-4 py-2 md:hidden">
        <img src="/logo-joecraft.png" alt="Logo Jo-E Craft" className="block h-10 w-auto" />
        <button
          type="button"
          onClick={() => setTerbuka(true)}
          aria-label="Buka menu"
          aria-expanded={terbuka}
          aria-controls="menu-utama"
          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-teks hover:bg-latar"
        >
          {IKON_MENU}
        </button>
      </header>

      {terbuka && <div className="fixed inset-0 z-40 bg-black/40 md:hidden" onClick={tutup} aria-hidden="true" />}

      <nav
        id="menu-utama"
        aria-label="Menu utama"
        className={`fixed inset-y-0 left-0 z-50 flex w-[270px] shrink-0 flex-col gap-1.5 overflow-y-auto border-r border-garis bg-white px-[18px] py-6 transition-transform md:sticky md:top-0 md:z-auto md:h-screen md:w-[220px] md:translate-x-0 md:py-7 ${terbuka ? 'translate-x-0' : 'max-md:invisible max-md:-translate-x-full'}`}
      >
        <button
          type="button"
          onClick={tutup}
          aria-label="Tutup menu"
          className="-mt-1 mb-1 flex h-11 w-11 cursor-pointer items-center justify-center self-end rounded-lg text-teks hover:bg-latar md:hidden"
        >
          {IKON_TUTUP}
        </button>
        <div className="mb-6 flex justify-center">
          <img src="/logo-joecraft.png" alt="Logo Jo-E Craft" className="block h-auto w-[140px]" />
        </div>
        {MENU.map((m) => (
          <NavLink
            key={m.ke}
            to={m.ke}
            end={m.ujung}
            onClick={tutup}
            className={({ isActive }) =>
              `rounded-lg px-3.5 py-[11px] text-[15px] ${isActive ? 'bg-merek font-semibold text-white' : 'text-teks hover:bg-latar'}`
            }
          >
            {m.label}
          </NavLink>
        ))}
        <div className="mt-auto flex flex-col gap-3 border-t border-garis pt-4">
          <button
            type="button"
            onClick={tekanKeluar}
            className="cursor-pointer self-start rounded-lg px-3.5 py-2 text-left text-sm font-semibold text-merek hover:text-merek-tautan"
          >
            Keluar
          </button>
          <p className="m-0 text-[13px] leading-normal text-teks-redup">
            Catat transaksi lewat WhatsApp. Halaman ini hanya untuk melihat laporan.
          </p>
        </div>
      </nav>
      <main className="flex min-w-0 flex-1 flex-col gap-5 px-4 py-5 md:gap-[22px] md:px-9 md:py-7">
        <Outlet />
      </main>
    </div>
  )
}
