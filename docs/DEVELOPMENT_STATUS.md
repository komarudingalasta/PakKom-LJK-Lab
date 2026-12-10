# Status pengembangan PakKom LJK Lab

| Area | Status | Bukti |
| --- | --- | --- |
| Audit dan migrasi | PASSED | HEAD Pro `08f3c3bbc46ffe2f59f701738683961a6e64ce66`; baseline produksi `533efafbc086158e30d7cf715bda6953b924fa4b`. Dua modul awal Lab identik, lalu semua aset sumber dipindah melalui git archive dalam `467aebf`. HEAD awal Lab saat audit `aaabfb9aa8e64f4d71914b675b27ba59556e3f53` masih memuat commit inisialisasi `f9d2eab`. |
| Runtime dan scanner | TESTED | OpenCV.js 4.10.0, PDF.js 4.10.38, lisensi, SHA-256, unit dan integrasi OpenCV asli. Workflow Pro pada SHA sumber melaporkan kegagalan; unit suite pada checkout sumber lulus secara lokal. |
| Dashboard, semua input dan compare | TESTED | Chromium menguji empat viewport, dua mesin pada input bersama, kamera manual dan Auto Capture simulasi, batch PNG dan PDF offline. |
| Template Lab dan dataset | TESTED | Sintetis tersimpan, validasi 200 bulatan dan penolakan mapping/radius/koordinat invalid. Chromium menjalankan batch dataset. |
| Isolasi | TESTED | Chromium dengan data sentinel Pro pada origin yang sama memeriksa scope dan upgrade cache Lab, reset Lab, dan keberadaan data/cache Pro. |
| Deployment GitHub Pages | RELEASED | Pemilik mengaktifkan GitHub Actions sebagai Source. Job test dan deploy pada SHA aplikasi `35d41c6d0f241eafeecda472e99aa9887ecf6f31` lulus. Smoke test publik berhasil di viewport HP 390 × 844 dengan HTTPS, worker OpenCV, mode perbandingan, kamera simulasi, dan reload offline. |

Bukti deployment tercatat pada [GitHub Actions #1](https://github.com/komarudingalasta/PakKom-LJK-Lab/actions/runs/48514529017) dan [GitHub Pages Lab](https://komarudingalasta.github.io/PakKom-LJK-Lab/).

Perubahan aplikasi berada di `index.html`, `lab/`, dan `sw.js`.
Adaptasi worker, scanner baseline, dan diagnostik berada di `scanner/`.
Pengujian ada di `scripts/test-browser.mjs` dan `tests/`.
SHA distribusi Lab dapat diperoleh dari commit arsip dengan `git rev-parse HEAD`.
Checkpoint ini tidak menyimpan data produksi Pro.

## Keterbatasan dan roadmap

- V1.1 Beta memakai master Tangerang resmi untuk validasi layout halaman dan
  posisi bulatan. Uji kamera fisik Android dan Safari iPhone, termasuk
  fokus, flash, perubahan orientasi dan Auto Capture.
- V1.2 Validation mengumpulkan foto anonim berlabel, mengukur akurasi serta
  tingkat penolakan dan menguji regresi serta memori dengan beban realistis.
- V1.3 Release Candidate menjalankan evaluasi profesional dan menutup regresi.
- Promosi ke Pro V2.3 Stable melalui pull request terpisah dan persetujuan
  release. Lab tidak menyinkronkan perubahan ke Pro secara otomatis.

Rollback melalui revert commit Lab yang bermasalah dan deploy ulang artefak
yang lulus. Saat mengubah aset yang dicache, naikkan nama generasi cache
Lab dalam `sw.js`. Hindari mereset storage untuk rollback.

## Kalibrasi ASAS Ganjil SMP 2026/2027

| Area | Status | Bukti |
| --- | --- | --- |
| Impor fixture foto kamera | BLOCKED | Foto muncul dalam percakapan. Byte berkas belum tersedia di workspace. Fixture sumber dan JSON berkoordinat aktual belum dapat diterbitkan. |
| Kalibrasi otomatis ASAS | TESTED | Template Lab menemukan batas PG, meluruskan perspektif, menormalisasi pencahayaan, mencari 200 cincin di lima kelompok, memeriksa sela baris 5–6, dan menghasilkan overlay serta JSON provisional dari gambar yang diunggah. Tes menggunakan cetakan sintetis. |
| Orientasi | TESTED | Empat rotasi pada fixture sintetis lulus dengan bukti nomor di sisi kiri dan susunan bulatan. Teks PILIHAN GANDA dan pola huruf sebagai penanda orientasi tambahan masih perlu dikalibrasi dengan foto asli. |
| OMR dengan referensi kosong | TESTED | Fixture sintetis mencetak A–D di setiap cincin. Referensi tiap pilihan mempertahankan klasifikasi kosong untuk 1–50 soal aktif. Uji arsiran tunggal, ganda, tipis, perspektif, dan bayangan sintetis lulus. |
| Perbandingan pada foto asli | BLOCKED | Compare Engine tersedia dari tombol Uji template. Hasil pada master asli menunggu berkas; belum ada angka akurasi aktual. |

Pada foto yang menampilkan seluruh kertas, jalur provisional mencari
kotak PG di dalam gambar. Template provisional saat ini menyimpan
koordinat kanonik PG, sehingga belum mendeskripsikan transformasi
halaman penuh yang bergantung pada koordinat PG di halaman.
