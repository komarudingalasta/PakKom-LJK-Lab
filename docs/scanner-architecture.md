# Arsitektur rekonstruksi scanner

Pada branch pengembangan, buka aplikasi dengan `?scanner=reconstruction`
untuk memilih jalur diagnostik. Tanpa parameter tersebut aplikasi memakai
scanner V2.1.1. Jalur diagnostik memblokir penyimpanan penilaian dan memberikan
status kalibrasi atau runtime di area pesan pemindaian.

`camera.mjs` menangani permintaan stream, preferensi kamera belakang dan
kontrol perangkat, foto ImageCapture serta fallback frame video. Aplikasi
masih mengelola fullscreen, overlay, stabilitas dan jadwal frame live, serta
penghentian kamera ketika pengguna menutup halaman kamera. Geometri hasil
preview tampil sebagai kandidat berwarna kuning. Auto Capture memakai bukti
geometri, kualitas, dan stabilitas frame.

`preview.mjs` mengirim piksel dengan transferable buffer ke worker.
Inisialisasi OpenCV digunakan ulang di worker. Pengosongan pemindaian dapat
membatalkan worker. Browser tanpa worker memakai Canvas di thread utama.
`engine.mjs` mengumpulkan kandidat halaman dan kandidat PG langsung, mencoba
empat urutan sudut, dan membandingkan bukti tepi, grid, cakupan, dan penanda
asimetris. Jalur dokumen memproyeksikan area PG dari koordinat halaman ke foto.
Kedua jalur menggunakan interpolasi bilinear dan menggabungkan kandidat PG
yang berimpit dalam orientasi yang sama. Kandidat dengan grid kuat dan tanpa
bukti orientasi menghasilkan status ambigu.

`enhancement.mjs` menghasilkan grayscale asli, grayscale yang dinormalisasi
dan diproses CLAHE, dan peta threshold lokal. `template.mjs` memasangkan
lima kelompok secara lokal dan terbatas sebelum `omr.mjs` membandingkan
interior, latar, tekstur, dan rasio isian. Status per soal meliputi tunggal,
kosong, ganda, meragukan, atau geometri invalid. Skor confidence masih
heuristik dan belum dikalibrasi terhadap data nyata.

## Template Kota Tangerang

Metadata produksi tercatat sebagai `tangerang` versi 1 dengan status
`uncalibrated`. Koordinat produksi menunggu master resmi. Fixture sintetis
`tangerang-synthetic` mempunyai halaman 880 × 1240 dan area PG 800 × 295.
Koordinat memakai piksel kanonik dengan origin kiri atas. Tiap baris
mencantumkan nomor soal dan pusat/radius pilihan A–D. Penanda asimetris
sintetis dipakai untuk menguji rotasi. Jumlah soal aktif hanya memotong
hasil setelah penjajaran seluruh lima kelompok. Hasil template sintetis
selalu memiliki `canSave: false`.

Sebelum mengaktifkan penilaian baru, ukur koordinat dan penanda dari master
resmi, verifikasi seluruh 200 bulatan pada foto, lalu sambungkan skor dan
overlay ke verifikasi manual dan skema penyimpanan aplikasi. Fixture
sintetis tidak boleh didaftarkan sebagai template produksi.

## Data dan rollback

Local Storage menyimpan konfigurasi aktif di `pro-pakkom-v1`, bank ujian
di `pro-pakkom-exams-v1`, hasil di `pro-pakkom-records-v2`, siswa di
`pro-pakkom-students-v1`, dan preferensi di `pro-pakkom-last-class` serta
`pro-storage-mode`. IndexedDB memakai basis `pro-pakkom-photos` dengan
store `photos` dan `pakkom-pro-queue` dengan store `queue`. Versi
skema kedua basis tetap 1. Branch rollback `backup-v211-before-v22`
menunjuk ke baseline produksi `533efafbc086158e30d7cf715bda6953b924fa4b`.
Untuk memulihkan perilaku saat menguji branch pengembangan, hilangkan
parameter diagnostik. Rollback revisi gunakan arsip commit atau branch
cadangan dari origin yang sama agar data browser tetap terjangkau.
