# Luma Booth: studio foto lokal

## Arah visual

Kamera menjadi pusat perhatian. Sebelum kamera aktif, tampilkan contoh cetak dengan layout dan filter yang dipilih. Setelah pemotretan, gunakan area yang sama untuk lembar hasil dan matikan aliran kamera. Warna peach menandai tindakan utama dan pilihan aktif.

Studio memakai latar `#131214`, permukaan `#1c1b1e`, panel `#29262a`, garis `#443f46`, teks `#f5f1ec`, teks sekunder `#b9b3ba` dan aksen `#ffb794`.

Judul studio memakai Instrument Serif, kontrol memakai DM Sans dan angka slot memakai IBM Plex Mono. Ketiganya tersedia secara lokal. Garis tepi area foto mengikuti proporsi slot aktif. Masker redup menunjukkan bagian yang akan terpotong.

## Susunan

- Pada desktop, kamera dan slot di kiri. Panel pengaturan di kanan bisa digulir secara terpisah.
- Pada lebar hingga 850 piksel, buka pengaturan dari bilah bawah. Tombol Selesai mengembalikan ruang layar ke kamera. Slot menjadi dua kolom dan semua kontrol dapat dioperasikan dengan sentuhan.
- Hasil kosong tetap menunjukkan semua slot. Layout, thumbnail, crop guide, dan ekspor menggunakan geometri yang sama dari `src/features/editor/layouts.ts`.
- Pesan Indonesia menjelaskan tindakan dan status sebenarnya. Tidak menawarkan cloud sync atau manfaat berbayar yang belum diimplementasikan.

## Interaksi

- Frame memiliki ambil ulang, hapus, preview Live, serta unduh video terpisah.
- Mouse: hover Live untuk memutar, keluar untuk berhenti. Sentuhan: tap untuk play/pause. Keyboard: fokus dan Enter dapat mengontrol playback.
- Foto, kamera, dan klip memakai orientasi sumber tanpa pembalikan horizontal.
- Jeda berlaku pada timer maupun rekaman; pindah tab otomatis menjeda sesi.
- Geser foto untuk menukar urutan atau pilih nomor foto dan gunakan tombol Geser. Urungkan mengembalikan foto beserta klip dan potongannya.
- Perbesar membuka tampilan layar penuh. Di hasil foto, gunakan cubitan dua jari atau penggeser zoom. Escape menutup tampilan ini.
- Motion dekoratif ditiadakan; perubahan warna menghormati reduced motion. Rekaman hanya berjalan sesudah tindakan pengguna.
- Kontrol capture mengunci pengaturan yang dapat mengubah sesi, tetapi Jeda dan Berhenti tetap aktif.

## Batas produk saat ini

Web responsif dengan manifest; belum aplikasi native atau PWA offline penuh. Penyimpanan IndexedDB bersifat lokal dengan batas 24 jam dari foto terakhir. Saat aplikasi ditutup browser tidak dapat menjalankan penghapusan; draft kedaluwarsa dibuang ketika aplikasi dibuka lagi. Data browser yang dihapus atau dievikt oleh OS tidak bisa dipulihkan.

Favorit lokal menyimpan pilihan desain tanpa foto. Hasil yang disimpan secara eksplisit lewat Simpan ke akun terpisah dari draf lokal. Foto bersama memerlukan dua perangkat terhubung dan tindakan Kirim dari pemilik foto.
