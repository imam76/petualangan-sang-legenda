---
id: 24
title: "Kerangka kelas dan kelas pertama"
milestone: "M3: Progresi dan Build"
labels: [progresi, konten]
status: done
---

# #24 Kerangka kelas dan kelas pertama

**Tujuan:** Kelas menentukan gaya bermain, dan menambah kelas baru cukup dengan data.

**Lingkup**
- `ClassDef`: stat awal, HP awal, equipment awal, 4 skill, dan kumpulan perk khusus kelas.
- Kelas pertama: petarung jarak dekat yang mudah dipelajari (nama final ditentukan di #27).
- Skill contoh dari #16 dipindahkan menjadi milik kelas ini.

**Selesai jika**
- [x] Satu run penuh bisa dimainkan dengan kelas pertama, dari level 1 sampai boss.
- [x] Menambah kelas contoh kedua (boleh kasar) tidak butuh perubahan kode di luar data.

**Bergantung pada:** #16, #20, #22

**Catatan pengerjaan**
- `ClassDef` memuat HP, stat, equipment awal, item habis pakai awal, dan tepat 4 skill; perk khusus kelas memakai `classId` di perk. Petarung adalah kelas pertama, dan empat skill contoh dari #16 sekarang miliknya. Nama final kelas masih menunggu #27.
- Kelas kedua ditulis hanya sebagai data di test (`hero-build.test.ts`) dan bisa dimainkan sampai selesai tanpa perubahan kode; kelas itu sengaja tidak dikirim ke game karena kelas 2 dan 3 yang sebenarnya dikerjakan di #48.
- Run penuh dengan Petarung dari level 1 sampai boss diuji dengan 40 run bot di `tests/progression-run.test.ts`.
