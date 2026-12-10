# Runtime OpenCV.js

Runtime lokal berasal dari distribusi resmi OpenCV.js 4.10.0. Cache memasang
berkas aplikasi dan runtime dalam satu operasi. WASM disematkan dalam JavaScript,
sehingga tidak ada pasangan berkas WASM eksternal yang dapat berbeda versi.

| Aset | Ukuran | SHA-256 |
| --- | ---: | --- |
| `vendor/opencv.js` | 10.378.211 byte | `e9aa95159522347410aba2321a72b19a71764de737b29030a341439ab60ea724` |
| `vendor/OpenCV-LICENSE.txt` | 11.358 byte | `cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30` |

- [Distribusi OpenCV.js](https://docs.opencv.org/4.10.0/opencv.js)
- [Lisensi Apache 2.0 pada tag 4.10.0](https://github.com/opencv/opencv/blob/4.10.0/LICENSE)

Jalankan `node scripts/vendor-opencv.mjs` untuk memeriksa kedua hash. Saat
akan memperbarui runtime, unduh distribusi dan lisensi dari tag baru, periksa
perubahan lisensi dan hash, lalu perbarui versi cache dalam commit yang sama.
Service worker baru menunggu tab yang dikontrol versi sebelumnya ditutup
sebelum mengambil alih. Cache aplikasi dibersihkan saat aktivasi. IndexedDB
dan Local Storage tidak terlibat dalam pembersihan cache.

Loader memakai URL relatif terhadap modul, sehingga dapat berjalan di root
maupun subpath GitHub Pages. Loader berbagi inisialisasi satu kali per konteks
dan menangani thenable Emscripten yang mengembalikan dirinya sendiri. Worker
gagal atau timeout akan memberi kesempatan pada inisialisasi di thread utama.
Custom build belum diukur. Ukuran unduhan, ruang cache, dan waktu inisialisasi
pada perangkat referensi perlu diukur sebelum memutuskan lingkup build khusus.

## PDF.js lokal

Pemindaian PDF memakai `pdfjs-dist` 4.10.38, versi yang sebelumnya dipakai
melalui CDN. Modul dan worker berasal dari paket npm versi tersebut dan
diperiksa dengan skrip hash yang sama. Lisensi paket berada di
`vendor/pdfjs/LICENSE`. Kedua modul dicache bersama aset aplikasi.

- [Paket npm PDF.js 4.10.38](https://www.npmjs.com/package/pdfjs-dist/v/4.10.38)

Cakupan uji offline mencakup PDF dengan grafis vektor dan decoding PNG.
Dokumen yang memerlukan font eksternal atau peta karakter khusus masih
memerlukan verifikasi terpisah.

Ikon dashboard memakai enam SVG dari lucide-static 0.468.0. Berkas SVG
dan pemberitahuan lisensi ISC tersedia di `lab/icons/`.
