import { Link } from 'react-router-dom'

// Akun dibuat dan diatur oleh tim pengembang, jadi tidak ada pengiriman email otomatis.
// Kata sandi baru dibuat dengan skrip backend/scripts/buat_pengguna.js.

export default function LupaSandi() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-latar px-4 py-10">
      <div className="flex w-full max-w-[420px] flex-col gap-[18px]">
        <div className="flex flex-col gap-5 rounded-[14px] border border-garis bg-white px-8 pb-7 pt-8">
          <div className="flex justify-center">
            <img src="/logo-joecraft.png" alt="Logo Jo-E Craft" className="block h-auto w-[150px]" />
          </div>
          <div className="text-center">
            <h1 className="m-0 text-2xl font-bold">Lupa kata sandi?</h1>
            <p className="mb-0 mt-2 text-sm leading-relaxed text-teks-redup">
              Kata sandi diatur oleh tim pengembang dan belum bisa diatur ulang sendiri dari halaman ini.
            </p>
          </div>
          <p className="m-0 rounded-[10px] border border-garis bg-latar px-3.5 py-3 text-[13px] leading-relaxed text-teks-redup">
            Hubungi tim pengembang dan sebutkan email akun Anda. Mereka akan membuatkan kata sandi baru, lalu Anda bisa
            masuk dengan kata sandi tersebut.
          </p>
          <Link
            to="/masuk"
            className="flex min-h-11 items-center justify-center rounded-lg bg-merek px-[18px] py-[13px] text-base font-semibold text-white hover:bg-merek-gelap"
          >
            Kembali ke halaman masuk
          </Link>
        </div>
      </div>
    </div>
  )
}
