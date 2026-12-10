# Pengujian

```sh
node scripts/vendor-opencv.mjs
node --test tests/*.test.mjs
node scripts/test-browser.mjs
```

Skrip browser menjalankan Chromium via CDP pada subpath Lab, menggunakan
server loopback dan profile sementara. Set `PAKKOM_CHROMIUM` jika executable
Chromium bernama lain. Tes browser memeriksa dashboard di empat viewport,
pemindaian offline, worker, Legacy, kamera simulasi, PDF, dataset, reset,
dan data sentinel Pro pada origin yang sama.

Benchmark sintetis mencatat durasi inti OpenCV secara terpisah dari
pengambilan kamera dan rendering. Diagnostics mencatat jumlah sampel gagal
dan memakai seluruh label valid sebagai penyebut akurasi, termasuk saat
mesin menolak gambar berlabel. Viewport dan stream simulasi memberi
cakupan browser. Pengujian perangkat fisik Android dan iPhone serta
dataset LJK nyata masih dibutuhkan pada Beta.
