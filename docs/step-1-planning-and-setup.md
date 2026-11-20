# Langkah 1 — Perencanaan dan Setup

## Ringkasan keputusan

| Area | Keputusan awal | Alasan |
| --- | --- | --- |
| Klien | Next.js + TypeScript sebagai PWA responsif | Akses web cepat tanpa instalasi, cocok untuk desktop, tablet, dan ponsel; dapat dipasang dari browser yang mendukung PWA. |
| Kamera/editor | `getUserMedia` untuk preview; Canvas API untuk komposisi dan ekspor | Foto diproses pada perangkat sehingga interaksi tidak menunggu server. |
| Backend | Supabase Auth + Postgres + Storage | Satu layanan untuk akun, metadata, dan penyimpanan pilihan pengguna. |
| Pembayaran | Midtrans atau Xendit, diputuskan pada fase monetisasi | Keduanya menjadi kandidat lokal; desain domain tidak mengikat produk pada satu penyedia. |
| Pengalaman awal | Pengguna bisa mengambil dan mengunduh hasil dasar tanpa akun | Mengurangi hambatan mencoba produk; login diminta saat butuh sync atau fitur akun. |
| Privasi foto | Hasil tetap lokal secara default; unggah hanya atas tindakan pengguna untuk cloud sync | Mengurangi transfer data dan biaya storage, serta memberi kontrol yang jelas kepada pengguna. |

## Cakupan produk MVP

MVP berfokus pada satu alur yang selesai: izin kamera → preview → timer dan pengambilan empat foto → susunan strip vertikal → filter/frame dasar → unduh hasil. Antarmuka memakai dark mode dan menjaga preview sebagai pusat perhatian. Pengaturan akun dan sync bersifat opsional.

Tidak ada pemrosesan foto di server pada MVP. GIF/video resolusi tinggi, AR kompleks, pembayaran, dan sync lintas perangkat masuk tahap berikutnya setelah alur kamera dan ekspor dasar stabil.

## Arsitektur aplikasi

```text
Browser / PWA (desktop, tablet, mobile)
  ├─ Next.js UI dan alur kamera
  ├─ getUserMedia → preview lokal
  ├─ Canvas API → filter, layer, strip, kompresi, ekspor
  └─ Supabase client (publishable key)
       ├─ Supabase Auth
       ├─ Postgres (profil, metadata sesi/foto, langganan)
       └─ Storage (hasil yang secara eksplisit disinkronkan)

Server route / webhook (fase backend dan monetisasi)
  ├─ validasi webhook Midtrans/Xendit
  └─ pembaruan status langganan yang tervalidasi
```

Canvas bertanggung jawab atas hasil gambar final. Preview kamera tidak perlu melewati backend. Untuk efisiensi memori, implementasi editor sebaiknya memakai ukuran kerja yang sesuai target ekspor, merilis object URL/bitmap setelah dipakai, dan menghindari penyimpanan beberapa salinan full-resolution tanpa kebutuhan.

## Model data awal

Semua tabel aplikasi berada di schema `public` dan wajib memakai RLS sebelum tersedia melalui Data API.

### `profiles`

- `id uuid` — primary key sekaligus foreign key ke `auth.users.id`.
- `display_name text` — opsional.
- `created_at`, `updated_at timestamptz`.
- Tier/entitlement tidak boleh dipercaya dari input profil yang dapat diedit pengguna. Status premium berasal dari record langganan tervalidasi di server.

### `sessions`

- `id uuid` — primary key.
- `user_id uuid` — nullable agar sesi anonim/lokal tetap mungkin; untuk data cloud harus dimiliki akun terautentikasi.
- `layout_key text`, `settings jsonb` — konfigurasi layout dan editor yang tervalidasi.
- `created_at timestamptz`.

### `photos`

- `id uuid`, `session_id uuid`, `user_id uuid`.
- `storage_path text` — nullable untuk metadata yang belum disinkronkan.
- `mime_type text`, `width integer`, `height integer`, `created_at timestamptz`.
- Jangan simpan byte foto di Postgres. Unggah file hanya saat pengguna mengaktifkan sync.

### `subscriptions`

