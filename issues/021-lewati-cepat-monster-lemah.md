---
id: 21
title: "Lewati cepat monster lemah"
milestone: "M3: Progresi dan Build"
labels: [battle, papan]
status: todo
---

# #21 Lewati cepat monster lemah

**Tujuan:** Monster yang sudah bukan ancaman tidak membuang waktu pemain.

**Lingkup**
- Jika level hero melampaui level monster sebesar ambang tertentu (nilai awal 3 level, diatur di data) dan tidak ada bala bantuan (#17), battle dilewati dan hero langsung menang.
- Hadiah XP dikurangi untuk kemenangan instan.
- Kartu yang akan dilewati cepat diberi tanda di papan.
- Elite dan boss tidak pernah dilewati.

**Selesai jika**
- [ ] Test untuk batas ambang: tepat di ambang dan satu level di bawahnya.
- [ ] Pemain bisa tahu dari papan kartu mana yang akan dilewati cepat.

**Bergantung pada:** #17, #20
