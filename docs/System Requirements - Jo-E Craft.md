# **System Requirements Specification (SysReq) — Sistem Manajemen Keuangan dan Proyeksi Biaya Jo-E Craft**

## **1\. Pendahuluan**

### **1.1 Tujuan Dokumen**

Dokumen ini mendefinisikan spesifikasi kebutuhan perangkat lunak yang mencakup kebutuhan fungsional, kebutuhan non-fungsional, struktur basis data, serta antarmuka eksternal untuk pengembangan Sistem Manajemen Keuangan dan Proyeksi Biaya Jo-E Craft.

### **1.2 Ruang Lingkup Sistem**

Sistem Manajemen Keuangan dan Proyeksi Biaya Jo-E Craft adalah aplikasi berbasis web dan bot pesan instan WhatsApp yang dirancang untuk mengotomatiskan pencatatan arus kas harian dari pesan teks bahasa alami, memisahkan kas usaha dari dana pribadi, memantau kondisi keuangan secara waktu nyata, serta menyusun proyeksi pengeluaran dan kebutuhan bahan baku bulanan pada usaha kriya Jo-E Craft.

### **1.3 Karakteristik Pengguna**

* **Pemilik Usaha (Owner):** Mengirimkan catatan transaksi harian melalui pesan WhatsApp, memverifikasi transaksi yang meragukan, memantau saldo serta arus kas harian, dan meninjau proyeksi anggaran belanja bulanan melalui browser ponsel maupun komputer.  
* **Administrator Sistem:** Mengelola konfigurasi sistem, memelihara integritas basis data PostgreSQL, serta menjalankan pembaruan komputasi proyeksi pada periode tutup buku bulanan.

## **2\. Deskripsi Umum Sistem**

Sistem ini merupakan gabungan antara sistem pencatatan keuangan dan proyeksi biaya yang mengintegrasikan WhatsApp API serta model pemrosesan teks dan analisis data untuk menghasilkan keluaran berupa dasbor pemantauan dan saran keuangan (insight) guna mendukung pengambilan keputusan pemilik usaha.

### **2.1 Perspektif dan Arsitektur Sistem**

Sistem beroperasi sebagai aplikasi terintegrasi yang terdiri dari empat komponen utama:

1. Antarmuka Pesan Instan WhatsApp sebagai kanal input transaksi harian dan balasan konfirmasi.  
2. Layanan Pemrosesan Bahasa Alami dan AI Generatif berbasis FastAPI untuk ekstraksi entitas teks, pembuatan pertanyaan klarifikasi, dan penyusunan saran keuangan naratif.  
3. Layanan Backend Gateway berbasis Node.js dan Express sebagai pengatur alur data dan penyedia REST API bagi aplikasi web.  
4. Basis Data Relasional PostgreSQL sebagai penyimpanan data terpusat dan aplikasi antarmuka web responsif berbasis React.

### **2.2 Alur Operasional Sistem**

5. Pengguna mengirimkan pesan transaksi dalam bahasa Indonesia sehari-hari ke nomor WhatsApp sistem.  
6. Layanan pemrosesan teks mengekstrak pesan menjadi entitas transaksi terstruktur. Apabila informasi pada pesan tidak lengkap atau ambigu, sistem menandai transaksi sebagai perlu\_dicek dan mengirimkan balasan klarifikasi yang dihasilkan oleh layanan AI generatif.  
7. Data transaksi disimpan ke dalam basis data PostgreSQL dan secara otomatis memperbarui ringkasan saldo kas serta grafik arus kas pada dasbor web.  
8. Pada periode tutup buku bulanan, modul analitik memproses data historis dari PostgreSQL untuk menghitung proyeksi pengeluaran dan daftar kebutuhan bahan baku bulan berikutnya, lalu menyimpan hasilnya ke berkas prediksi (`prediksi.json`) yang dibaca oleh backend.  
9. Aplikasi web menampilkan visualisasi hasil proyeksi tersebut bersamaan dengan ringkasan rekomendasi keuangan naratif yang disusun oleh layanan AI generatif.

### **2.3 Entitas Basis Data (PostgreSQL)**

Basis data relasional PostgreSQL menyimpan data operasional dan analitik dalam empat tabel utama:

* **transactions:** Menyimpan seluruh catatan pemasukan dan pengeluaran harian beserta status validasi, kategori, metode bayar, serta atribut sumber dan peruntukan dana.  
* **riwayat\_bahan\_baku:** Menyimpan histori harga satuan dan kuantitas pembelian untuk dua belas jenis bahan baku utama kriya.  
* **konfigurasi:** Menyimpan parameter operasional sistem, seperti saldo awal kas.  
* **pengguna:** Menyimpan akun yang berhak masuk ke dasbor, dengan kata sandi yang disimpan dalam bentuk hash.