- `id uuid`, `user_id uuid`, `provider text`, `provider_customer_id text`, `provider_subscription_id text`.
- `status text`, `current_period_end timestamptz`, `updated_at timestamptz`.
- Record ini ditulis oleh backend setelah verifikasi provider; klien tidak dapat menaikkan tier dengan mengubah profil atau metadata.

Skema di atas adalah rancangan, bukan migration yang telah diterapkan. Migration pertama dibuat melalui Supabase CLI saat scaffolding backend dimulai agar nama, format, dan urutan migration konsisten dengan CLI yang terpasang.

## Batas keamanan

- Browser hanya menerima Supabase URL dan publishable key. `service_role`/secret key tidak pernah masuk bundle atau variabel `NEXT_PUBLIC_*`.
- Aktifkan RLS untuk semua tabel pada schema yang terekspos. Policy menggunakan role `authenticated` bersama pemeriksaan kepemilikan (`auth.uid() = user_id`); role saja tidak cukup sebagai pemeriksaan akses.
- Policy `UPDATE` harus membatasi baris melalui `USING` dan menjaga kepemilikan dengan `WITH CHECK`.
- Storage menggunakan bucket privat untuk foto sinkronisasi, dengan policy berdasarkan path pemilik. URL bertanda tangan dibuat seperlunya.
- Validasi webhook pembayaran di server, termasuk signature dan identitas transaksi; jangan percaya status dari redirect browser.
- Jangan gunakan `user_metadata` sebagai sumber otorisasi. Entitlement premium hanya berasal dari status yang diverifikasi server.
- Minta izin kamera ketika pengguna memulai alur kamera; jelaskan status permission dan sediakan pemulihan ketika izin ditolak atau perangkat tidak memiliki kamera.

## Struktur repo yang dituju

```text
src/
  app/                 # route, layout, halaman PWA
  components/          # komponen UI bersama
  features/
    camera/            # permission, preview, timer, capture
    editor/            # strip, filter, frame, export Canvas
    account/           # autentikasi dan profil
  lib/                 # klien Supabase, validasi, utilitas
  server/              # route handler dan verifikasi webhook
public/                # manifest, ikon, aset statis
supabase/
  migrations/          # perubahan skema terurut
docs/                  # keputusan produk dan teknis
```

## Repository dan konfigurasi

1. Catat keputusan arsitektur ini sebagai baseline repo.
2. Pada langkah implementasi berikutnya, scaffold Next.js dengan TypeScript, App Router, linting, lockfile, dan PWA manifest; pin versi dependency yang dipakai.
3. Siapkan project Supabase lokal/remote tanpa menaruh kredensial nyata ke Git. `.env.example` hanya memuat nama variabel.
4. Buat migration awal dari Supabase CLI dan tinjau RLS sebelum mengaktifkan akses klien.
5. Tambahkan CI untuk lint, type-check, dan build saat ada aplikasi yang dapat diperiksa.

## Variabel lingkungan

| Nama | Penggunaan | Paparan |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL project Supabase | Publik |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key Supabase | Publik; tetap wajib dibatasi RLS |
| `SUPABASE_SECRET_KEY` | Operasi server yang benar-benar memerlukan hak istimewa | Server saja; ditambahkan saat diperlukan |
| `MIDTRANS_SERVER_KEY` / `XENDIT_SECRET_KEY` | Integrasi pembayaran | Server saja; pilih salah satu provider |
| `PAYMENT_WEBHOOK_SECRET` | Verifikasi webhook | Server saja |

## Kriteria selesai untuk langkah 1

- Stack dan batas MVP tercatat.
- Tanggung jawab browser, Supabase, dan server dibedakan.
- Entitas data dan aturan akses awal terdokumentasi.
- Repo memiliki README, `.gitignore`, dan template env tanpa rahasia.
- Belum ada database remote yang diubah dan belum ada kredensial yang disimpan.

## Gerbang ke langkah 2

Langkah 2 adalah setup aplikasi dan inti kamera: scaffold Next.js, permission kamera, preview responsif, timer tiga detik, empat capture, dan komposisi strip di Canvas. Tahap itu menjadi dasar untuk mengevaluasi UX serta performa nyata lintas perangkat.

Lihat [implementasi langkah 2](step-2-camera-and-canvas.md) untuk status dan keterbatasan setup aplikasi.
