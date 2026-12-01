---
id: 73
title: "Level wajar per wilayah dan batas XP"
milestone: "M4.5: Desa dan Ekspedisi"
labels: [progresi, core]
status: todo
---

# #73 Level wajar per wilayah dan batas XP

**Tujuan:** Tiap wilayah punya rentang level wajar. Hero yang levelnya di atas batas atas mendapat XP yang dikurangi, supaya level tidak bisa digiling di wilayah awal, tetapi kembali mencari bahan tetap ada hasilnya (GDD, Desa dan ekspedisi: Level wajar dan batas XP).

**Lingkup**
- Data wilayah mendapat level wajar: Hutan Luar 1 sampai 5, Hutan Dalam 5 sampai 10 *(awal)*.
- Data progresi mendapat tabel XP menurut selisih level di atas batas: 0 = 100%, 1 = 50%, 2 = 25%, 3 atau lebih = 10% *(awal)*. Entri terakhir berlaku untuk selisih yang lebih besar.
- Potongan dihitung di satu tempat, jalur XP yang dipakai semua sumber (battle, lewati cepat, buruan, event, perk), memakai wilayah yang sedang dimainkan dan level hero saat XP diterima. Dikalikan dengan potongan lewati cepat, lalu dibulatkan ke bawah, paling sedikit 1 kalau XP asalnya lebih dari 0.
- Level wajar tampil saat memilih wilayah di desa (#68) dan di pilihan lanjut (#70).
- XP yang terpotong ditandai di catatan papan dan battle, supaya pemain tahu sebabnya.
- GDD: bagian ini dipindah ke aturan yang berlaku, entri Riwayat ditambah.

**Selesai jika**
- [ ] Hero level 6 di Hutan Luar mendapat 50% XP dari battle, buruan, event, dan perk; level 7 mendapat 25%; level 8 ke atas mendapat 10% (test).
- [ ] Hero level 5 di Hutan Luar mendapat XP penuh.
- [ ] Lewati cepat Tikus Hutan (3 XP) oleh hero level 6 di Hutan Luar memberi 1 XP (3 × 50% × 50%, dibulatkan ke bawah, paling sedikit 1).
- [ ] Rentang level dan tabel potongan hanya ada di data.
- [ ] Level wajar tampil di pilihan wilayah dan pilihan lanjut (dicek di browser).

**Bergantung pada:** #68, #70
