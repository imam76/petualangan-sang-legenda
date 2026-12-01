---
id: 70
title: "Akhir wilayah: lanjut ke Hutan Dalam atau pulang"
milestone: "M4.5: Desa dan Ekspedisi"
labels: [papan, core, ui]
status: todo
---

# #70 Akhir wilayah: lanjut ke Hutan Dalam atau pulang

**Tujuan:** Selesai Hutan Luar, pemain memilih lanjut ke Hutan Dalam atau pulang. Lanjut berarti hasil lebih bagus, tetapi semua yang sudah dikumpulkan ikut dipertaruhkan (GDD, Desa dan ekspedisi: Alur).

**Lingkup**
- Data wilayah boleh menyebut wilayah lanjutan: Hutan Luar ke Hutan Dalam (Gua nanti juga).
- Hutan Luar tidak punya kartu penutup (wilayah tanpa penutup sudah bisa sejak #78), jadi pilihan muncul begitu baris terakhirnya dilewati. Kalau pemain sedang menolong Nenek, penutup quest (Rumah Nenek) yang berlaku dan run berakhir pulang, tanpa pilihan.
- **Selesai wilayah yang punya lanjutan**: papan berhenti dan pemain memilih Lanjut atau Pulang. Layarnya menyebut yang sedang dipertaruhkan (bahan, koin, XP, dan barang yang didapat di run ini) dan wilayah tujuannya. Selama pilihan terbuka, hanya pilihan itu dan mengatur tas yang sah.
- **Lanjut**: run yang sama pindah ke wilayah tujuan. Dek disusun dari RNG run, kedalaman dan beat cerita mulai dari awal wilayah itu, dan hero membawa HP, Perisai, barang, bahan, dan koin apa adanya. Kalah di sana membuang semua hasil run, termasuk dari Hutan Luar.
- **Pulang**: run berakhir dan hasilnya dibawa ke desa (#67).
- Selesai wilayah tanpa lanjutan (Hutan Dalam): hero pulang.
- Pulang hanya bisa di akhir wilayah; tidak ada jalan pulang di tengah papan.
- Fase baru di state: save run naik versi dengan migrasinya, dan pemeriksaan save mengenalnya.
- Hutan Dalam tidak lagi bisa dipilih dari desa: `fromVillage` dicabut dari datanya (sementara dipasang di #68).
- Bot simulasi bisa melewati pilihan ini.
- Quest yang menumpang di wilayah tujuan dipasang saat lanjut (#78).
- GDD: Alur dan Struktur run diperbarui, entri Riwayat ditambah.

**Selesai jika**
- [ ] Selesai Hutan Luar muncul pilihan Lanjut atau Pulang. Pulang kembali ke desa dengan hasil run; Lanjut membuka Hutan Dalam di baris pertama dengan HP, barang, dan bahan yang terbawa.
- [ ] Kalah di Hutan Dalam sesudah lanjut membuang hasil Hutan Luar juga (test).
- [ ] Selesai Hutan Dalam, hero pulang dengan hasil seluruh run.
- [ ] Menutup tab saat pilihan terbuka lalu Lanjutkan menampilkan pilihan yang sama.
- [ ] Save run versi sebelumnya bisa dimuat (test migrasi).
- [ ] Dicek di browser: layar pilihan dan perpindahan ke Hutan Dalam.

**Bergantung pada:** #67, #68, #69, #78
