import { useState } from 'react'
import { gantiSandi } from '../api'
import { useAuth } from '../auth/konteks'
import { Kartu, Tombol } from '../components/dasar'

const KOTAK_ISI =
  'min-h-11 w-full max-w-[360px] rounded-lg border border-garis-tebal bg-white px-3.5 py-3 text-base text-teks placeholder:text-teks-mati'

export default function Pengaturan() {
  const { email } = useAuth()
  const [lama, setLama] = useState('')
  const [baru, setBaru] = useState('')
  const [ulang, setUlang] = useState('')
  const [pesan, setPesan] = useState(null) // { jenis: 'ok' | 'salah', teks }
  const [mengirim, setMengirim] = useState(false)

  const kirim = async (e) => {
    e.preventDefault()
    if (!lama || !baru) return setPesan({ jenis: 'salah', teks: 'Isi kata sandi lama dan kata sandi baru.' })
    if (baru.length < 8) return setPesan({ jenis: 'salah', teks: 'Kata sandi baru minimal 8 karakter.' })
    if (baru !== ulang) return setPesan({ jenis: 'salah', teks: 'Pengulangan kata sandi baru tidak sama.' })
    setMengirim(true)
    setPesan(null)
    try {
      await gantiSandi(lama, baru)
      setLama('')
      setBaru('')
      setUlang('')
      setPesan({ jenis: 'ok', teks: 'Kata sandi berhasil diganti. Gunakan kata sandi baru saat masuk berikutnya.' })
    } catch (error) {
      setPesan({ jenis: 'salah', teks: error.message === 'Failed to fetch' ? 'Tidak bisa terhubung ke server.' : error.message })
    } finally {
      setMengirim(false)
    }
  }

  return (
    <>
      <header>
        <h1 className="m-0 text-[26px] font-bold">Pengaturan akun</h1>
        <p className="mb-0 mt-1 text-sm text-teks-redup">Masuk sebagai {email}</p>
      </header>

      <Kartu className="max-w-[520px] p-6">
        <form onSubmit={kirim} noValidate className="flex flex-col gap-4">
          <h2 className="m-0 text-lg font-bold">Ganti kata sandi</h2>
          {[
            ['sandi-lama', 'Kata sandi lama', lama, setLama, 'current-password'],
            ['sandi-baru', 'Kata sandi baru (minimal 8 karakter)', baru, setBaru, 'new-password'],
            ['sandi-ulang', 'Ulangi kata sandi baru', ulang, setUlang, 'new-password'],
          ].map(([id, label, nilai, ubah, auto]) => (
            <div key={id} className="flex flex-col gap-1.5">
              <label htmlFor={id} className="text-sm font-semibold">
                {label}
              </label>
              <input
                id={id}
                type="password"
                autoComplete={auto}
                value={nilai}
                onChange={(e) => ubah(e.target.value)}
                className={KOTAK_ISI}
              />
            </div>
          ))}
          {pesan && (
            <p role={pesan.jenis === 'ok' ? 'status' : 'alert'} className={`m-0 text-sm ${pesan.jenis === 'ok' ? 'text-masuk' : 'text-netral-teks'}`}>
              {pesan.teks}
            </p>
          )}
          <Tombol type="submit" disabled={mengirim} className="self-start">
            {mengirim ? 'Menyimpan...' : 'Simpan kata sandi'}
          </Tombol>
        </form>
      </Kartu>
    </>
  )
}
