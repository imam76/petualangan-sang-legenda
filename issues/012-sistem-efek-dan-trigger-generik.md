---
id: 12
title: "Sistem efek dan trigger generik"
milestone: "M2: Battle Mode"
labels: [core]
status: todo
---

# #12 Sistem efek dan trigger generik

**Tujuan:** Satu mesin untuk semua aturan berbentuk "saat X terjadi, lakukan Y". Dipakai status effect, item, perk, dan skill.

**Lingkup**
- Trigger: awal dan akhir giliran, saat menyerang, saat kena damage, saat mengambil kartu jenis tertentu, saat ganti wilayah, saat battle mulai dan selesai.
- Efek: damage, heal, tambah Perisai, ubah stat, pasang atau cabut status, beri koin atau item.
- Efek dan trigger ditulis sebagai data (#4), bukan fungsi khusus per item.
- Urutan eksekusi deterministik saat beberapa efek terpicu bersamaan.

**Selesai jika**
- [ ] Contoh "pulih 1 HP tiap mengambil kartu koin" dan "racun: 2 damage tiap akhir giliran" berjalan hanya dengan data.
- [ ] Test untuk urutan eksekusi dan efek berantai, dengan batas kedalaman supaya tidak berputar tanpa henti.

**Bergantung pada:** #2, #4
