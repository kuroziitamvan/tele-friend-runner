# Kurozi Bot Control Center

## Hasil
- Ganti halaman kosong dengan panel gelap berbahasa Indonesia: Ringkasan, Pengguna & Chat, Log Aktivitas, Peringatan, dan Pengaturan.
- Gunakan data asli saja. Bot saat ini menerima webhook Telegram, bukan proses VPS yang berjalan terus. Status proses, uptime, CPU, dan RAM akan bertuliskan **Runner belum terhubung** sampai agen asli tersedia.
- Pertahankan seluruh perintah, akun, koneksi Telegram, serta rahasia yang sudah ada.

## Akses dan data
- Login Google dengan izin admin terpisah. Akun baru tidak otomatis mendapat akses kontrol; admin pertama ditetapkan secara eksplisit.
- Simpan metadata chat/pengguna tanpa isi pesan, log terstruktur, peringatan, heartbeat, dan audit tindakan. Gunakan indeks, pembatasan akses, pencatatan atomik, serta retensi terjadwal.
- Start, Stop, Restart memerlukan konfirmasi; hasil harus berasal dari agen asli. Kegagalan dan belum tersambung ditampilkan apa adanya.

## Detail teknis
- Pertahankan TanStack Start, React, TypeScript, Tailwind dan konfigurasi proyek.
- Server functions terautentikasi memverifikasi peran admin pada setiap operasi. Integrasi runner melalui antarmuka adapter, HTTPS, kredensial server-side, timeout, validasi respons, allowlist tindakan, cooldown atomik dan audit.
- Tambahkan agen Node terpisah untuk VPS dengan unit systemd tetap, tanpa endpoint shell umum, autentikasi token, antrean kontrol, pembatasan frekuensi dan heartbeat bertanda autentikasi. Tidak dijalankan di Lovable.
- Instrumentasi pada webhook yang telah terverifikasi; tidak mengubah alur perintah bot atau memindahkan token.
- Dokumentasikan pemasangan VPS, penetapan admin, nama environment variables, serta perbedaan bot webhook dan runner. Tambahkan `.env.example` tanpa kredensial nyata.

## Verifikasi
- Tes allowlist, autentikasi agen, polling, status heartbeat dan privasi metadata.
- Periksa halaman desktop/mobile, keadaan tanpa akses/runner, dan respons API nyata; jalankan lint serta tes tersedia. Build otomatis Lovable diperiksa, bukan dijalankan manual.

## Ketergantungan pengguna
Deploy agen di VPS hanya bila memang ada proses bot persisten untuk dikendalikan. Isi URL/token agen dalam Project Settings → Secrets dan tetapkan akun admin. Bot webhook yang ada tetap berfungsi tanpa agen.