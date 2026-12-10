# Status pengembangan PakKom LJK Scanner Pro

## Checkpoint branch pengembangan

Audit awal melihat 63 commit yang terjangkau di clone, tanpa master PDF atau
scan LJK di nama berkas yang tercatat. HEAD awal branch
`v2.2-scanner-reconstruction` adalah `e0a7091a5661d63ee93d2a496f68dc7e32486dfd`.
GitHub Actions pada SHA awal melaporkan sukses untuk Scanner foundation
tests. Empat berkas unit baseline juga lulus secara lokal. Saat audit, HEAD
`main` dan `backup-v211-before-v22` sama, yaitu
`533efafbc086158e30d7cf715bda6953b924fa4b`, dan merupakan leluhur langsung
dari rangkaian pengembangan. Ref lokal `checkpoint/v211a` menunjuk HEAD awal
pengembangan. `scripts/vendor-opencv.mjs` belum ada pada HEAD awal.

Commit implementasi checkpoint adalah
`96baae74528311803c7e0e2ddc8e0a6cb2740837`. Arsip ZIP checkpoint memuat
seluruh berkas pada commit status pengembangan. Untuk milestone yang
tercantum berikut, prosedur rollback berlaku menggunakan cabang cadangan
produksi atau SHA awal pengembangan, sesuai target pemulihan. Rincian
arsitektur dan penyimpanan ada di [scanner-architecture.md](scanner-architecture.md).

| Fase | Status | Perubahan dan bukti | Keterbatasan dan pekerjaan berikutnya |
| --- | --- | --- | --- |
| 0 Audit dan perlindungan | PASSED | Checkout cocok dengan HEAD remote. Baseline, cabang cadangan, skema data, workflow, dan penyajian statis GitHub Pages diperiksa. Tidak ada manifest PWA terpisah pada baseline. | Deployment produksi belum diuji ulang. |
| 1 Runtime | TESTED | Distribusi resmi OpenCV 4.10.0, pemeriksaan SHA-256, loader, service worker. Node menjalankan Mat, GaussianBlur, Canny, kontur, dan warp. Chromium melakukan *cold initialization* tanpa jaringan dari cache di subpath. | Uji Safari iPhone, Android fisik, kuota browser, dan waktu startup. |
| 2 Dokumen | TESTED | `document.mjs`, `geometry.mjs`, dan `engine.test.mjs`. Fixture mencakup normal, miring, perspektif ekstrem, dua latar, terpotong, kotak internal, dua lembar dan tanpa dokumen. Validasi identitas akhir memakai struktur template. | Uji tepi berkontras rendah, lipatan, dan foto nyata. |
| 3 Kamera | INTEGRATED | `camera.mjs` dipakai dari `index.html`. Mode simulasi Chromium menguji stream, foto, dan cleanup. Preview masih menggunakan jadwal dan seleksi frame aplikasi. | Uji izin, orientasi, penutupan, ImageCapture dan Auto Capture pada perangkat fisik. Live belum mendeteksi area PG terpotong secara langsung. |
| 4 Orientasi dan jalur ganda | TESTED | `engine.mjs` membandingkan jalur PG dan halaman penuh, menggunakan anchor, menggabungkan duplikat. Uji empat rotasi PG, proyeksi halaman, dan ketidakpastian saat anchor hilang. | Membutuhkan desain anchor berdasarkan master dan metrik dataset nyata. |
| 5 Enhancement | TESTED | `enhancement.mjs`, uji gradien, bayangan sintetis dan noise. Foto sumber tidak dimodifikasi. | Tambah kasus refleksi, lipatan, bekas hapus, dan bayangan tangan nyata. |
| 6 Template | BLOCKED | `template.mjs` mengunci kalibrasi Tangerang dan mendefinisikan fixture 50 × 4. Uji 10, 20, 30, 40 dan 50 soal aktif menggunakan grid sama. | Butuh PDF master atau scan datar lengkap. Belum ada koordinat produksi. |
| 7 Adaptive OMR | TESTED | `omr.mjs` dengan status dan alasan. Uji arsiran jelas, tipis, kosong, dan ganda. Legacy tersedia sebagai pembanding. | Belum tersambung ke penilaian baru atau daftar verifikasi baru. Ukur false acceptance menggunakan foto nyata. |
| 8 Performa | INTEGRATED | `scan-worker.js`, `preview.mjs`, transferable buffer, single-flight, fallback CPU, pembatalan worker, dan timing tahap inti. Chromium offline memeriksa eksekusi worker. | Efisiensi pada foto besar, memori lintas pemindaian, OffscreenCanvas, dan timing capture/render belum dibuktikan. |
| 9 Integrasi aplikasi | INTEGRATED | `index.html`, `sw.js`, dan mode diagnostik `?scanner=reconstruction`. Mode diagnostik memblokir penilaian baru, legacy tetap default. Chromium menanam fixture pada V2.1.1, menguji upgrade cache aplikasi, lalu membaca data secara offline. Uji PDF.js lokal 4.10.38 dan decoding gambar dari galeri lulus offline. | Perlu tes regresi galeri dan PDF dengan dokumen nyata, koreksi ulang, dan penyimpanan hasil ujian lengkap. |
| 10 Regresi | IN PROGRESS | Enam berkas tes Node lulus, termasuk enam subtes di `engine.test.mjs`. Skrip Chromium meliputi subpath, offline, worker, upgrade cache V2.1.1, kamera simulasi, render PDF, decoding galeri dan data fixture. | Dataset minimal 100 foto anonim berlabel serta perangkat Android/iPhone belum tersedia. Perbandingan akurasi dengan V2.1.1 belum dilakukan. |
| 11 Acceptance | BLOCKED | Penguncian template dan hak simpan diuji pada jalur baru. | Belum ada dasar untuk menilai target 98% PG, 99% orientasi, 99,5% OMR jelas, atau maksimal 2% koreksi manual. |
| 12 Release V2.3 | BLOCKED | Checkpoint branch pengembangan dan rollback baseline tersedia. | Release membutuhkan pengujian kriteria penerimaan, smoke test terpisah, dan verifikasi fisik. Tidak ada tag atau ZIP release stabil. |
| 13 Pengembangan lanjutan | NOT STARTED | Metadata template menyediakan ID, versi, koordinat, grup dan status kalibrasi. | Dokumentasi fitur Custom dan Smart Hybrid menunggu scanner utama stabil. |

