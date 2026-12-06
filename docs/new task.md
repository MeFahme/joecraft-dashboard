- Data Science 

Data wrangling di notebook: Ngumpulin data transaksi, omzet riil 2025–2026, dan riwayat bahan baku, lalu ngecek kualitas data dan bersihin anomali lewat aturan filter bisnis kayak status tercatat, khusus pengeluaran usaha, dan ngecualiin bulan berjalan.

Nyiapin dataset buat tim Gen AI: Bikin dan ekspor file dataset_chat_umkm.csv berisi variasi chat transaksi berlabel yang udah bersih buat dilatih sama Zeydan dan Dwiki, lengkap sama catatan cara pakainya.

Analisis proyeksi & peredaman outlier: Jalanin perhitungan estimasi pengeluaran bulan depan buat 5 kategori, kisaran aman batas bawah–atas, serta proyeksi kebutuhan dan tren harga 12 bahan baku pakai IQR clipping dan regresi.

Ekspor output ke tim Full-Stack: Ngehasilin file prediksi.json atau ngisi tab Prediksi di Google Sheets dengan struktur key yang udah klop sama komponen UI halaman Estimasi.

Validasi ketepatan data: Nulis dan jalanin skrip automated test test_pipeline.py buat mastiin skema JSON aman, total kategori cocok, dan hasil analisis bebas dari kebocoran data sebelum dipakai di aplikasi.

- Gen AI

Preprocessing teks chat: Bikin fungsi pembersihan pesan masuk dari WA, termasuk normalisasi singkatan nominal kayak 2jt3 jadi 2300000 atau 580rb jadi 580000 dan penyeragaman huruf.

Bangun & latih model utama: Ngelatih model ekstraksi dan klasifikasi pesan transaksi ke dalam kategori, nominal, jenis arus kas, dan status dana tercampur pakai dataset dari tim DS.

Eksperimen & perbandingan model: Nguji minimal 2 model atau konfigurasi di dataset uji yang sama pakai metrik yang sama, lalu nyusun tabel perbandingan dan alasan pemilihan model pemenang di README.md.

Integrasi Gemini API buat fitur generatif: Manggil API Gemini khusus buat dua hal: nyusun balasan klarifikasi WA yang natural pas pesan owner ambigu dan berstatus perlu_dicek, serta ngerangkai saran keuangan naratif dari angka kas dan hasil olahan DS.

Bungkus ke REST API & dokumentasi: Bikin service FastAPI dengan endpoint POST /ai/parse-chat dan POST /ai/insight, deploy secara online, terus lengkapi README.md soal profil pengguna sasaran, alur pencatatan manual sebelum solusi, dan sumber data/API.

- Full-Stack 

Bangun backend API gateway: Bikin server Node.js/Express buat nerima webhook WA, nerusin pesan ke FastAPI tim AI, nyimpen transaksi terstruktur ke Google Sheets, dan nyediain endpoint GET /summary, GET /transactions, sama GET /forecast.

Logika hitung kas real-time: Nulis fungsi agregasi buat ngitung saldo kas aktual, total pemasukan, pengeluaran bulan berjalan, dan rekap dana tercampur dua arah dari transaksi berstatus tercatat.

Bikin tampilan dashboard & integrasi data: Nampilin halaman Login, Dashboard kas beserta kartu insight AI, Riwayat Transaksi, dan halaman Estimasi yang narik hasil olahan tim DS.

Fitur interaktif & panduan UMKM: Nambahin aksi konfirmasi atau edit transaksi perlu_dicek langsung di web, ngasih indikator umpan balik pas loading, sukses, atau error, serta nyediain tombol Panduan Pakai buat owner.

Deploy online lintas perangkat: Deploy frontend React dan backend Express ke server online biar penilai dan owner bisa langsung buka aplikasi lewat browser HP tanpa instalasi lokal.

- Kerja Bareng Lintas Path

Kunci kontrak data di awal: Nyamain format kolom dataset_chat_umkm.csv antara DS dan AI, format payload JSON endpoint FastAPI antara AI dan FS, serta mastiin prediksi.json tetap sesuai kontrak UI.

End-to-end testing: Uji coba alur penuh mulai dari kirim chat transaksi di WA, balasan klarifikasi Gemini kalau chat ambigu, masuk ke Google Sheets, sampai angka kas dan insight-nya muncul di web.


ini alur kerja aplikasi nya

Chat masuk → Ekstraksi AI & Klarifikasi Gemini: Pesan WA masuk ke backend Express lalu diteruskan ke REST API FastAPI punya tim AI. Kalau model utama berhasil ekstrak lengkap, transaksi langsung dilabeli tercatat. Kalau datanya ambigu atau gagal diekstrak, FastAPI manggil Gemini API buat nyusun balasan klarifikasi natural ke WA owner—dan barisnya tetap dikirim ke database dengan status perlu_dicek supaya datanya nggak hilang sebelum dikonfirmasi.

Masuk ke Database: Backend Express nyimpen data terstruktur tadi ke Google Sheets di tab Transaksi sebagai pusat data utama.

Diolah oleh DS (jangan pakai pemicu real-time per chat): Alur dari database ke skrip DS udah benar, tapi di SysReq tulis aja diolah secara terjadwal setiap tutup buku akhir bulan atau saat tombol sinkronisasi ditekan, bukan otomatis jalan tiap satu chat WA masuk. Alasannya, perhitungan DS memang mengecualikan bulan berjalan biar angkanya nggak bias, jadi trigger periodik jauh lebih masuk akal dan ringan buat server.

Tampil di Dashboard & Jadi Insight AI: Hasil olahan DS (prediksi.json atau tab Prediksi) ditarik Express ke halaman Estimasi di React buat nampilin angka proyeksi biasa dan daftar belanja 12 bahan. Di saat yang sama, angka hasil olahan DS dan ringkasan kas itu juga dikirim ke endpoint FastAPI tim AI supaya Gemini API bisa ngerangkai saran keuangan naratif buat ditampilin ke Ibu Novaritha.