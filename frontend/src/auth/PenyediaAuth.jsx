import { useCallback, useEffect, useMemo, useState } from 'react'
import { KonteksAuth } from './konteks'

export default function PenyediaAuth({ children }) {
  const [pengguna, setPengguna] = useState(null)
  const [memeriksa, setMemeriksa] = useState(true)

  useEffect(() => {
    let batal = false
    fetch('/api/auth/me', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!batal) setPengguna(data?.user ?? null)
      })
      .catch(() => {
        if (!batal) setPengguna(null)
      })
      .finally(() => {
        if (!batal) setMemeriksa(false)
      })
    return () => {
      batal = true
    }
  }, [])

  const masuk = useCallback(async (email, password, remember = false) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ email, password, remember }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(data.error || 'Gagal masuk. Periksa email dan kata sandi Anda.')
    }
    setPengguna(data.user)
    return data.user
  }, [])

  const keluar = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' })
    } catch {
      // Abaikan error jaringan saat logout; tetap bersihkan state lokal.
    }
    setPengguna(null)
  }, [])

  const nilai = useMemo(
    () => ({
      email: pengguna?.email ?? null,
      pengguna,
      memeriksa,
      masuk,
      keluar,
    }),
    [pengguna, memeriksa, masuk, keluar],
  )

  return <KonteksAuth.Provider value={nilai}>{children}</KonteksAuth.Provider>
}
