# Luma Booth

Studio photobooth responsif berbasis Next.js. Kamera, editor, dan penyusunan JPG berjalan di browser; penggunaan studio tidak memerlukan akun.

## Fitur yang sudah diimplementasikan

- Delapan layout dasar termasuk Solo, Strip 3 Foto dan Duo portrait. Buka Bingkai → Kolase untuk delapan desain tambahan.
- Jumlah capture, thumbnail, crop guide aktif, dan hasil cetak memakai satu definisi geometri.
- Timer 0/3/5/10 detik; jeda/lanjut/berhenti termasuk selama Live Photo direkam.
- Preview hasil setiap foto; hapus atau ulang satu slot tanpa menggeser foto lainnya.
- Impor foto dari galeri, ubah urutan, atur potongan per foto, atau batalkan perubahan. Pilihan editor meliputi 14 filter dengan pengatur intensitas, bingkai klasik dan vintage, posisi stiker, kecerahan, teks, tanggal, dan warna kertas.
- Kamera berhenti ketika hasil ditampilkan. Gunakan sakelar Kamera untuk kembali melihat pratinjau. Mode hemat daya meminta resolusi 640 × 360 dan mematikan Live Photo.
- Preview Live Photo lewat hover, keyboard atau sentuhan; tombol unduh video terpisah. Unduhan klip adalah video sumber tanpa filter/crop, sementara preview mengikuti crop slot dan filter editor.
- Ekspor JPG, bagikan melalui Web Share, atau unduh ZIP berisi JPG gabungan, foto asli, serta klip jika ada. Live Strip membuat video kolase singkat dari klip dan foto diam pada browser yang mendukung perekaman Canvas.
- Foto, klip, layout dan editor tersimpan di IndexedDB sampai 24 jam dari foto terakhir. Membuka ulang atau mengedit filter tidak memperpanjang masa simpan. Draft lama localStorage dimigrasikan.
- Sesi baru mengarsipkan sesi aktif di Memori. Favorit menyimpan pilihan template di browser. Untuk menyimpan hasil di luar masa 24 jam, masuk ke akun dan pilih Simpan ke akun. Penyimpanan akun memerlukan bucket privat `account-memories` dan kebijakan akses Supabase.
- Foto bersama memakai Supabase Realtime Broadcast. Kedua perangkat perlu membuka ruang yang sama pada saat yang sama. Hanya bagikan undangan kepada orang tepercaya. Semua pemegang tautan di ruang dapat melihat foto yang dikirim secara manual, termasuk bagian di luar crop. Klip tidak dikirim.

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

Untuk menguji Foto bersama dengan dua browser, gunakan proyek Supabase yang mendukung Realtime. Pengujian ini mengirim gambar simulasi ke ruang acak.

```powershell
$env:LUMA_ROOM_TEST='1'
npx.cmd playwright test -g "two browsers"
Remove-Item Env:LUMA_ROOM_TEST
```

Laporan browser ada di `playwright-report/index.html`. Screenshot dan trace tersimpan di `test-results/`.

## Status rilis

Checkout tetap dikunci oleh `src/lib/billing/availability.ts` hingga pengaturan hak akses premium siap. Kode Midtrans, verifikasi webhook dan tabel Supabase dipertahankan untuk pengembangan berikutnya.

Sinkronisasi otomatis draf antarperangkat, AR, GIF, ekspor 4K, offline service worker, serta paket App Store/Play Store belum tersedia. Pengujian kamera di iPhone dan iPad fisik masih diperlukan.

## Struktur penting

- `src/features/editor/layouts.ts`: geometri layout/crop bersama.
- `src/features/editor/canvas.ts`: filter dan komposisi hasil.
- `src/features/camera/Photobooth.tsx`: alur studio dan capture.
- `src/features/camera/capture.ts`: timer yang bisa dijeda, snapshot, recorder.
- `src/features/camera/FramePreview.tsx`: playback dan kontrol per slot.
- `src/features/camera/draft.ts`: penyimpanan, validasi, TTL dan migrasi.
- `DESIGN.md`: keputusan visual dan interaksi.
- `docs/step-*.md`: catatan fase awal; gunakan README dan laporan QA untuk status implementasi terkini.