## Menjalankan ulang tes

```sh
find scanner scripts tests \( -name '*.mjs' -o -name '*.js' \) -print0 | xargs -0 -n 1 node --check
node --check sw.js
node scripts/vendor-opencv.mjs
node --test tests/*.test.mjs
node tests/engine.test.mjs
node scripts/test-browser.mjs
```

Skrip browser memakai Chromium dan server loopback. CI menggunakan
`PAKKOM_CHROMIUM=google-chrome`. Kamera browser dalam skrip merupakan
perangkat simulasi. Perangkat fisik tetap wajib untuk penerimaan release.

## Pengukuran checkpoint

Node 24.22.3 pada mesin Cloud, PG sintetis 800 × 295, runtime sudah
diinisialisasi, satu pengukuran per jumlah soal aktif 10/20/30/40/50.
Median **151 ms**, p95 nearest-rank **152 ms**, maksimum **152 ms**,
dengan **5 pengukuran**. Durasi mencakup tahap inti di `scanSheet`.
Durasi kamera, pemuatan awal WASM, rendering UI, dan perangkat fisik
belum diukur dalam benchmark ini. Sampel ini tidak mengukur akurasi
foto asli atau kinerja relatif terhadap V2.1.1.

Setelah bahan tersedia, kalibrasi dari master, jalankan dua mesin terhadap
foto dan ground truth yang sama, laporkan pembilang dan penyebut termasuk
seluruh penolakan, lalu lanjutkan tes kamera dan smoke test kandidat.