Hasil proyeksi bulanan (estimasi pengeluaran, batas rentang aman, rincian per kategori, proyeksi belanja bahan baku, dan catatan analisis otomatis) tidak disimpan di tabel, melainkan dalam berkas `prediksi.json` yang dihasilkan modul analitik setiap akhir bulan dan dibaca oleh backend.

## **3\. Kebutuhan Fungsional**

### **3.1 Modul Pencatatan dan Ekstraksi Transaksi WhatsApp**

| ID | Kebutuhan | Spesifikasi Sistem | Prioritas |
| :---- | :---- | :---- | :---- |
| FR-01 | Penerimaan Pesan Natural | Sistem harus menerima pesan teks transaksi melalui webhook WhatsApp Cloud API tanpa mewajibkan format penulisan kaku atau kode perintah tertentu. | Tinggi |
| FR-02 | Ekstraksi Entitas Transaksi | Sistem harus mengekstrak pesan masuk menjadi atribut terstruktur meliputi tanggal, jam, pesan\_asli, keterangan, kategori, jenis (masuk atau keluar), nominal, dan metode\_bayar (Tunai atau Transfer). | Tinggi |
| FR-03 | Normalisasi Nominal Lokal | Sistem harus mengonversi penulisan singkatan nominal bahasa Indonesia menjadi nilai bilangan bulat, seperti 2jt3 menjadi 2300000 dan 580rb menjadi 580000\. | Tinggi |
| FR-04 | Klasifikasi Kategori dan Dana Tercampur | Sistem harus mengklasifikasikan transaksi ke dalam kategori Penjualan, Bahan baku, Upah pengrajin, Ongkir, Kemasan, Lainnya, atau Keperluan pribadi, serta mendeteksi sumber dana (kas\_usaha atau uang\_pribadi) dan peruntukannya (usaha atau pribadi). | Tinggi |
| FR-05 | Status Transaksi dan Klarifikasi Otomatis | Sistem harus menetapkan status tercatat untuk pesan yang lengkap, atau menetapkan status perlu\_dicek serta mengirimkan pesan klarifikasi kontekstual melalui layanan AI generatif apabila nominal atau tujuan transaksi ambigu. Sistem juga mendukung pembatalan dengan status dibatalkan. | Tinggi |

### **3.2 Modul Dasbor Pemantauan Kas dan Manajemen Riwayat**

| ID | Kebutuhan | Spesifikasi Sistem | Prioritas |
| :---- | :---- | :---- | :---- |
| FR-06 | Autentikasi Pengguna | Aplikasi web harus menyediakan halaman masuk (Login) dan pemulihan kata sandi untuk membatasi akses ke data keuangan usaha. | Tinggi |
| FR-07 | Ringkasan Kas dan Arus Kas | Dasbor utama harus menampilkan saldo kas usaha (selisih pemasukan dan pengeluaran yang tercatat), total pemasukan, total pengeluaran usaha bulan berjalan, serta grafik arus kas mingguan yang dihitung otomatis dari transaksi berstatus tercatat. | Tinggi |
| FR-08 | Ringkasan Dana Tercampur | Dasbor menampilkan total nominal transaksi bulan berjalan yang sumber dan peruntukannya tercampur antara kas usaha dan uang pribadi apabila nilainya lebih dari nol. | Sedang |
| FR-09 | Manajemen dan Verifikasi Riwayat Transaksi | Halaman riwayat harus menyediakan pencarian kata kunci, penyaringan berdasarkan status dan kategori, pembagian halaman (paginasi), serta fitur interaktif untuk menyunting dan mengonfirmasi transaksi berstatus perlu\_dicek menjadi tercatat. | Tinggi |
| FR-10 | Panduan Penggunaan Terintegrasi | Aplikasi web harus menyediakan menu panduan penggunaan yang memuat contoh format penulisan pesan WhatsApp dan penjelasan indikator status transaksi bagi pengguna. | Sedang |

### **3.3 Modul Proyeksi Biaya, Bahan Baku, dan Rekomendasi Keuangan**

