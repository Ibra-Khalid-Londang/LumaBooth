# Langkah 3 — Editor Canvas

## Fitur

- **Filter:** Original, Soft, Mono, Rose, dan Cool. Filter muncul pada preview live dan diproses ulang pada foto final.
- **Frame:** Clean, Sunday (krem), Afterglow (neon), dan Film roll (perforasi analog).
- **Stiker:** Sparkles, Hearts, dan Stars ditempatkan pada tiap frame foto; tersedia pilihan tanpa stiker.
- **Layout:** strip vertikal 4 foto atau kolase 2 × 2.
- **Pencahayaan:** slider 80–125% diterapkan pada preview dan ekspor.

## Cara kerja

Foto hasil capture disimpan sebagai sumber lokal. Editor mengubah opsi komposisi, lalu menggambar ulang foto ke Canvas menggunakan crop tengah, filter Canvas, margin, frame, stiker, dan label akhir. Output tahap ini adalah JPEG kualitas 92% pada ukuran kerja 720 px; ukuran 4K, GIF, watermark premium, dan penyimpanan cloud belum termasuk tahap ini.

Komposisi editor berada di `src/features/editor/canvas.ts`; UI dan state editor ada di `src/features/camera/Photobooth.tsx`. Foto tidak dikirim ke server.

## Kriteria fungsi

- Pengguna dapat memilih setiap opsi sebelum atau sesudah mengambil foto.
- Mengubah opsi setelah capture membangun ulang preview hasil dari foto sumber.
- Layout strip dan kolase menghasilkan susunan yang sesuai.
- Download dan share menggunakan hasil editor terbaru.

Dependency proyek belum terpasang akibat `ECONNRESET` dari registry npm, sehingga lint/build belum dapat dijalankan di workspace ini.
