# Langkah 4 — Autentikasi Supabase

## Yang sudah dibuat

- Supabase browser/server client memakai `@supabase/ssr` dan publishable key.
- `proxy.ts` menyegarkan session cookies dan memvalidasi claims pada request server.
- Halaman masuk/daftar untuk email + password dan tombol Google OAuth.
- Email confirmation callback menukar auth code dengan session.
- `/account` dilindungi dengan `auth.getClaims()` dan menyediakan sign out.
- UI menampilkan keadaan belum dikonfigurasi tanpa memblokir alur photobooth anonim.
- Callback hanya menerima path relatif lokal agar parameter `next` tidak menjadi open redirect.
- Project Supabase khusus Luma Booth dibuat di region `ap-southeast-1` dengan estimasi saat dibuat `$0/bulan`; URL dan publishable key tersimpan di `.env.local` yang di-ignore Git.
- Tabel `payment_orders` dan `subscriptions` dibuat dengan RLS dan policy baca per pemilik. Pembaruan status hanya dilakukan backend melalui fungsi yang dibatasi ke role `service_role`.
- Migration SQL dibuat melalui Supabase CLI dan diterapkan ke project. Nama versinya disejajarkan dengan migration history remote.
- Endpoint server checkout Midtrans Snap dan notification webhook dibuat. Webhook mengecek SHA-512 signature, order, nominal, status sukses, dan idempotensi sebelum memberi akses 30 hari.

## Konfigurasi Supabase yang diperlukan

1. Project Luma Booth sudah dibuat dan dikaitkan ke workspace lokal.
2. Email Auth memakai URL callback `http://localhost:3000/auth/callback`; production harus menambahkan callback domain HTTPS ke allowlist.
3. Google login memerlukan OAuth Client ID/Secret dari Google Cloud Console dan pengaturan provider/redirect URI di Supabase.
4. Harga default Premium 30 hari adalah **Rp15.000**, bisa diubah melalui `PREMIUM_MONTHLY_PRICE_IDR`.
5. `.env.local` sudah berisi URL dan publishable key. Tambahkan `SUPABASE_SECRET_KEY` dan `MIDTRANS_SERVER_KEY` dari dashboard masing-masing; jangan mengirim key itu di chat atau menaruhnya pada variabel `NEXT_PUBLIC_*`.
6. Atur `MIDTRANS_ENV=sandbox` untuk development. Daftarkan `https://<domain-publik>/api/billing/midtrans/notification` sebagai URL notifikasi Midtrans; localhost tidak dapat menerima webhook dari Midtrans.
7. Dependency dan `package-lock.json` sudah tersedia; jalankan `npm run dev` untuk membuka aplikasi.

Email signup mengirim tautan konfirmasi bila konfirmasi email diwajibkan pada project. Pengguna masuk ke `/account` setelah tautan dikonfirmasi. Google login perlu provider dan redirect URI yang benar pada Supabase serta Google Cloud Console.

## Keamanan sesi dan data

- Browser menggunakan publishable key. Secret Supabase dan Server Key Midtrans hanya dibaca oleh kode server.
- Server memvalidasi identitas memakai `getClaims()`; jangan menjadikan user object dari cookie/session yang belum tervalidasi sebagai otorisasi.
- Semua tabel publik billing memakai RLS dan predicate kepemilikan `auth.uid()`. Klien tidak dapat menulis `payment_orders` atau mengubah status langganan.
- Status Premium berasal dari pembayaran terverifikasi, bukan Auth metadata atau nilai dari browser.
- Model sekarang adalah pembelian satu kali untuk 30 hari dengan perpanjangan manual. Auto-debit Midtrans tidak diaktifkan karena recurring membutuhkan persetujuan/acquiring setup merchant; lihat [panduan recurring resmi Midtrans](https://docs.midtrans.com/docs/one-click-two-clicks-and-recurring-transaction).
- Checkout belum dapat menerima pembayaran sampai key Supabase server dan Midtrans Sandbox dimasukkan ke `.env.local`; Google login perlu konfigurasi OAuth tersendiri.

## Dependency

`@supabase/ssr` dipin ke `0.12.7` dan `@supabase/supabase-js` ke `2.118.0`, mengikuti tag terbaru yang terverifikasi dari npm pada saat implementasi. Dependency dan lockfile kini sudah terpasang. `npm run lint` dan `npm run build` berhasil dijalankan.

Panduan auth mengikuti [Supabase Next.js SSR tutorial](https://supabase.com/docs/guides/getting-started/tutorials/with-nextjs). Checkout mengikuti [Snap backend integration](https://docs.midtrans.com/reference/backend-integration) dan webhook memakai [signature validation resmi](https://docs.midtrans.com/docs/https-notification-webhooks).
