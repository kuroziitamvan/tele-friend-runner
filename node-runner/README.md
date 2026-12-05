# Kurozi Telegram Node Runner

Paket ini menjalankan **polling Telegram di Node.js** pada panel hosting. Semua perintah bot dan stok tetap diproses oleh aplikasi Lovable yang sekarang, memakai database yang sama. Paket ini tidak menyalin, menghapus, atau menyimpan daftar stok.

## Kebutuhan

- Node.js 20 atau lebih baru.
- Panel hosting yang bisa menjalankan perintah `npm start` sebagai satu proses tetap.
- Aplikasi `https://tele-friend-runner.lovable.app` tetap aktif.
- Jalankan hanya satu salinan runner untuk bot ini.

## Pasang di panel

1. Unggah dan ekstrak isi ZIP ke aplikasi Node.js di panel.
2. Pilih Node.js 20+ dan jalankan `npm start` (tidak ada paket tambahan yang perlu dipasang).
3. Isi variabel rahasia berikut melalui pengaturan environment panel—jangan masukkan ke chat atau commit ke file:
   - `TELEGRAM_BOT_TOKEN`: token bot yang juga dipakai koneksi Telegram. Rahasia Lovable tidak otomatis tersedia di panel, jadi masukkan nilainya secara privat di panel.
   - `TELEGRAM_API_KEY`: nilai rahasia koneksi Telegram yang sama dengan yang dipakai aplikasi Lovable.
   - `TELEGRAM_PROCESSOR_URL`: opsional; default-nya alamat handler produksi yang sudah ada.
4. Jika Telegram masih mengirim ke webhook lama, set `TAKEOVER_WEBHOOK=true` untuk beralih ke polling. Runner akan menghapus alamat webhook lama **tanpa membuang update yang masih tertunda**. Setelah itu jangan aktifkan webhook bersamaan dengan polling.
5. Pastikan proses panel menunjukkan `Node runner connected`. Bila ada error, perbaiki environment panel sebelum mencoba lagi.

## Menjaga stok tetap utuh

Stok tetap berada di database aplikasi yang sekarang. Runner hanya meneruskan update Telegram melalui HTTPS ke handler bot yang sudah ada; kredensial database istimewa dan isi stok tidak dimasukkan ke ZIP. Jangan menghapus tabel, mengganti proyek backend, atau menjalankan salinan handler kedua.

## Catatan operasional

- Jika handler Lovable tidak bisa dihubungi, runner mempertahankan cursor update dan mencoba lagi dengan jeda bertahap.
- Cursor Telegram disimpan di `.telegram-poll-offset`. Pastikan direktori aplikasi panel tetap tersimpan saat proses dimulai ulang.
- Bot API dan handler dapat mengirim ulang update jika proses berhenti tepat di antara pemrosesan dan penyimpanan cursor; hindari menjalankan lebih dari satu salinan.
- Untuk kembali ke webhook, hentikan runner terlebih dahulu, lalu aktifkan kembali webhook melalui alur yang biasa dipakai aplikasi.
- Log runner hanya menampilkan status/kode error, bukan token atau isi pesan.

## Tes lokal

```sh
npm test
```