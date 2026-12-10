# Arsitektur PakKom LJK Lab

Input kamera, gambar, dan halaman PDF menjadi kanvas sumber yang sama.
`scanner/preview.mjs` meneruskan piksel dan opsi template ke worker dengan
transferable buffer. Inisialisasi OpenCV hanya sekali per konteks. Fallback
thread utama tetap tersedia. Kamera memproses frame kecil untuk preview.
Auto Capture menggunakan cakupan geometri, cahaya, ketajaman, dan stabilitas.
Kamera dan stream dihentikan saat layar ditutup atau berpindah menu.

Reconstruction menguji kandidat kertas penuh dan PG langsung. Pipeline
mengoreksi perspektif, menguji empat orientasi, menjajarkan tiap grup secara
terbatas, meningkatkan kontras, dan mengklasifikasikan OMR. Compare Engine
memakai kanvas yang sama untuk menjalankan algoritme V2.1.1 yang diekstrak
dari `533efafbc086158e30d7cf715bda6953b924fa4b`. Adaptasi melepas UI,
penyimpanan, rotasi presentasi, dan penilaian ujian. Sensitivitas Legacy
mengikuti nilai default 25. Overlay Legacy memakai koordinat gambar awal.

## Isolasi penyimpanan

| API | Ruang nama Lab |
| --- | --- |
| Local Storage | Awalan `pakkom-lab:` |
| IndexedDB | `pakkom-lab-datasets-v1`, store `samples` |
| Cache Storage | Awalan `pakkom-lab-shell-` |
| Service worker | URL dan scope relatif terhadap root Lab |
| Session Storage | Aplikasi tidak menulis ke API ini |

Reset mengosongkan store Lab dan menghapus kunci konfigurasi berawalan Lab.
Update service worker menghapus generasi cache Lab sebelumnya. Semua aset
runtime menggunakan URL relatif dan dicache bersama. APK atau hosting
lain tidak diperlukan. Database, log, dan fixture peramban Pro tetap
di luar operasi Lab meskipun origin sama.

Dataset lokal menyimpan blob, label kondisi dan orientasi, grup, halaman
PDF, serta ground truth. Untuk impor, pakai larik JSON berisi
`data` berupa data URL PNG/JPEG/WebP/PDF, dan properti opsional
`page`, `orientation`, `condition`, `group`, `truth`.
Truth memakai nomor soal sebagai kunci dan `A`, `B`, `C`, `D`,
`blank`, `multiple`, atau `uncertain` sebagai nilai. Anonimkan gambar
sebelum membagikan dataset. Export diagnostik tidak mengekspor blob gambar.
