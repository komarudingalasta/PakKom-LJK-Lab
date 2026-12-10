# Template Lab

Fixture bawaan memakai 50 soal fisik, lima kelompok, 10 baris per kelompok,
dan empat bulatan A–D per baris. Status **synthetic** mengidentifikasi
geometri contoh. Mengubah jumlah soal aktif memotong hasil evaluasi;
posisi 200 bulatan tetap sama.

Untuk master LJK Kota Tangerang, unggah gambar anonim atau pilih halaman PDF.
Putar master agar tegak, lalu pilih sudut PG searah jarum jam mulai dari kiri
atas. Tombol **Koreksi perspektif** menghasilkan crop PG kanonik. Zoom memakai
slider, dan area gambar dapat digeser melalui scroll. Tombol **Cari kandidat
bulatan** mencocokkan lingkaran secara lokal di sekitar posisi awal. Gunakan
geser grup jika posisi awal meleset jauh. Pilih nomor soal dan A–D untuk
memindah pusat dengan sentuhan atau memasukkan X, Y, dan radius.

Pastikan setiap grup dan nomor sesuai dengan cetakan master. Tambahkan
setidaknya tiga penanda gelap asimetris yang berbeda. **Validasi & simpan**
memeriksa koordinat, mapping, tumpang tindih, anchor, dan cakupan lingkaran
tiap grup. Draft dapat disimpan sebelum validasi. Import JSON yang berstatus
calibrated kembali menjadi draft agar bukti master diverifikasi di perangkat.
Untuk membuka master tanpa mereset mapping hasil import, gunakan **Muat
gambar verifikasi**. Template yang divalidasi melalui proses ini adalah
kalibrasi eksperimen untuk Lab.

Koordinat bulatan dan anchor dinyatakan dalam piksel relatif terhadap crop
PG kanonik. Default 800 × 295 untuk PG. Metadata page ikut disimpan agar
format kompatibel dengan mesin sumber. Penjajaran halaman penuh Tangerang
dengan ukuran master aktual termasuk validasi Beta.

## Master kamera ASAS Ganjil SMP 2026/2027

Unggah **master kosong**, kemudian tekan **Kalibrasi otomatis ASAS 2026/2027**.
Algoritme mencari batas PG dan menguji empat orientasi. Posisi nomor soal
di sisi kiri, lima kelompok, serta sela yang lebih lebar antara baris 5
dan 6 dipakai untuk memeriksa hasil pencarian cincin.

Periksa grid 200 bulatan pada overlay. Gunakan **Validasi & simpan** untuk
menyimpan template provisional secara lokal, **Export JSON** untuk
koordinat dan referensi kosong per pilihan, atau **Unduh overlay PNG**
untuk pemeriksaan visual. **Uji template** menjalankan kedua mesin pada
crop kanonik yang sama. Jika geometri diubah manual, referensi kosong
dihapus karena sampelnya perlu diambil ulang.

Status provisional hanya dipakai untuk pengujian Lab. Foto kosong asli
harus dipakai untuk memastikan cetakan A–D tidak dianggap sebagai
arsiran, kemudian hasilnya diperiksa pada foto independen.
