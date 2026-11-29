---
id: 43
title: "Putus-sambung dan simpan run co-op"
milestone: "M6: Co-op Online"
labels: [coop]
status: todo
---

# #43 Putus-sambung dan simpan run co-op

**Tujuan:** Koneksi buruk tidak menghancurkan run.

**Lingkup**
- Tamu yang terputus bisa masuk lagi ke room yang sama dan menerima state terkini.
- Saat rekan terputus, game berhenti sejenak dengan pilihan menunggu atau lanjut sendiri.
- Run co-op tersimpan di host dan bisa dilanjutkan lain waktu dengan rekan yang sama.
- Kalau host keluar, run tersimpan; tidak ada perpindahan host.

**Selesai jika**
- [ ] Mematikan jaringan tamu selama 30 detik lalu menyalakannya lagi melanjutkan run tanpa beda state.
- [ ] Run co-op yang tersimpan bisa dibuka lagi dari lobi.

**Bergantung pada:** #26, #42
