# Luma Booth

Studio photobooth responsif berbasis Next.js. Kamera, editor, dan penyusunan JPG berjalan di browser; penggunaan studio tidak memerlukan akun.

## Fitur yang sudah diimplementasikan

- Tujuh layout: Solo, Classic strip, Kisi 2 × 2, Duo portrait, Triptych, Film contact, Chaos grid.
- Jumlah capture, thumbnail, crop guide aktif, dan hasil cetak memakai satu definisi geometri.
- Timer 0/3/5/10 detik; jeda/lanjut/berhenti termasuk selama Live Photo direkam.
- Preview hasil setiap foto; hapus atau ulang satu slot tanpa menggeser foto lainnya.
- 14 filter, empat bingkai, pilihan stiker dan kecerahan. Pengaturan memperbarui hasil cetak.
- Preview Live Photo lewat hover, keyboard atau sentuhan; tombol unduh video terpisah. Unduhan klip adalah video sumber tanpa filter/crop, sementara preview mengikuti crop slot dan filter editor.
- JPG gabungan dan Web Share bila browser mendukung. Ekspor lengkap menunggu semua slot terisi.
- Foto, klip, layout dan editor tersimpan di IndexedDB sampai 24 jam dari foto terakhir. Membuka ulang atau mengedit filter tidak memperpanjang masa simpan. Draft lama localStorage dimigrasikan.
- Login email/OAuth dan halaman akun tersedia dalam kode. Konfigurasi provider diperlukan; Google belum diaktifkan pada konfigurasi lokal yang diperiksa.

## Menjalankan

```powershell
npm.cmd install
npm.cmd run dev
```

Buka http://localhost:3000. Akses dari perangkat lain memerlukan HTTPS dan izin kamera. Jangan memakai alamat IP HTTP LAN untuk menguji izin kamera ponsel.

Jika checkout baru belum mempunyai `.env.local`, salin `.env.example` dan isi konfigurasi Supabase untuk Auth. Studio lokal tetap bisa digunakan tanpa Supabase. Jangan commit kredensial. Secret/server key tidak boleh memakai prefix `NEXT_PUBLIC_`.

## Validasi

```powershell
npm.cmd run lint
$env:NEXT_BUILD_DIR='.next-build'
npm.cmd run build
Remove-Item Env:NEXT_BUILD_DIR
npm.cmd run test
```

Tes memakai Chrome yang terpasang dan kamera Canvas simulasi tanpa meminta webcam fisik. Playwright otomatis menjalankan server lokal bila belum ada. Untuk WebKit:

```powershell
npx.cmd playwright install webkit
$env:PW_BROWSER='webkit'
npm.cmd run test
Remove-Item Env:PW_BROWSER
```

Laporan browser: `playwright-report/index.html`. Bukti screenshot/trace: `test-results/`. Lihat `docs/qa-2026-11-21.md` untuk hasil dan batas pengujian.

## Status rilis

Ini belum rilis produksi premium. Checkout dikunci oleh `src/lib/billing/availability.ts` karena entitlement fitur premium dan cloud storage belum diimplementasikan. Jangan membuka gate hanya untuk menerima pembayaran. Kode Midtrans, verifikasi webhook dan tabel Supabase dipertahankan untuk pengembangan berikutnya.

Cloud sync, AR, GIF, video kolase, ekspor 4K, offline service worker, serta paket App Store/Play Store belum tersedia. WebKit desktop bukan pengganti uji di iPhone/iPad fisik.

## Struktur penting

- `src/features/editor/layouts.ts`: geometri layout/crop bersama.
- `src/features/editor/canvas.ts`: filter dan komposisi hasil.
- `src/features/camera/Photobooth.tsx`: alur studio dan capture.
- `src/features/camera/capture.ts`: timer yang bisa dijeda, snapshot, recorder.
- `src/features/camera/FramePreview.tsx`: playback dan kontrol per slot.
- `src/features/camera/draft.ts`: penyimpanan, validasi, TTL dan migrasi.
- `DESIGN.md`: keputusan visual dan interaksi.
- `docs/step-*.md`: catatan fase awal; gunakan README dan laporan QA untuk status implementasi terkini.
