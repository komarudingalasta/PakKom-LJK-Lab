# V1.8.1 — Smart Auto Capture

Deteksi multi-frame (3 frame cocok dalam 1,5 detik), toleransi gerak 3,5%, pemilihan frame berdasarkan dukungan batas dan ketajaman, overlay diperhalus, canvas preview digunakan ulang. Foto manual tetap tersedia. Tidak ada migrasi database. Pengujian kamera fisik diperlukan.

# V1.8 — Adaptive Professional Edition

Adaptive OMR dari Free V3.0.1, verifikasi kosong/ganda/meragukan, pilihan foto langsung. Antrean lama dengan jawaban kosong tanpa alasan perlu diperiksa ulang. Database tidak dimigrasikan. Backup sebelum update. Belum diuji di perangkat nyata.

# V1.7.5 — Photo Availability Hotfix
Rekap memeriksa blob IndexedDB aktual. Foto dan scan ulang foto lama disembunyikan jika tidak tersedia. Ganti foto & scan tetap tersedia melalui Koreksi ulang. Hapus foto asli kini benar-benar menghapus foto asli meskipun tidak ada foto koreksi. Backup dahulu.

# PakKom LJK Pro V1.7.4 — Smart Rescan

Rekap → Scan ulang atau Koreksi ulang → Scan ulang foto / Ganti foto & scan. Gunakan sensitivitas, rotasi, dan batas PG yang tersedia. Simpan setelah membandingkan hasil. ID, ujian dan identitas dipertahankan. Mode Minimal membutuhkan upload foto. Scan ulang massal belum tersedia. Backup sebelum update.

# V1.7.1 Auto Rotation Fix

Orientasi kotak PG dibandingkan pada dua arah sisi panjang berdasarkan cincin dan tinta nomor. Foto dan koordinat diputar bersama sebelum pembacaan. Jika selisih skor kecil, masuk penyesuaian manual; antrean tidak menyimpan hasil tersebut otomatis. Foto hasil koreksi mengikuti orientasi baru. Ambang heuristik belum divalidasi pada perangkat atau PDF asli.

# PakKom LJK Scanner Pro V1.1 (development)
Buat repository baru pakkom-ljk-pro, upload index.html dan sw.js ke root, aktifkan Pages dari main / root. Jangan timpa repository publik lama. GitHub Pages publik bukan akses pribadi.

Scan Massal menerima foto dan PDF (satu LJK per halaman). PDF.js 4.10.38 dimuat dari CDN jsDelivr; internet diperlukan untuk PDF, tidak dijamin offline. Foto, antrean IndexedDB dan rekap lokal tidak memerlukan server. Format nama file 9F-01.jpg atau PDF satu halaman; PDF multi halaman menggunakan kelas default dan urutan yang dikonfirmasi atau input manual. Pilih file, metode identitas, mulai, periksa hasil, simpan semua valid. Jeda berlaku setelah item berjalan selesai. Antrean terpisah dari versi publik. Backup rekap lama dapat direstore, tetapi mengganti rekap Pro.

Status: prototipe pengembangan, pemeriksaan sintaks saja. Uji perangkat, PDF, deteksi dan penyimpanan sebelum penggunaan nyata. PDF gagal saat CDN tidak tersedia; pilih gambar sebagai alternatif. Jangan gunakan data siswa asli untuk pengujian awal.

Hotfix 1: inisialisasi halaman dipindahkan setelah deklarasi kamera dan binding antrean.

V1.1: Database Siswa, impor XLSX (sheet pertama) / CSV, template dan ekspor, pencocokan kelas/absen, filter belum scan, backup biodata. NIS opsional; gunakan format teks untuk nol awal. Impor XLSX memerlukan browser modern dengan DecompressionStream; CSV alternatif.

## V1.2 Burgundy
Tema burgundy, dashboard ujian aktif dan statistik database siswa. Mesin scanner dan namespace penyimpanan V1.1 dipertahankan. Tombol PDF membuka antrean impor yang sama dengan Scan Massal.

