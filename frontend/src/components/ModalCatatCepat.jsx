import { useEffect, useState } from 'react'
import { prosesPesan, simulasiWhatsApp } from '../api'
import { Tombol } from './dasar'

export default function ModalCatatCepat({ terbuka, onTutup, onBerhasil }) {
  const [mode, setMode] = useState('ai')
  const [pesan, setPesan] = useState('')
  const [memuat, setMemuat] = useState(false)
  const [galat, setGalat] = useState('')
  const [balasan, setBalasan] = useState('')

  useEffect(() => {
    if (!terbuka) return
    const handleKey = (e) => {
      if (e.key === 'Escape') onTutup()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [terbuka, onTutup])

  if (!terbuka) return null

  const kirim = async (e) => {
    e.preventDefault()
    const isi = pesan.trim()
    if (!isi) {
      setGalat('Tulis pesan transaksi terlebih dahulu.')
      return
    }
    setMemuat(true)
    setGalat('')
    setBalasan('')
    try {
      if (mode === 'wa') {
        const res = await simulasiWhatsApp(isi)
        setBalasan(res.reply_text || 'Pesan WA diproses.')
        if (res.rows?.length) {
          setPesan('')
          onBerhasil?.()
        }
      } else {
        const res = await prosesPesan(isi)
        const jumlah = res.rows?.length ?? 0
        const cek = (res.rows ?? []).filter((r) => r.status === 'perlu_dicek').length
        setBalasan(
          `${jumlah} transaksi berhasil disimpan` +
            (cek ? ` (${cek} perlu dicek di Riwayat).` : '.'),
        )
        setPesan('')
        onBerhasil?.()
      }
    } catch (err) {
      setGalat(err.message || 'Gagal memproses pesan.')
    } finally {
      setMemuat(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="judul-catat-cepat"
      onClick={(e) => {
        if (e.target === e.currentTarget) onTutup()
      }}
    >
      <div className="w-full max-w-[560px] rounded-xl border border-garis bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="judul-catat-cepat" className="m-0 text-xl font-bold">
              Catat Cepat (Chat AI / Simulator WA)
            </h2>
            <p className="mb-0 mt-1 text-sm text-teks-redup">
              Ketik pesan santai seperti chat ke bot WhatsApp. Satu pesan bisa memuat lebih dari satu transaksi.
            </p>
          </div>
          <button
            type="button"
            onClick={onTutup}
            aria-label="Tutup jendela"
            className="cursor-pointer rounded-lg border border-garis px-2.5 py-1 text-sm text-teks-redup hover:bg-latar"
          >
            Tutup
          </button>
        </div>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => {
              setMode('ai')
              setGalat('')
              setBalasan('')
            }}
            className={`cursor-pointer rounded-lg border px-3 py-1.5 text-sm font-semibold ${
              mode === 'ai'
                ? 'border-merek bg-merek text-white'
                : 'border-garis-tebal bg-white text-teks'
            }`}
          >
            Input Web AI
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('wa')
              setGalat('')
              setBalasan('')
            }}
            className={`cursor-pointer rounded-lg border px-3 py-1.5 text-sm font-semibold ${
              mode === 'wa'
                ? 'border-merek bg-merek text-white'
                : 'border-garis-tebal bg-white text-teks'
            }`}
          >
            Simulator WA Bot (/rekap, /excel, /sheet)
          </button>
        </div>

        <form onSubmit={kirim} className="mt-4 flex flex-col gap-3">
          <textarea
            rows={4}
            value={pesan}
            onChange={(e) => setPesan(e.target.value)}
            placeholder={
              mode === 'wa'
                ? 'Contoh:\njual pouch ulap doyo 2 tunai 1jt3\natau ketik: /rekap  |  /excel  |  /sheet'
                : 'Contoh:\nbayar upah penyulam Kubar 430rb transfer\njual pouch ulap doyo 2 tunai 1jt3\npake uang pribadi bayar listrik workshop 130rb'
            }
            className="w-full rounded-lg border border-garis-tebal bg-white p-3 text-sm text-teks"
          />

          {galat && (
            <p role="alert" className="m-0 rounded-lg border border-netral-garis bg-netral-bg px-3 py-2 text-sm text-netral-teks">
              {galat}
            </p>
          )}

          {balasan && (
            <pre className="m-0 whitespace-pre-wrap rounded-lg border border-garis bg-latar p-3 font-sans text-sm text-teks">
              {balasan}
            </pre>
          )}

          <div className="mt-1 flex justify-end gap-2.5">
            <Tombol varian="netral" onClick={onTutup}>
              Selesai
            </Tombol>
            <Tombol type="submit" disabled={memuat}>
              {memuat ? 'Memproses...' : mode === 'wa' ? 'Kirim ke Simulator WA' : 'Proses & simpan'}
            </Tombol>
          </div>
        </form>
      </div>
    </div>
  )
}
