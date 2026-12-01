---
id: 68
title: "Desa minimal: berangkat dari desa dan pulang ke desa"
milestone: "M4.5: Desa dan Ekspedisi"
labels: [ui, progresi]
status: done
---

# #68 Desa minimal: berangkat dari desa dan pulang ke desa

**Tujuan:** Desa menjadi markas di antara run. Pemain berangkat dari desa ke wilayah pilihannya, dan run yang berakhir (pulang atau kalah) kembali ke desa (GDD, Desa dan ekspedisi: Alur).

**Lingkup**
- **Layar desa**: ringkasan hero (nama, portrait, level, XP menuju level berikutnya, koin) dan tiga pilihan: **Berpetualang**, **Toko**, **Pengrajin**. Toko dan Pengrajin tampil terkunci dan tidak bisa dibuka (#76, #77).
- **Berpetualang** membuka pilihan wilayah: daftar wilayah yang boleh dipilih dari desa, ditandai di data wilayah, masing-masing dengan nama dan keterangan singkat. Level wajar ditambahkan di #73.
- Desa terbuka sejak awal: hero baru langsung ke desa. Misi Nenek menjadi quest di Hutan Luar (#78), bukan run pembuka tersendiri.
- Wilayah yang bisa dipilih sekarang: Hutan Awal (menjadi Hutan Luar di #69), dan Hutan Dalam untuk sementara supaya hero yang sudah menyelesaikan misi Nenek punya tujuan lain. #70 mencabut Hutan Dalam dari daftar, karena menurut GDD Hutan Dalam dicapai lewat "lanjut".
- **Layar judul**: dengan profil, "Lanjutkan" menuju run yang sedang berjalan kalau ada, kalau tidak ke desa. "Hero baru" membuka layar buat hero; kalau profil sudah ada, pemain diminta konfirmasi bahwa hero lama akan diganti.
- **Layar hasil** menyebut apa yang dibawa pulang (pulang) atau apa yang hilang (kalah), lalu kembali ke desa. Tombol "Ulangi seed ini" dihapus, karena hero di run berikutnya sudah berbeda; seed tetap tampil, dan `?seed=` tetap dipakai run berikutnya.
- Dicek di browser: desa, pilih wilayah, layar hasil, konfirmasi hero baru.
- GDD: Alur dipindah dari rancangan ke aturan yang berlaku, entri Riwayat ditambah.

**Selesai jika**
- [x] Dari desa, pemain memilih wilayah, berangkat, dan kembali ke desa saat run berakhir, dengan profil sesuai aturan #67.
- [x] Toko dan Pengrajin terlihat terkunci dan tidak bisa dibuka.
- [x] Menutup tab di desa lalu membukanya lagi kembali ke desa dengan profil yang sama; menutup tab di tengah run melanjutkan run itu.
- [x] Membuat hero baru saat profil sudah ada meminta konfirmasi, dan membatalkannya tidak mengubah profil.
- [x] Dicek di browser dengan Brave headless, termasuk tangkapan layar desa dan pilihan wilayah.

**Bergantung pada:** #67

**Catatan pengerjaan**
- Layar desa di `src/render/scenes/village.ts`. Wilayah pilihan desa ditandai `fromVillage` dan diberi `description` di data wilayah; `villageRegions` (`src/core/region.ts`) menggantikan `startingRegion` dan mengembalikan tiap pilihan beserta akhir cerita yang masih menguncinya. Data test menjaga supaya hero baru selalu punya minimal satu tujuan yang terbuka.
- Hero baru langsung masuk desa tanpa run. Profil lama baru diganti saat hero baru selesai dibuat; saat itu run hero lama yang belum selesai ikut dibuang, supaya hasilnya tidak menimpa hero baru.
- Sementara #78 belum dikerjakan, Hutan Awal masih memainkan misi Nenek tiap kali dipilih, dan Hutan Dalam terkunci di desa sampai akhir "Cincin dari Nenek" pernah dicapai.
- Dicek di browser (Brave headless, 22 pemeriksaan): hero baru masuk desa, Toko dan Pengrajin terkunci, Hutan Dalam terkunci beserta alasannya lalu terbuka sesudah misi Nenek, muat ulang di tengah run melanjutkan run yang sama, run yang selesai kembali ke desa dengan profil baru, muat ulang di desa kembali ke desa, dan konfirmasi hero baru (batal dan kembali dari layar buat hero tidak mengubah apa pun). Console bersih.
