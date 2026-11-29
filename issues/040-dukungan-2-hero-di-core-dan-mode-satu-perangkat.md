---
id: 40
title: "Dukungan 2 hero di core dan mode satu perangkat"
milestone: "M6: Co-op Online"
labels: [coop, core]
status: todo
---

# #40 Dukungan 2 hero di core dan mode satu perangkat

**Tujuan:** Aturan co-op berjalan dan teruji sebelum ada jaringan.

**Lingkup**
- `GameState` menampung 1 atau 2 hero; tiap action mencatat hero pelakunya.
- Papan, battle, event, pedagang, dan naik level mengikuti aturan di #39.
- Mode dua pemain di satu perangkat (bergantian) untuk pengujian.
- Mode solo tetap berjalan sama seperti sebelumnya.

**Selesai jika**
- [ ] Satu wilayah bisa ditamatkan dua hero di satu perangkat.
- [ ] Semua test mode solo tetap lolos.

**Bergantung pada:** #39
