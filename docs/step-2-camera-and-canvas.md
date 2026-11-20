# Langkah 2 — Setup Aplikasi, Kamera, dan Strip Canvas

## Implementasi

- Next.js App Router + TypeScript, dengan halaman photobooth interaktif.
- UI dark mode responsif: toolbar, studio kamera, pengaturan sesi, preview empat foto, dan action bar.
- Kamera depan diminta setelah pengguna menekan tombol; audio tidak diminta.
- Satu video stream dipakai untuk preview dan pengambilan gambar, tanpa perjalanan ke server.
- Timer tiga detik berjalan untuk tiap pengambilan; empat JPEG diambil dan disusun menjadi strip vertikal di Canvas.
- Hasil dapat diunduh sebagai JPEG atau dibagikan melalui Web Share API saat browser mendukungnya.
- Manifest web dan metadata aplikasi dasar sudah disiapkan.

## Catatan teknis

- `getUserMedia` memerlukan HTTPS atau localhost, izin kamera, dan browser yang mendukung API kamera.
- Permission ditangani dengan pesan khusus untuk akses ditolak atau kamera yang tidak ditemukan.
- Foto dan strip tetap berada di perangkat; tahap ini tidak mengunggah gambar.
- Strip memakai crop tengah dengan ukuran kerja 720 px per gambar dan kualitas JPEG. Pengaturan resolusi ekspor premium belum dibuat.
- Tool filter/stiker/frame dan pilihan layout lain masih berupa elemen UI awal; pengerjaan editor ada pada tahap fitur editor.

## Kondisi dependency

Dependency sudah terpasang dan `package-lock.json` sudah terbentuk. Dev server berhasil berjalan pada `http://localhost:3000`.

## Langkah 3 — editor

Kontrol filter, frame, stiker, pencahayaan, dan layout strip/kolase sekarang terhubung ke komposisi Canvas. Pilihan editor dapat diubah lagi setelah capture; hasil JPEG disusun ulang dari empat foto sumber. Detailnya ada pada [dokumen langkah 3](step-3-editor.md) dan [modul komposisi Canvas](../src/features/editor/canvas.ts).

Sebelum rilis lintas perangkat, ukur kualitas capture di perangkat target dan sesuaikan ukuran ekspor serta strategi memori.
