import { useEffect, useRef, useState } from 'react'
import { hapusTransaksi, ubahTransaksi } from '../api'
import { angka, rupiah, tanggalPendek } from '../lib/format'
import { Pemberitahuan, Tombol } from './dasar'

const KATEGORI = ['Bahan baku', 'Upah pengrajin', 'Ongkir', 'Kemasan', 'Penjualan', 'Keperluan pribadi', 'Lainnya']
const KOTAK = 'w-full min-w-0 rounded-lg border border-garis-tebal bg-white px-3 py-2.5 text-[15px] text-teks'

function Isian({ id, label, bantuan, children }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] text-teks-redup">
        {label}
      </label>
      {children}
      {bantuan && <p className="m-0 text-xs text-teks-redup">{bantuan}</p>}
    </div>
  )
}

/**
 * Form untuk memeriksa transaksi berstatus "Perlu dicek": perbaiki nominal dan kategori lalu setujui,
 * atau hapus kalau catatannya salah. `onSelesai(pesan)` dipanggil setelah berhasil, supaya halaman memuat ulang.
 */
export default function ModalPeriksaTransaksi({ transaksi: t, onTutup, onSelesai }) {
  const [form, setForm] = useState(() => ({
    jenis: t.jenis ?? 'keluar',
    keterangan: t.keterangan ?? '',
    kategori: t.kategori ?? 'Lainnya',
    nominal: t.nominal > 0 ? String(t.nominal) : '',
    uang_dari: t.uang_dari ?? 'kas_usaha',
    dipakai_untuk: t.dipakai_untuk ?? 'usaha',
  }))
  const [bekerja, setBekerja] = useState(false)
  const [galat, setGalat] = useState('')
  const [yakinHapus, setYakinHapus] = useState(false)
  const kotakNominal = useRef(null)

  useEffect(() => {
    kotakNominal.current?.focus()
    const tekan = (e) => {
      if (e.key === 'Escape' && !bekerja) onTutup()
    }
    window.addEventListener('keydown', tekan)
    return () => window.removeEventListener('keydown', tekan)
  }, [onTutup, bekerja])

  const ubah = (kunci, nilai) => setForm((f) => ({ ...f, [kunci]: nilai }))
  const nilaiNominal = Number(form.nominal)
  const nominalSah = Number.isFinite(nilaiNominal) && nilaiNominal > 0
  const keluar = form.jenis === 'keluar'
  const kategoriPilihan = KATEGORI.includes(form.kategori) ? KATEGORI : [form.kategori, ...KATEGORI]

  const jalankan = async (kerja, pesanSukses) => {
    setBekerja(true)
    setGalat('')
    try {
      await kerja()
      onSelesai(pesanSukses)
    } catch (err) {
      setGalat(err.message || 'Aksi gagal. Coba lagi.')
      setBekerja(false)
    }
  }

  const setujui = (e) => {
    e.preventDefault()
    if (!nominalSah) return
    const perubahan = {
      status: 'tercatat',
      ...(form.jenis !== t.jenis ? { jenis: form.jenis } : {}),
      nominal: nilaiNominal,
      kategori: form.kategori,
      keterangan: form.keterangan.trim(),
      ...(keluar ? { uang_dari: form.uang_dari, dipakai_untuk: form.dipakai_untuk } : {}),
    }
    jalankan(() => ubahTransaksi(t.nomor, perubahan), `Transaksi "${t.pesan_asli}" disetujui dan sekarang dihitung di laporan.`)
  }

  const hapus = () => jalankan(() => hapusTransaksi(t.nomor), `Transaksi "${t.pesan_asli}" dihapus.`)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="judul-periksa"
      onClick={(e) => {
        if (e.target === e.currentTarget && !bekerja) onTutup()
      }}
    >
      <form
        onSubmit={setujui}
        className="max-h-[90vh] w-full max-w-[520px] overflow-y-auto rounded-xl border border-garis bg-white p-5 shadow-xl md:p-6"
      >
        <h2 id="judul-periksa" className="m-0 text-xl font-bold">
          Periksa transaksi
        </h2>
        <p className="mb-0 mt-1 text-sm text-teks-redup">
          {keluar ? 'Pengeluaran' : 'Pemasukan'} &middot; {tanggalPendek(t.tanggal)}. Betulkan yang salah, lalu setujui agar ikut dihitung di laporan.
        </p>

        <div className="mt-4 rounded-lg border border-garis bg-latar px-3.5 py-3 text-sm">
          <div className="text-[13px] text-teks-redup">Pesan asli dari WhatsApp</div>
          <div className="mt-0.5 break-words font-medium">{t.pesan_asli}</div>
          {t.bacaan_bot && <div className="mt-2 text-[13px] text-teks-redup">Catatan bot: {t.bacaan_bot}</div>}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3.5">
          <Isian id="periksa-jenis" label="Jenis catatan" bantuan={form.jenis !== t.jenis ? 'Jenis diubah dari bacaan bot. Periksa kategori dan sumber uangnya.' : undefined}>
            <select id="periksa-jenis" value={form.jenis} onChange={(e) => ubah('jenis', e.target.value)} className={KOTAK}>
              <option value="keluar">Pengeluaran (uang keluar)</option>
              <option value="masuk">Pemasukan (uang masuk)</option>
            </select>
          </Isian>
          <Isian
            id="periksa-nominal"
            label="Nominal (Rp)"
            bantuan={nominalSah ? `Terbaca ${rupiah(nilaiNominal)}` : 'Isi nominal dalam rupiah, tanpa titik atau koma.'}
          >
            <input
              ref={kotakNominal}
              id="periksa-nominal"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={form.nominal}
              onChange={(e) => ubah('nominal', e.target.value.replace(/\D/g, '').slice(0, 10))}
              className={KOTAK}
              aria-invalid={!nominalSah}
            />
          </Isian>
          {nominalSah && nilaiNominal < 1000 && (
            <Pemberitahuan jenis="galat">
              Nominal hanya Rp {angka(nilaiNominal)}. Kalau maksudnya ribuan, tambahkan nol di belakangnya.
            </Pemberitahuan>
          )}

          <Isian id="periksa-kategori" label="Kategori">
            <select id="periksa-kategori" value={form.kategori} onChange={(e) => ubah('kategori', e.target.value)} className={KOTAK}>
              {kategoriPilihan.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </Isian>

          {keluar && form.kategori === 'Penjualan' && (
            <Pemberitahuan jenis="galat">Kategori Penjualan biasanya untuk pemasukan. Pastikan kategori pengeluaran ini sudah benar.</Pemberitahuan>
          )}
          {!keluar && form.kategori !== 'Penjualan' && (
            <Pemberitahuan jenis="galat">Pemasukan biasanya berkategori Penjualan. Pastikan kategorinya sudah benar.</Pemberitahuan>
          )}

          {keluar && (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <Isian id="periksa-uang" label="Uang dari">
                <select id="periksa-uang" value={form.uang_dari} onChange={(e) => ubah('uang_dari', e.target.value)} className={KOTAK}>
                  <option value="kas_usaha">Kas usaha</option>
                  <option value="uang_pribadi">Uang pribadi</option>
                </select>
              </Isian>
              <Isian id="periksa-untuk" label="Dipakai untuk">
                <select id="periksa-untuk" value={form.dipakai_untuk} onChange={(e) => ubah('dipakai_untuk', e.target.value)} className={KOTAK}>
                  <option value="usaha">Usaha</option>
                  <option value="pribadi">Pribadi</option>
                </select>
              </Isian>
            </div>
          )}

          <Isian id="periksa-ket" label="Keterangan">
            <input
              id="periksa-ket"
              type="text"
              maxLength={255}
              value={form.keterangan}
              onChange={(e) => ubah('keterangan', e.target.value)}
              className={KOTAK}
            />
          </Isian>
        </div>

        {galat && <Pemberitahuan jenis="galat" className="mt-4">{galat}</Pemberitahuan>}

        {yakinHapus ? (
          <div className="mt-5 rounded-lg border border-galat-garis bg-galat-bg px-3.5 py-3">
            <p className="m-0 text-sm font-medium text-galat-teks">Hapus catatan ini secara permanen? Ini tidak bisa dibatalkan.</p>
            <div className="mt-3 flex flex-wrap gap-2.5">
              <Tombol varian="utama" onClick={hapus} disabled={bekerja}>
                {bekerja ? 'Menghapus...' : 'Ya, hapus'}
              </Tombol>
              <Tombol varian="netral" onClick={() => setYakinHapus(false)} disabled={bekerja}>
                Batal
              </Tombol>
            </div>
          </div>
        ) : (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <Tombol varian="netral" onClick={() => setYakinHapus(true)} disabled={bekerja}>
              Hapus
            </Tombol>
            <div className="flex flex-wrap gap-2.5">
              <Tombol varian="netral" onClick={onTutup} disabled={bekerja}>
                Tutup
              </Tombol>
              <Tombol type="submit" disabled={bekerja || !nominalSah}>
                {bekerja ? 'Menyimpan...' : 'Setujui'}
              </Tombol>
            </div>
          </div>
        )}
      </form>
    </div>
  )
}
