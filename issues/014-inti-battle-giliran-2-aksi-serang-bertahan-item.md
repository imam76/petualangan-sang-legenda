---
id: 14
title: "Inti battle: giliran, 2 aksi, serang, bertahan, item"
milestone: "M2: Battle Mode"
labels: [battle, core]
status: done
---

# #14 Inti battle: giliran, 2 aksi, serang, bertahan, item

**Tujuan:** Bertemu monster memicu battle turn-based yang pendek.

**Lingkup**
- Memilih kartu monster di papan membuka battle; state battle adalah bagian dari `GameState`.
- Urutan: giliran hero (2 aksi), lalu giliran musuh, lalu cek menang atau kalah, berulang.
- Aksi dasar: Serang (dadu senjata + stat), Bertahan (Perisai sementara sampai giliran berikutnya), Item (memakai potion dari inventory).
- Menang: dapat XP, koin, dan kemungkinan drop, lalu kembali ke papan. Kalah: mengikuti keputusan di #3.
- HP dan Perisai terbawa keluar battle.
- Menggantikan penyelesaian instan monster di #8.

**Selesai jika**
- [x] Battle melawan satu monster bisa diselesaikan lewat action di test, tanpa UI.
- [x] HP setelah battle sama dengan HP yang tampil di papan.

**Bergantung pada:** #8, #12, #13
