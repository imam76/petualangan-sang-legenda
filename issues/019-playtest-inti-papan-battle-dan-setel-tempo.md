---
id: 19
title: "Playtest inti (papan + battle) dan setel tempo"
milestone: "M2: Battle Mode"
labels: [playtest]
status: doing
---

# #19 Playtest inti (papan + battle) dan setel tempo

**Tujuan:** Memastikan inti game seru sebelum menambah konten.

**Lingkup**
- Mainkan minimal 20 run dan catat: lama tiap battle, lama satu wilayah, momen membosankan, dan momen yang terasa tidak adil.
- Target: battle biasa selesai dalam 2 sampai 4 giliran dan di bawah 60 detik; lama satu wilayah sesuai target di #3.
- Minta 2 atau 3 orang lain mencoba, dan amati tanpa membantu.
- Sesuaikan angka dan aturan; catat perubahannya di `docs/gdd.md`.

**Selesai jika**
- [ ] Target tempo tercapai pada rata-rata run.
- [x] Ada keputusan tertulis: lanjut ke M3, atau perbaiki inti dulu.

**Bergantung pada:** #18

**Catatan pengerjaan**
- Dikerjakan: alat ukur dan penyetelan lewat simulasi bot (`bun run sim`, `tests/sim.ts`) dan penjaga tempo otomatis (`tests/tempo.test.ts`). Angka konten disetel dan perubahannya dicatat di `docs/gdd.md`.
- Belum dikerjakan karena butuh manusia: memainkan minimal 20 run sendiri, mengamati 2 atau 3 orang lain tanpa membantu, dan mencatat momen membosankan atau tidak adil. Bot tidak bisa menilai itu; waktu berpikir dan lama animasi di simulasi hanya perkiraan.
- Karena itu kedua kriteria di atas belum tertutup. Kesimpulan sementara ada di `docs/gdd.md` (bagian Riwayat) dan perlu dikonfirmasi playtest.
- Keputusan (29 November 2026, pemilik proyek): lanjut ke M3, ditulis di `docs/gdd.md` (Riwayat). Playtest manusia dan kriteria tempo pada pemain nyata tetap terbuka, dan sebaiknya dilakukan sebelum M5.
- Sesudah M3 angka konten wilayah 1 disetel ulang karena progresi membuat bot jauh lebih kuat (lihat Riwayat di GDD); `tests/tempo.test.ts` kini juga menjaga progresi.
