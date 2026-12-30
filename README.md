# DSP File Sender

Kirim file secara langsung menggunakan rangkaian QR Code dinamis.

## Menjalankan server

Memerlukan Node.js 20 atau lebih baru.

```bash
npm install
cp .env.example .env
npm start
```

Jika sertifikat TLS belum dikonfigurasi, server berjalan melalui HTTP untuk pengembangan lokal.

## Mengaktifkan HTTPS

Sediakan sertifikat TLS dan private key. Atur lokasi file di `.env`:

```env
HOST=0.0.0.0
HTTPS_PORT=8443
TLS_CERT_PATH=certs/server.crt
TLS_KEY_PATH=certs/server.key
```

Kemudian jalankan:

```bash
npm start
```

Buka `https://localhost:8443` pada perangkat yang menjalankan server, atau gunakan alamat IP LAN perangkat tersebut dari perangkat lain.

**Penting:** untuk akses kamera pada perangkat lain, browser membutuhkan secure context. Gunakan sertifikat yang dipercaya oleh perangkat klien (misalnya sertifikat dari CA tepercaya). Sertifikat self-signed biasanya menampilkan peringatan dan tidak otomatis dipercaya. Jangan pernah commit file private key atau file `.env` ke Git.

## Pemeriksaan server

Buka `/health` untuk memeriksa status server.

- HTTP lokal: `http://localhost:3000/health`
- HTTPS: `https://localhost:8443/health`
