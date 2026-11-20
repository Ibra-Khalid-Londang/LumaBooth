# Luma Booth: studio foto lokal

## Arah visual

ENERGY 1 / RHYTHM 2 / MOTION 1. Kamera menjadi pusat perhatian; lembar hasil memakai proporsi kertas cetak. Dasar charcoal kehijauan mengurangi silau di sekitar wajah. Sage hanya menandai tindakan utama dan pilihan aktif. Tidak ada neon, glow dekoratif, atau panel kaca.

Warna: background `#151816`, surface `#1d211e`, panel `#242a26`, border `#3d4740`, teks `#f2f0e9`, teks sekunder `#b1bbb2`, aksen `#c2d8b4`. Tombol aksen memakai teks `#1c281b`.

Arial/system sans untuk kontrol yang cepat terbaca tanpa unduhan font. Angka placeholder menggunakan Georgia sebagai penanda slot, bukan elemen promosi. Motif berulang berupa crop marks, nomor slot, dan proporsi lembar cetak. Shadow hanya untuk lembar hasil agar berbeda dari meja kerja; shadow pada crop guide adalah masker area yang tidak masuk foto.

## Susunan

- Desktop: kamera dan slot di kiri, pengaturan serta hasil di kanan. Kamera tetap dekat saat menggulir pengaturan pada layar lebar.
- Tablet/ponsel: satu kolom, tautan langsung antara kamera dan pengaturan. Slot menjadi dua kolom di layar sempit; tidak memerlukan hover untuk dipakai.
- Hasil kosong tetap menunjukkan semua slot. Layout, thumbnail, crop guide, dan ekspor menggunakan geometri yang sama dari `src/features/editor/layouts.ts`.
- Pesan Indonesia menjelaskan tindakan dan status sebenarnya. Tidak menawarkan cloud sync atau manfaat berbayar yang belum diimplementasikan.

## Interaksi

- Frame memiliki ambil ulang, hapus, preview Live, serta unduh video terpisah.
- Mouse: hover Live untuk memutar, keluar untuk berhenti. Sentuhan: tap untuk play/pause. Keyboard: fokus dan Enter dapat mengontrol playback.
- Foto, kamera, dan klip memakai orientasi sumber tanpa pembalikan horizontal.
- Jeda berlaku pada timer maupun rekaman; pindah tab otomatis menjeda sesi.
- Motion dekoratif ditiadakan; perubahan warna menghormati reduced motion. Rekaman hanya berjalan sesudah tindakan pengguna.
- Kontrol capture mengunci pengaturan yang dapat mengubah sesi, tetapi Jeda dan Berhenti tetap aktif.

## Batas produk saat ini

Web responsif dengan manifest; belum aplikasi native atau PWA offline penuh. Penyimpanan IndexedDB bersifat lokal dengan batas 24 jam dari foto terakhir. Saat aplikasi ditutup browser tidak dapat menjalankan penghapusan; draft kedaluwarsa dibuang ketika aplikasi dibuka lagi. Data browser yang dihapus atau dievikt oleh OS tidak bisa dipulihkan.
