# DSP File Sender

DSP File Sender adalah aplikasi web untuk mengirim file secara langsung melalui rangkaian QR Code dinamis. Target arsitektur produksi adalah **static web app**: pemrosesan file berlangsung di browser dan tidak membutuhkan server penyimpanan file.

## Hosting di GitHub Pages

Repository ini menyiapkan GitHub Actions untuk menerbitkan isi folder `public/` ke GitHub Pages setiap kali ada push ke branch `main`.

1. Buka **Settings → Pages** pada repository GitHub.
2. Pada **Build and deployment → Source**, pilih **GitHub Actions**.
3. Pastikan workflow **Deploy static site to GitHub Pages** berjalan pada tab **Actions**.
4. Setelah deployment sukses, buka URL Pages yang ditampilkan pada workflow atau halaman Settings → Pages.

Workflow: [Deploy static site to GitHub Pages](.github/workflows/pages.yml)

## Menjalankan lokal di Termux

Untuk menguji versi static tanpa menjalankan backend Node.js, masuk ke folder repository lalu jalankan:

```bash
python -m http.server 8080 --directory public
```

Buka `http://localhost:8080` pada browser perangkat yang sama.

Server Express lama tetap tersedia sebagai opsi server pengembangan:

```bash
npm install
npm start
```

## Status pengembangan

- [x] Kerangka aplikasi static HTML/CSS/JavaScript.
- [x] Navigasi mode Kirim dan Terima.
- [x] Pemilihan banyak file dan ringkasan ukuran file di browser.
- [x] Workflow deployment GitHub Pages.
- [ ] Protokol transfer dan pemecahan file menjadi chunk.
- [ ] Generator QR dinamis.
- [ ] Pemindai QR melalui kamera.
- [ ] Rekonstruksi file, checksum, dan unduhan.

**Catatan:** antarmuka saat ini adalah fondasi awal. Pemilihan file sudah bekerja di browser, tetapi transfer QR belum diimplementasikan. Pemindai kamera nantinya memerlukan secure context (GitHub Pages HTTPS atau localhost).

## Prinsip privasi

Aplikasi dirancang agar file diproses langsung di perangkat pengirim dan penerima. Tidak ada endpoint upload atau penyimpanan cloud dalam rancangan static ini.
