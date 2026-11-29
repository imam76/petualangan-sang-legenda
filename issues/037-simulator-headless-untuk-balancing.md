---
id: 37
title: "Simulator headless untuk balancing"
milestone: "M5: Vertical Slice (Wilayah 1)"
labels: [core, infra]
status: todo
---

# #37 Simulator headless untuk balancing

**Tujuan:** Menyetel angka dengan data, bukan dengan perasaan saja.

**Lingkup**
- Script yang menjalankan ribuan run otomatis lewat core (#2) tanpa render.
- Bot sederhana: acak, serakah (selalu mengambil hadiah terbesar), dan hati-hati (mengutamakan HP).
- Laporan: tingkat menang, rata-rata giliran per battle, kematian per monster, seberapa sering tiap item dan perk dipilih beserta tingkat menangnya.

**Selesai jika**
- [ ] `bun run sim --runs 1000` menghasilkan laporan dalam waktu yang wajar.
- [ ] Laporan menunjukkan monster atau item yang menyimpang jauh dari rata-rata.

**Bergantung pada:** #24, #34
