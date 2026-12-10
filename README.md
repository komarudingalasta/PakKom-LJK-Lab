# PakKom LJK Lab V1.0 Alpha

Scanner Testing Laboratory untuk percobaan kamera, galeri, PDF, kalibrasi
template, dan perbandingan mesin pemindai LJK. Data, foto, serta template
diproses di browser. Alpha ditujukan untuk pengujian, dan hasilnya belum
layak dipakai untuk penilaian ujian produksi.

## Mulai dari HP

1. Buka [PakKom LJK Lab](https://komarudingalasta.github.io/PakKom-LJK-Lab/) lewat HTTPS. Pilih **Compare Engine → Contoh sintetis** untuk mencoba kedua mesin tanpa mengunggah foto.
2. Pilih **Live Scanner → Buka kamera** dan izinkan akses kamera. Gunakan **Ambil foto** atau pilih **Otomatis**. Tutup kamera untuk menghentikan stream.
3. Pilih **Galeri** untuk membuka satu atau beberapa gambar. Di **PDF Scanner**, pilih berkas, lalu satu halaman atau semua halaman.
4. Gunakan **Template Lab** untuk master anonim. Lihat [panduan kalibrasi](docs/TEMPLATE_LAB.md).
5. Buka **Diagnostics** untuk dataset lokal, label, perbandingan, dan ekspor. Default ekspor memakai nomor sampel tanpa nama berkas atau gambar.

## Pengembangan

- [Status pengembangan dan deploy](docs/DEVELOPMENT_STATUS.md)
- [Arsitektur dan isolasi](docs/scanner-architecture.md)
- [Lisensi dan versi runtime](docs/opencv-runtime.md)
- [Pengujian](docs/TESTING.md)
- [Changelog](CHANGELOG.md)
