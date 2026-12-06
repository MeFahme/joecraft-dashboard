import { useCallback, useEffect, useMemo, useState } from 'react'
import { PAKAI_DATA_CONTOH, PERISTIWA_SESI_HABIS } from '../api'
import { bacaSesi, hapusSesi, simpanSesi } from '../api/sesi'
import { KonteksAuth } from './konteks'

// Mode backend: sesi sah hanya kalau ada token. Mode data contoh: email apa pun diterima.
function emailTersimpan() {
  const sesi = bacaSesi()
  if (!sesi) return null
  if (!PAKAI_DATA_CONTOH && !sesi.token) {
    hapusSesi()
    return null
  }
  return sesi.email
}

export default function PenyediaAuth({ children }) {
  const [email, setEmail] = useState(emailTersimpan)

  const masuk = useCallback(({ email: emailBaru, token }, ingat = false) => {
    simpanSesi({ email: emailBaru, token }, ingat)
    setEmail(emailBaru)
  }, [])

  const keluar = useCallback(() => {
    hapusSesi()
    setEmail(null)
  }, [])

  // Backend menolak token (habis masa berlaku): kembali ke halaman masuk.
  useEffect(() => {
    const sesiHabis = () => setEmail(null)
    window.addEventListener(PERISTIWA_SESI_HABIS, sesiHabis)
    return () => window.removeEventListener(PERISTIWA_SESI_HABIS, sesiHabis)
  }, [])

  const nilai = useMemo(() => ({ email, masuk, keluar }), [email, masuk, keluar])
  return <KonteksAuth.Provider value={nilai}>{children}</KonteksAuth.Provider>
}