| ID | Kebutuhan | Spesifikasi Sistem | Prioritas |
| :---- | :---- | :---- | :---- |
| FR-11 | Penyaringan Data Periode Tutup Buku | Sistem harus menyaring data transaksi sehingga perhitungan proyeksi hanya menggunakan transaksi berstatus tercatat dengan jenis pengeluaran untuk peruntukan usaha, serta mengecualikan bulan berjalan yang belum tutup buku. | Tinggi |
| FR-12 | Peredaman Anomali dan Estimasi Pengeluaran | Sistem harus menerapkan pemangkasan batas atas kuartil dan regresi robust untuk meredam lonjakan biaya satu bulan, lalu menghasilkan total estimasi pengeluaran bulan depan, batas bawah dan batas atas kisaran aman, serta rincian lima kategori pengeluaran usaha. | Tinggi |
| FR-13 | Proyeksi Kebutuhan dan Tren Harga Bahan Baku | Sistem harus menghitung estimasi kuantitas belanja, harga satuan terbaru, serta persentase perubahan tren harga tiga bulan terakhir untuk dua belas bahan baku utama kriya. | Tinggi |
| FR-14 | Visualisasi Halaman Estimasi | Halaman estimasi pada web harus menampilkan grafik perbandingan realisasi dengan proyeksi bulan depan, grafik tren harga per jenis bahan baku melalui menu pilihan, tabel rincian lima kategori pengeluaran, dan tabel daftar belanja dua belas bahan baku. | Tinggi |
| FR-15 | Ringkasan Saran Keuangan Naratif | Sistem harus mengirimkan ringkasan kondisi kas aktual dan hasil proyeksi bulanan ke layanan AI generatif untuk menyajikan paragraf rekomendasi keuangan yang mudah dipahami pada dasbor web. | Sedang |

## **4\. Kebutuhan Non-Fungsional**

| ID | Kategori | Spesifikasi Kebutuhan Sistem |
| :---- | :---- | :---- |
| NFR-01 | Aksesibilitas dan Deployment | Aplikasi web dan seluruh layanan REST API harus di-deploy secara daring pada server cloud agar dapat diakses langsung melalui browser ponsel maupun desktop tanpa memerlukan instalasi perangkat lunak atau menjalankan kode secara lokal. |
| NFR-02 | Responsivitas Antarmuka | Tata letak halaman web harus bersifat responsif sehingga seluruh kartu ringkasan, grafik, tabel, dan tombol aksi tampil proporsional pada layar ponsel maupun komputer. |
| NFR-03 | Kemudahan Penggunaan | Antarmuka pengguna tidak menampilkan pengaturan parameter statistik yang rumit; seluruh proses pembersihan anomali dan kalibrasi proyeksi berjalan otomatis di latar belakang. |
| NFR-04 | Umpan Balik Sistem | Setiap interaksi pengguna pada aplikasi web wajib menampilkan indikator status yang jelas untuk kondisi sedang memproses, berhasil disimpan, terjadi kesalahan jaringan, maupun data kosong. |
| NFR-05 | Konsistensi Matematis Proyeksi | Jumlah nominal rincian lima kategori pengeluaran harus selalu sama dengan nilai total estimasi utama, serta memenuhi urutan batas bawah lebih kecil dari estimasi utama dan estimasi utama lebih kecil dari batas atas. |
| NFR-06 | Ketahanan Terhadap Gangguan Eksternal | Kegagalan koneksi pada layanan AI generatif tidak boleh menghambat pencatatan transaksi dasar ke PostgreSQL maupun penampilan angka statistik utama pada dasbor. |
| NFR-07 | Kinerja dan Siklus Pemrosesan | Ekstraksi pesan WhatsApp dan pembaruan ringkasan kas berjalan secara waktu nyata setiap ada transaksi baru, sedangkan komputasi ulang proyeksi dijalankan secara terjadwal pada akhir periode tutup buku atau melalui pemicu sinkronisasi. |

## **5\. Kebutuhan Antarmuka Eksternal**

### **5.1 Antarmuka Pengguna (User Interfaces)**

Antarmuka pengguna berupa aplikasi web responsif berbasis React yang mencakup empat halaman utama: Halaman Masuk dan Lupa Sandi, Dasbor Utama, Riwayat Transaksi, serta Halaman Estimasi Biaya dan Bahan Baku.

### **5.2 Antarmuka Perangkat Lunak dan API (Software Interfaces)**

* **WhatsApp Cloud API:** Antarmuka webhook untuk menerima pesan teks masuk dari pengguna dan mengirimkan balasan konfirmasi maupun klarifikasi transaksi.  
* **Layanan Pemrosesan Teks dan AI Generatif (FastAPI):** Layanan REST API daring untuk melakukan ekstraksi entitas transaksi, menghasilkan balasan klarifikasi pesan ambigu, dan menyusun ringkasan saran keuangan naratif.  
* **Layanan Backend Gateway (Node.js & Express):** Layanan REST API perantara yang mengelola logika bisnis, menghitung ringkasan kas waktu nyata, serta menghubungkan aplikasi web dan layanan AI dengan basis data.  
* **Basis Data Relasional PostgreSQL:** Sistem manajemen basis data untuk penyimpanan persisten catatan transaksi, histori bahan baku, konfigurasi, dan akun pengguna.

### **5.3 Antarmuka Komunikasi (Communications Interfaces)**

Seluruh pertukaran data antara aplikasi klien, backend gateway, layanan AI, dan webhook WhatsApp menggunakan protokol HTTPS dengan format muatan data JSON.