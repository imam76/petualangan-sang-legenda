---
id: 9
title: "Dek wilayah dan generator baris"
milestone: "M1: Prototipe Papan"
labels: [papan, core]
status: done
---

# #9 Dek wilayah dan generator baris

**Tujuan:** Tiap run terasa berbeda tetapi tetap adil.

**Lingkup**
- Komposisi dek per wilayah dari data: daftar kartu dan bobot kemunculannya.
- Kesulitan naik seiring kedalaman; baris awal lebih ringan.
- Aturan keadilan, misalnya: tidak ada tiga monster elite dalam satu baris, dan potion muncul minimal sekali tiap sekian baris.
- Wilayah punya panjang tetap (jumlah baris) dan ditutup kartu boss.

**Selesai jika**
- [x] Test: 1.000 dek dari seed berbeda semuanya memenuhi aturan keadilan.
- [x] Seed yang sama menghasilkan dek yang sama.

**Bergantung pada:** #7, #8
