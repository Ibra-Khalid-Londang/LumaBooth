# Checklist peluncuran Luma Booth

> Status 21 November 2026: studio telah diaudit ulang. Lihat [laporan QA](qa-2026-11-21.md) dan README untuk fitur terkini. Checkout dikunci sampai entitlement fitur Premium dan cloud storage benar-benar tersedia. Instruksi pembayaran di bawah adalah persiapan pengembangan, bukan fitur siap dijual.

## Yang sudah tersedia

- Aplikasi Next.js berjalan lokal dan alur kamera/editor mengolah foto di browser.
- Project Supabase `Luma Booth` sudah dibuat; tabel billing, RLS, dan RPC aktivasi pembayaran sudah diterapkan.
- Login email, jalur OAuth Google, endpoint checkout Midtrans Snap, serta endpoint notifikasi pembayaran sudah ada di kode.
- Harga checkout diset Rp15.000 untuk akses Premium 30 hari. Perpanjangan saat ini dilakukan manual.

## Jalankan dan gunakan studio lokal

1. Dari folder proyek, jalankan `npm install` satu kali.
2. Jalankan `npm run dev`, lalu buka `http://localhost:3000`.
3. Izinkan akses kamera. Untuk penggunaan dari perangkat lain atau deployment, gunakan HTTPS.
4. Pilih layout satu sampai empat foto, atur timer, ambil foto, lalu unduh hasil. Kamera dan ekspor gambar dasar tidak memerlukan login.

## Aktifkan login email

1. Di Supabase Dashboard untuk project Luma Booth, buka **Authentication → URL Configuration**.
2. Set **Site URL** ke `http://localhost:3000` untuk lokal. Tambahkan `http://localhost:3000/**` di daftar redirect URL.
3. Di **Authentication → Providers**, pastikan Email aktif. Atur konfirmasi email dan SMTP sesuai cara penggunaan yang diinginkan.
4. Uji daftar akun, konfirmasi email bila diaktifkan, masuk, lalu keluar.

## Aktifkan Google OAuth (opsional)

1. Buat OAuth Client ID bertipe Web di Google Cloud Console.
2. Tambahkan URL callback Supabase berikut sebagai **Authorized redirect URI**: `https://zrnrtmkgfxqjzeoqvnbn.supabase.co/auth/v1/callback`.
3. Di Supabase **Authentication → Providers → Google**, aktifkan provider dan masukkan Client ID serta Client Secret.
4. Tambahkan `http://localhost:3000/auth/callback` ke daftar redirect URL Supabase.
5. Setelah kredensial tersimpan, ubah `NEXT_PUBLIC_AUTH_GOOGLE_ENABLED=true` di `.env.local`, lalu restart dev server.

## Uji pembayaran di Sandbox

1. Dari Supabase Dashboard → **Project Settings → API Keys**, salin secret key server-side ke `SUPABASE_SECRET_KEY` dalam `.env.local`. Gunakan secret key; jangan gunakan publishable key untuk operasi admin.
2. Dari Midtrans Sandbox, salin Server Key ke `MIDTRANS_SERVER_KEY`. Pertahankan `MIDTRANS_ENV=sandbox` dan harga `PREMIUM_MONTHLY_PRICE_IDR=15000`.
3. Implementasikan dan uji manfaat Premium terlebih dahulu. Setelah gate `src/lib/billing/availability.ts` siap dibuka, restart Next.js, masuk ke akun, lalu uji checkout di Sandbox.
4. Untuk menerima notifikasi pembayaran, endpoint harus dapat diakses Midtrans melalui HTTPS publik. Atur URL notifikasi pembayaran ke `https://<domain-publik>/api/billing/midtrans/notification`.
5. Verifikasi status transaksi dan tanggal berakhir Premium di halaman akun setelah Midtrans mengirim notifikasi settlement.

## Deploy

1. Push source ke GitHub dan impor repository ke penyedia hosting Next.js, misalnya Vercel.
2. Set environment variables pada hosting: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `SUPABASE_SECRET_KEY`, `MIDTRANS_SERVER_KEY`, `MIDTRANS_ENV`, dan `PREMIUM_MONTHLY_PRICE_IDR`.
3. Set `NEXT_PUBLIC_SITE_URL` ke domain HTTPS publik. Tambahkan `https://<domain-publik>/auth/callback` ke daftar redirect URL Supabase.
4. Aktifkan Google OAuth dengan kredensial produksi jika dipakai. Simpan flag `NEXT_PUBLIC_AUTH_GOOGLE_ENABLED=true` hanya setelah provider Supabase siap.
5. Deploy dengan Midtrans Sandbox terlebih dahulu. Setelah alur notifikasi terverifikasi, pindah ke kredensial produksi dan `MIDTRANS_ENV=production`, kemudian atur URL notifikasi produksi.
6. Jangan pernah menaruh secret key di kode browser, `NEXT_PUBLIC_*`, repository, tangkapan layar, atau chat. Jangan aktifkan pembayaran produksi sebelum melakukan pembayaran uji dan pemeriksaan dashboard.

## Batas cakupan rilis ini

- Pembelian Premium adalah pembayaran satu kali untuk 30 hari; auto-renewal belum diaktifkan.
- Checkout belum dapat digunakan sampai secret Supabase dan Server Key Midtrans diisi pada environment server.
- Webhook Midtrans memerlukan domain publik HTTPS; `localhost` tidak dapat menerima callback provider.
- Store iOS/Android bukan target build saat ini. Aplikasi sekarang adalah web responsif/PWA-ready yang dapat dibuka dari tablet dan ponsel.