## V1.4 Smart Detection
Basis V1.2 Burgundy. Foto halaman landscape diputar ke portrait sebelum pencarian; orientasi akhir tetap ditentukan pola PG. Pencarian 800 px / 18 garis lalu 1100 px / 28 garis jika gagal; sampel pola sebelum validasi penuh. PDF dirender berlatar putih. Decoder foto bersama dengan orientasi EXIF bila didukung. Auto Capture mencoba ImageCapture.takePhoto dan fokus kontinu jika didukung; fallback frame video. Ambang ketajaman dan waktu stabil dinaikkan. Batas manual awal mengikuti perkiraan posisi PG pada halaman utuh. Data lokal tidak diubah. Pemeriksaan sintaks saja; uji PDF asli, foto, kamera dan kecepatan pada perangkat sebelum penggunaan.

## V1.5 Focus Scanner
Deteksi PG langsung pada empat orientasi tanpa memaksa portrait. Penyaringan geometri dan pola bulatan diperketat; penilaian orientasi diperkuat. Pengujian PDF masih parsial; jangan gunakan nilai tanpa memeriksa keselarasan.

## V1.6 Exam Manager
- Menu Ujian: buat, pilih, duplikasi pengaturan. Nama unik dan tidak dapat diubah setelah disimpan; rekap lama tetap berdasarkan nama ujian.
- Import XLSX/CSV (No. Soal, Kunci, Benar, Salah, Kosong); nomor berurutan 1–50, A–D. Bobot opsional. Simpan setelah import.
- Unduh template dan kunci. Backup mencakup konfigurasi ujian. Konfigurasi aktif lama dimigrasikan; kunci ujian historis yang sudah tidak tersimpan tidak dapat dipulihkan.
- Selesaikan/hapus antrean sebelum berpindah ujian. Nilai lama tidak dihitung ulang otomatis. Mesin deteksi tidak berubah.
- Arsip, hapus ujian dan hitung ulang nilai belum tersedia.

## V1.7 Smart Correction
Verifikasi hanya ganda; arsiran tipis mengikuti ambang sensitivitas. Antrean otomatis menyimpan hasil valid jika opsi aktif. Identitas belum lengkap, duplikat dan batas tidak valid tetap perlu ditangani. Pindai ulang gagal untuk item dengan halaman tersedia. Mesin deteksi tidak diubah.

## V1.7.2 Storage Optimization
- Ujian > Pengelolaan penyimpanan: Hemat (default), Lengkap, Minimal. Mode berlaku untuk hasil baru; foto lama tidak otomatis dihapus.
- Foto arsip maksimum 1600 px, JPEG 75%; resolusi deteksi tidak berubah. Foto sementara untuk review tetap resolusi awal agar koordinat tidak bergeser.
- Item antrean tersimpan melepaskan file dan gambar sementara; PDF tetap diperlukan selama ada halaman belum tersimpan. Antrean lama dibersihkan saat dimuat.
- Cek ukuran media (estimasi antrean) dan penggunaan origin jika browser mendukung. Origin dapat mencakup aplikasi lain di domain yang sama.
- Pembersihan foto per ujian atau semua ujian memerlukan konfirmasi. Backup JSON mendukung foto opsional. Jangan hapus data situs browser.
- Pengujian: sintaks JS dan service worker serta integritas ZIP; belum diuji pada HP, IndexedDB nyata, restore, atau PDF 36 halaman. Penghematan aktual belum diukur.

## V1.7.3 Re-Correction & Storage Manager
- Rekap > Koreksi ulang: edit jawaban, skor, identitas dan esai; ujian tetap sama. Jawaban lengkap dan kunci diperlukan untuk kalkulasi.
- Pengaturan penyimpanan: bersihkan data aman, hapus antrean/PDF, hapus salinan koreksi jika foto bersih dan koordinat tersedia, hitung ulang PG per ujian.
- Hasil baru menyimpan satu foto bersih (Hemat terkompresi, Lengkap resolusi pemindaian, Minimal tanpa foto); anotasi dibuat saat dibuka. Foto lama tanpa koordinat dipertahankan. Backup dahulu.
- Belum ada deteksi ulang dari rekap, reset total, atau migrasi otomatis foto lama. Pengujian sintaks saja; uji perangkat diperlukan.
