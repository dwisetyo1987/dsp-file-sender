# DSP File Sender

DSP File Sender adalah aplikasi web static untuk mengirim file antarperangkat melalui QR Code dinamis. File diproses di browser; tidak ada server upload atau penyimpanan cloud.

## Fitur saat ini

- Pilih satu file atau beberapa file.
- Satu file dikirim dalam format aslinya; beberapa file dikemas menjadi ZIP.
- QR Ready berisi metadata sesi, jumlah chunk, ukuran, dan SHA-256 payload.
- QR Data ditampilkan berurutan dan berulang sampai pengirim menekan STOP.
- Slider mengatur interval pergantian QR dari 300–2.000 ms; default 1.000 ms.
- Estimasi satu putaran diperbarui langsung saat slider digeser.
- Penerima memindai QR Ready dan QR Data melalui kamera.
- Chunk disimpan berdasarkan nomor urut; duplikat diabaikan dan chunk yang terlewat ditangkap pada putaran berikutnya.
- Penerima menyusun ulang payload dan memvalidasi SHA-256 sebelum menampilkan hasil.
- Gambar ditampilkan sebagai preview; transfer multifile menghasilkan unduhan ZIP.

## Cara menggunakan

1. Buka aplikasi di dua perangkat melalui URL GitHub Pages.
2. Pada perangkat penerima, pilih Terima lalu tekan Mulai kamera.
3. Pada perangkat pengirim, pilih file lalu tekan Siapkan QR.
4. Penerima arahkan kamera ke QR Ready pada layar pengirim.
5. Pengirim tekan KIRIM. QR Data akan berulang terus.
6. Penerima berhenti memindai otomatis setelah semua chunk diterima dan SHA-256 cocok.
7. Penerima dapat melihat preview gambar atau mengunduh file/ZIP.
8. Pengirim menekan STOP untuk menghentikan transmisi secara manual.

## Dependensi browser

- qrcode-generator untuk membuat QR.
- html5-qrcode untuk membaca QR melalui kamera.
- JSZip untuk mengemas beberapa file.

Library dimuat melalui CDN. File pengguna tidak diunggah ke CDN; CDN hanya menyediakan kode library.

## Batasan versi ini

- Kamera memerlukan HTTPS atau localhost.
- Ukuran chunk awal ditetapkan 400 byte untuk menjaga payload QR relatif ringkas.
- Estimasi durasi bersifat nominal; waktu rendering dan pembacaan kamera tidak termasuk.
- Chunk penerima masih disimpan di memori halaman. Jika halaman dimuat ulang atau ditutup sebelum COMPLETE, penerimaan harus dimulai kembali.
- Tidak ada komunikasi balik. Pengirim tidak mengetahui kapan penerima COMPLETE dan harus dihentikan manual.
- Perlu pengujian nyata antarperangkat Android sebelum dianggap stabil untuk file besar.

## Hosting di GitHub Pages

Workflow GitHub Actions menerbitkan isi folder public/ ke GitHub Pages setiap kali ada push ke branch main.

1. Buka Settings → Pages pada repository.
2. Pada Build and deployment → Source, pilih GitHub Actions.
3. Periksa workflow Deploy static site to GitHub Pages pada tab Actions.

## Menjalankan lokal di Termux

```bash
python -m http.server 8080 --directory public
```

Buka http://localhost:8080 pada browser perangkat yang sama. Untuk uji kamera lintas perangkat, gunakan hosting HTTPS.

## Prinsip privasi

File diproses secara lokal di perangkat pengirim dan penerima. Aplikasi tidak menyediakan endpoint upload atau penyimpanan cloud.