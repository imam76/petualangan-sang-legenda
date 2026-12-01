---
id: 69
title: "Hutan Luar: kartu bahan, dek, dan ikon"
milestone: "M4.5: Desa dan Ekspedisi"
labels: [konten, papan, art]
status: done
---

# #69 Hutan Luar: kartu bahan, dek, dan ikon

**Tujuan:** Hutan Luar menjadi wilayah untuk mencari bahan: kebanyakan kartu bahan, monster sangat jarang, dan bahan yang dibawa pulang tersimpan di gudang desa (GDD, Desa dan ekspedisi: Hutan Luar).

**Lingkup**
- **Bahan** sebagai jenis data baru: id, nama, kelangkaan. Tujuh bahan dari GDD: Ranting, Rumput, Kayu, Jamur, Batu, Tanaman Obat, Telur. Kelangkaan tiap bahan *(awal, usulan)*: empat pertama Biasa, tiga terakhir Langka.
- **Kartu bahan** (jenis kartu baru): memberi satu bahan sejumlah tertentu. Jumlahnya di data *(awal, usulan)*, misalnya Ranting ×1 dan Kayu ×3, supaya memilih kartu tetap sebuah keputusan.
- Selama run, bahan disimpan di state hero sebagai jumlah per bahan, tanpa batas slot, dan terlihat di HUD atau tas. Save run naik versi dengan migrasinya.
- **Gudang** dibuat di profil: pulang memindahkan bahan run ke gudang, kalah membuangnya. Isi gudang tampil di desa (hanya dilihat). Profil naik versi dengan migrasinya.
- **Wilayah Hutan Luar**: `hutan_awal` diubah menjadi Hutan Luar (id menjadi `hutan_luar`; run tersimpan dipetakan lewat migrasi save). 10 baris, dek dari tabel bobot GDD *(awal, usulan)* tanpa buruan (buruan masuk di #71), bahan langka baru muncul di baris belakang (`fromRow`), dan Tikus Hutan (monster level 1) dengan bobot 1. Babak Siang dan Senja tetap sebagai suasana; kartu yang khusus misi Nenek sudah dipindah ke quest (#78). Latar memakai gambar Hutan Luar yang sudah ada.
- **Temuan langka** (bobot 4): kartu yang memberi satu item, boleh di atas level hero. Item seperti itu dibiarkan menjadi pilihan pemain: dijual (begitu toko desa ada, #76) atau disimpan sampai levelnya cukup (#74). Isi undiannya *(awal, usulan)* di data.
- **Ikon** bahan dari `Icons objects/{a,b,c,d}/`, dipetakan per id bahan di lapisan tampilan, dan dipakai di kartu papan (dengan jumlahnya), HUD, dan gudang. Usulan: Ranting `b/icon_firewood`, Rumput `a/icon_wheat`, Kayu `b/icon_logs_brown`, Jamur `a/icon_mushroom_red`, Batu `b/icon_stone`, Tanaman Obat `a/icon_herbs`, Telur `b/icon_eggs`.
- Bot simulasi mengenal kartu bahan. `tests/tempo.test.ts` mendapat penjaga untuk run Hutan Luar biasa (angkanya dari `bun run sim`), dan penjaga misi Nenek (#78) tetap dijaga.
- GDD: bagian Hutan Luar dipindah ke aturan yang berlaku, entri Riwayat ditambah.

**Keputusan**
- Aturan "potion minimal sekali tiap 4 baris" hanya berlaku untuk wilayah yang deknya memuat potion (usulan, disetujui pemilik proyek 1 Des 2026). Dek Hutan Luar tanpa potion.

**Selesai jika**
- [x] Run Hutan Luar 10 baris berisi kebanyakan kartu bahan; menurut `bun run sim`, rata-rata battle per run di bawah 1.
- [x] Mengambil kartu Kayu ×3 menambah 3 Kayu; pulang menambah gudang dengan bahan run itu; kalah tidak menambah apa pun.
- [x] Batu, Tanaman Obat, dan Telur tidak pernah muncul sebelum baris yang ditulis di data (test dek).
- [x] Bobot, jumlah per kartu, dan kelangkaan bahan hanya ada di data.
- [x] Ikon bahan tampil benar di kartu papan dan di gudang desa (dicek di browser).
- [x] `tests/tempo.test.ts` lulus dengan angka Hutan Luar yang baru, tanpa test yang dihapus.

**Hasil**
- Bahan (`src/data/materials.ts`), kartu bahan (`kind: 'material'`), dan Temuan Langka (kartu peti dengan daftar isinya sendiri) ada di data. Hutan Awal sekarang `hutan_luar`.
- Bahan dibawa di `hero.materials` dan tampil sebagai baris ikon di HUD papan. Gudang ada di profil (`storage.materials`) dan dilihat lewat tombol Gudang di desa. Layar hasil menyebut bahan yang masuk gudang atau yang hilang.
- Save run versi 5 (bahan hero; `hutan_awal` dipetakan ke `hutan_luar`), profil versi 3 (gudang).
- Bot (500 run, hero baru): Hutan Luar 100% selamat, 0 battle per run, 12,9 bahan per run; kartu Nenek muncul di 51% run, rumah Nenek dicapai di 39% run. Hutan Dalam tidak berubah.
- Cek browser: 14 pemeriksaan lulus (kartu bahan dengan ikon di papan, HUD, layar hasil pulang dan kalah, gudang kosong dan berisi); console hanya berisi pesan koneksi Vite.
- Dua test battle tampilan (`src/render/battle/*.test.ts`) dulu memakai wilayah pertama di data; sekarang memakai Hutan Dalam, karena Hutan Luar hampir tanpa battle.

**Bergantung pada:** #67, #68, #78
