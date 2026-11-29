---
id: 7
title: "Logika papan 3x3: pilih kartu, maju, tarik baris baru"
milestone: "M1: Prototipe Papan"
labels: [papan, core]
status: done
---

# #7 Logika papan 3x3: pilih kartu, maju, tarik baris baru

**Tujuan:** Inti eksplorasi: memilih satu kartu untuk maju.

**Lingkup**
- Papan 3 kolom x 3 baris yang terlihat; hero menempati satu kolom di bawah baris terdepan.
- Tiap langkah, hero memilih satu kartu di baris terdepan (aturan kolom mengikuti keputusan di #3).
- Setelah kartu diselesaikan: hero pindah ke kolom itu, baris terdepan dibuang, baris lain turun, dan baris baru ditarik dari dek.
- Semuanya lewat action di core (#2).

**Selesai jika**
- [x] Test: pilihan sah dan tidak sah sesuai aturan kolom.
- [x] Test: papan selalu terisi 3 baris sampai dek wilayah habis.

**Bergantung pada:** #2, #3
