---
id: 4
title: "Skema data konten: kartu, monster, item, skill"
milestone: "M0: Fondasi"
labels: [core, konten]
status: done
---

# #4 Skema data konten: kartu, monster, item, skill

**Tujuan:** Menambah kartu, monster, item, atau skill cukup dengan menambah data, tanpa kode baru.

**Lingkup**
- Tipe TypeScript untuk `CardDef`, `MonsterDef`, `ItemDef`, `SkillDef`, dan `RegionDef`.
- Konten disimpan sebagai file data di `src/data`; tiap entri punya `id` unik yang stabil.
- Validasi saat startup dan di test: id ganda, rujukan ke id yang tidak ada, angka di luar batas.

**Selesai jika**
- [x] Menambah satu monster contoh tidak menyentuh file di luar `src/data`.
- [x] Data yang salah menggagalkan test dengan pesan yang menunjuk entri bermasalah.

**Bergantung pada:** #2
