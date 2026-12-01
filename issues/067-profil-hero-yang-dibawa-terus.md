---
id: 67
title: "Profil hero yang dibawa terus, dan kalah membuang hasil run"
milestone: "M4.5: Desa dan Ekspedisi"
labels: [progresi, core, infra]
status: done
---

# #67 Profil hero yang dibawa terus, dan kalah membuang hasil run

**Tujuan:** Hero tumbuh dari run ke run. Level, XP, perk, koin, dan barang yang dibawa pulang tetap ada di run berikutnya; kalah membuang semua yang didapat di run itu (GDD, Desa dan ekspedisi: Yang dibawa terus, Kalah).

**Lingkup**
- **Profil**: data polos aman JSON yang hidup di luar run. Isinya hero (nama, kelas, latar belakang, portrait, stat dasar, HP maksimum, level, XP, poin perk yang belum dipilih, perk, koin, equipment, jimat, tas, item habis pakai) dan akhir cerita yang pernah dicapai (sekarang kunci localStorage sendiri di `platform/save-store.ts`, dipindah ke profil).
- Profil disimpan terpisah dari save run, lewat antarmuka `SaveStore` dengan kunci sendiri, berbungkus nomor versi dan punya migrasi seperti save run. Profil yang rusak dilaporkan tanpa crash.
- **Run dibangun dari profil**: hero berangkat dengan HP penuh dan Perisai 0 (aturan lama), sisanya persis seperti di profil. Hero baru dari layar buat hero membuat profil dari bekal kelas seperti sekarang.
- **State run mencatat keadaan saat berangkat** (hero dari profil) dan jumlah koin yang dibelanjakan, supaya hasil kalah bisa dihitung. Save run naik ke versi 3, dengan migrasi dari versi 2: run lama yang sedang berjalan tetap bisa dilanjutkan, dan kalau kalah hero kembali ke bekal kelasnya (aturan lama run itu).
- **Profil hanya ditulis saat hero baru dibuat dan saat run berakhir.** Selama run berjalan, profil tetap keadaan saat berangkat.
  - Pulang (run berakhir menang, termasuk lewat akhir cerita): profil mengambil hero di akhir run, kecuali HP, Perisai, status, dan kolom. Poin perk yang belum dipilih ikut dibawa.
  - Kalah: level, XP, perk, stat dasar, dan HP maksimum kembali seperti saat berangkat. Barang bawaan tetap ada, kecuali yang sudah terpakai (dipakai, dibuang, diambil cerita, atau lenyap karena kutukannya dihapus). Barang yang didapat di run itu hilang, termasuk yang dibeli. Koin menjadi koin saat berangkat dikurangi koin yang dibelanjakan, paling sedikit 0.
- `xpToLevel` diperpanjang *(awal)* sampai level 16, dengan selisih ambang naik 5 tiap level sesudah level 10 (280, 335, ..., 605). Panjangnya dibatasi jumlah perk: 18 perk cukup untuk 15 kali naik level dengan tiga pilihan. Test yang mengunci level tertinggi 10 (`src/data/progression.test.ts`) diganti test bentuk kurva.
- Sampai desa ada (#68), layar hasil menampilkan apa yang dibawa pulang atau yang hilang, dan "Main lagi" memulai run berikutnya dari profil.
- GDD: Struktur run dan Simpan dan lanjutkan (Antar-run) diperbarui, entri Riwayat ditambah.

**Di luar lingkup**
- Gudang. Ia dibuat saat ada isinya: bahan di #69, barang di #75.
- Desa dan layar judul yang baru (#68).

**Selesai jika**
- [x] Hero yang pulang dengan level 3, satu perk, 25 koin, dan Pedang Besi terpasang memulai run berikutnya dengan level 3, perk yang sama, 25 koin, Pedang Besi terpasang, dan HP penuh.
- [x] Hero yang berangkat dengan level 3, 50 koin, dan 2 Ramuan, lalu naik ke level 4, mendapat 30 koin, membelanjakan 40, memakai 1 Ramuan, dan kalah, kembali ke level 3 dengan perk saat berangkat, 10 koin, dan 1 Ramuan; item yang dibelinya hilang.
- [x] Menutup tab di tengah run, Lanjutkan, lalu kalah memberi profil yang sama dengan tanpa menutup tab.
- [x] Save run versi 2 yang sedang berjalan bisa dimuat dan diselesaikan (test migrasi).
- [x] Profil yang rusak dilaporkan tanpa crash, dan profil dari versi lain dibiarkan (test).
- [x] Hero bisa naik melewati level 10, dan tidak ada test atau kode yang mengunci level tertinggi.
- [x] `bun test`, `bun run typecheck`, dan `bun run lint` lulus.

**Bergantung pada:** #26

**Catatan:** #49 (meta-progression) nanti memakai profil ini untuk unlock dan koleksi.

**Catatan pengerjaan**
- Profil ada di `src/core/profile.ts` (bentuk, hero baru, hero dari profil, hasil akhir run) dan dibaca atau ditulis lewat `parseProfile` dan `serializeProfile` di `save.ts`, dengan kunci localStorage `petualangan-sang-legenda:profil`. Akhir cerita dari kunci lama `petualangan-sang-legenda:akhir` dipakai sampai profil pertama tertulis.
- Barang yang terpakai dicatat lewat `consumeCarried` (`inventory.ts`) di empat tempat: pakai di battle, buang, diambil cerita, dan kutukan dihapus. Koin yang dibelanjakan dicatat di `spendCoins`. Kalau hero membawa salinan yang sama dari run itu, salinan itu yang dianggap terpakai lebih dulu.
- Dicek di browser (Brave headless): hero baru membuat profil versi 1; run yang pulang mengubah profil; "Main lagi" berangkat dengan HP penuh dari profil; kalah mengembalikan level dan koin ke saat berangkat; memuat ulang menampilkan Lanjutkan yang berangkat dari profil. Console bersih.
- Sampai #78, pembuka Hutan Dalam masih bisa memberi cincin Nenek kedua kepada hero yang sudah membawanya, dan "Cincin yang Terjaga" langsung muncul untuk hero yang sudah level 5. Sampai #68, "Mulai" di layar judul mengganti hero di profil tanpa konfirmasi.
