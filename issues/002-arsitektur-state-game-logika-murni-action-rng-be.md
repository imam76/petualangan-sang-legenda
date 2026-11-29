---
id: 2
title: "Arsitektur state game: logika murni, action, RNG ber-seed"
milestone: "M0: Fondasi"
labels: [core]
status: done
---

# #2 Arsitektur state game: logika murni, action, RNG ber-seed

**Tujuan:** Seluruh aturan game berjalan tanpa layar dan hasilnya bisa diulang persis. Ini fondasi untuk save/load (#26), simulator (#37), dan co-op (#41).

**Lingkup**
- `GameState` berupa data polos yang bisa di-serialize ke JSON.
- Semua perubahan lewat `applyAction(state, action)`, yang mengembalikan state baru dan daftar event (event dipakai render untuk animasi).
- RNG ber-seed yang state-nya disimpan di dalam `GameState`. `Math.random` dan `Date.now` dilarang di `src/core`.
- `legalActions(state)` untuk daftar aksi yang sah saat ini.

**Selesai jika**
- [x] Test: seed dan urutan action yang sama selalu menghasilkan state akhir yang identik.
- [x] Test: state yang sudah melewati `JSON.stringify` lalu `JSON.parse` bisa dilanjutkan tanpa beda hasil.
- [x] Action yang tidak sah ditolak dengan alasan yang jelas.

**Bergantung pada:** #1
