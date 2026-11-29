---
id: 21
title: "Lewati cepat monster lemah"
milestone: "M3: Progresi dan Build"
labels: [battle, papan]
status: done
---

# #21 Lewati cepat monster lemah

**Tujuan:** Monster yang sudah bukan ancaman tidak membuang waktu pemain.

**Lingkup**
- Jika level hero melampaui level monster sebesar ambang tertentu (nilai awal 3 level, diatur di data) dan tidak ada bala bantuan (#17), battle dilewati dan hero langsung menang.
- Hadiah XP dikurangi untuk kemenangan instan.
- Kartu yang akan dilewati cepat diberi tanda di papan.
- Elite dan boss tidak pernah dilewati.

**Selesai jika**
- [x] Test untuk batas ambang: tepat di ambang dan satu level di bawahnya.
- [x] Pemain bisa tahu dari papan kartu mana yang akan dilewati cepat.

**Bergantung pada:** #17, #20

**Catatan pengerjaan**
- `isQuickWin` di core dipakai bersama oleh aturan dan tampilan, jadi tanda di papan selalu sama dengan yang terjadi. Test mencakup tepat di ambang (selisih 3), satu level di bawahnya, level monster yang berbeda, elite, boss, dan monster dengan bala bantuan.
- Kartu yang akan dilewati ditandai pita hijau LEWATI (diverifikasi di browser); memilihnya tidak membuka pratinjau dan langsung memajukan papan dengan XP 50%.
