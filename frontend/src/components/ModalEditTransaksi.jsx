import { useEffect, useState } from 'react'
import { ubahTransaksi } from '../api'
import { Tombol } from './dasar'

const KATEGORI = [
  'Bahan baku',
  'Upah pengrajin',
  'Ongkir',
  'Kemasan',
  'Penjualan',
  'Keperluan pribadi',
  'Lainnya',
]

const KOTAK = 'w-full rounded-lg border border-garis-tebal bg-white px-3 py-2 text-sm text-teks'

function FormEditTransaksi({ transaksi, onTutup, onTersimpan }) {
  const [form, setForm] = useState(() => ({
    keterangan: transaksi.keterangan ?? '',
    kategori: transaksi.kategori ?? 'Lainnya',
    jenis: transaksi.jenis ?? 'keluar',
    nominal: transaksi.nominal ?? '',
    uang_dari: transaksi.uang_dari ?? '',
    dipakai_untuk: transaksi.dipakai_untuk ?? '',
    metode_bayar: transaksi.metode_bayar ?? '',
    status: transaksi.status ?? 'tercatat',
    bacaan_bot: transaksi.bacaan_bot ?? '',
  }))
  const [memuat, setMemuat] = useState(false)
  const [galat, setGalat] = useState('')

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onTutup()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onTutup])

  const ubah = (kunci, nilai) => setForm((f) => ({ ...f, [kunci]: nilai }))

  const simpan = async (e) => {
    e.preventDefault()
    setMemuat(true)
    setGalat('')
    try {
      const payload = {
        ...form,
        uang_dari: form.jenis === 'masuk' ? null : form.uang_dari || 'kas_usaha',
        dipakai_untuk: form.jenis === 'masuk' ? null : form.dipakai_untuk || 'usaha',
        metode_bayar: form.metode_bayar || null,
        bacaan_bot: form.status === 'tercatat' ? null : form.bacaan_bot || null,
      }
      await ubahTransaksi(transaksi.nomor, payload)
      onTersimpan?.()
      onTutup()
    } catch (err) {
      setGalat(err.message || 'Gagal menyimpan perubahan.')
    } finally {
      setMemuat(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="judul-edit-tx"
      onClick={(e) => {
        if (e.target === e.currentTarget) onTutup()
      }}
    >
      <div className="max-h-[90vh] w-full max-w-[540px] overflow-y-auto rounded-xl border border-garis bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="judul-edit-tx" className="m-0 text-xl font-bold">
              Verifikasi / Edit Transaksi #{transaksi.nomor}
            </h2>
            <p className="mb-0 mt-1 text-xs text-teks-redup">
              {transaksi.tanggal} {transaksi.jam} · Pesan asli tidak dapat diubah sebagai jejak audit.
            </p>
          </div>
          <button
            type="button"
            onClick={onTutup}
            className="cursor-pointer rounded-lg border border-garis px-2.5 py-1 text-sm text-teks-redup hover:bg-latar"
          >
            Tutup
          </button>
        </div>

        <div className="mt-3 rounded-lg border border-garis bg-latar p-3 text-sm">
          <div className="text-xs font-semibold text-teks-redup">Pesan asli owner:</div>
          <div className="mt-0.5 font-medium">&ldquo;{transaksi.pesan_asli}&rdquo;</div>
          {transaksi.bacaan_bot && (
            <div className="mt-2 text-xs text-peringatan-teks">
              Catatan bot: {transaksi.bacaan_bot}
            </div>
          )}
        </div>

        <form onSubmit={simpan} className="mt-4 grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <label htmlFor="edit-ket" className="mb-1 block text-xs font-semibold text-teks-redup">
              Keterangan
            </label>
            <input
              id="edit-ket"
              value={form.keterangan}
              onChange={(e) => ubah('keterangan', e.target.value)}
              className={KOTAK}
            />
          </div>

          <div>
            <label htmlFor="edit-jenis" className="mb-1 block text-xs font-semibold text-teks-redup">
              Jenis
            </label>
            <select
              id="edit-jenis"
              value={form.jenis}
              onChange={(e) => ubah('jenis', e.target.value)}
              className={KOTAK}
            >
              <option value="keluar">Keluar</option>
              <option value="masuk">Masuk</option>
            </select>
          </div>

          <div>
            <label htmlFor="edit-nominal" className="mb-1 block text-xs font-semibold text-teks-redup">
              Nominal (Rp)
            </label>
            <input
              id="edit-nominal"
              type="number"
              min="0"
              value={form.nominal}
              onChange={(e) => ubah('nominal', e.target.value)}
              className={KOTAK}
            />
          </div>

          <div>
            <label htmlFor="edit-kat" className="mb-1 block text-xs font-semibold text-teks-redup">
              Kategori
            </label>
            <select
              id="edit-kat"
              value={form.kategori}
              onChange={(e) => ubah('kategori', e.target.value)}
              className={KOTAK}
            >
              {KATEGORI.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="edit-bayar" className="mb-1 block text-xs font-semibold text-teks-redup">
              Metode bayar
            </label>
            <select
              id="edit-bayar"
              value={form.metode_bayar}
              onChange={(e) => ubah('metode_bayar', e.target.value)}
              className={KOTAK}
            >
              <option value="">Tidak disebut</option>
              <option value="Transfer">Transfer</option>
              <option value="Tunai">Tunai</option>
            </select>
          </div>

          {form.jenis === 'keluar' && (
            <>
              <div>
                <label htmlFor="edit-dari" className="mb-1 block text-xs font-semibold text-teks-redup">
                  Uang dari
                </label>
                <select
                  id="edit-dari"
                  value={form.uang_dari || 'kas_usaha'}
                  onChange={(e) => ubah('uang_dari', e.target.value)}
                  className={KOTAK}
                >
                  <option value="kas_usaha">Kas usaha</option>
                  <option value="uang_pribadi">Uang pribadi</option>
                </select>
              </div>
              <div>
                <label htmlFor="edit-untuk" className="mb-1 block text-xs font-semibold text-teks-redup">
                  Dipakai untuk
                </label>
                <select
                  id="edit-untuk"
                  value={form.dipakai_untuk || 'usaha'}
                  onChange={(e) => ubah('dipakai_untuk', e.target.value)}
                  className={KOTAK}
                >
                  <option value="usaha">Usaha</option>
                  <option value="pribadi">Pribadi</option>
                </select>
              </div>
            </>
          )}

          <div className="col-span-2">
            <label htmlFor="edit-status" className="mb-1 block text-xs font-semibold text-teks-redup">
              Status
            </label>
            <select
              id="edit-status"
              value={form.status}
              onChange={(e) => ubah('status', e.target.value)}
              className={KOTAK}
            >
              <option value="tercatat">Tercatat (dihitung di Dashboard)</option>
              <option value="perlu_dicek">Perlu dicek</option>
              <option value="dibatalkan">Dibatalkan (tidak dihapus, tidak dihitung)</option>
            </select>
          </div>

          {galat && (
            <p role="alert" className="col-span-2 m-0 text-sm text-netral-teks">
              {galat}
            </p>
          )}

          <div className="col-span-2 mt-2 flex justify-end gap-2.5">
            <Tombol varian="netral" onClick={onTutup}>
              Batal
            </Tombol>
            <Tombol type="submit" disabled={memuat}>
              {memuat ? 'Menyimpan...' : 'Simpan perubahan'}
            </Tombol>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function ModalEditTransaksi({ transaksi, onTutup, onTersimpan }) {
  if (!transaksi) return null
  return (
    <FormEditTransaksi
      key={transaksi.nomor}
      transaksi={transaksi}
      onTutup={onTutup}
      onTersimpan={onTersimpan}
    />
  )
}
