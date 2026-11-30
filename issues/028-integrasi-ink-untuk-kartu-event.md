---
id: 28
title: "Integrasi Ink untuk kartu event"
milestone: "M4: Cerita dan Event"
labels: [cerita, core]
status: done
---

# #28 Integrasi Ink untuk kartu event

**Tujuan:** Cerita bercabang ditulis sebagai naskah, bukan sebagai kode.

**Lingkup**
- Naskah `.ink` di `src/data/story`, dikompilasi saat build dan dijalankan dengan `inkjs`.
- Naskah bisa membaca variabel game: stat, kelas, latar belakang, item, koin, dan flag.
- Naskah bisa memanggil fungsi game: beri atau ambil item dan koin, ubah HP, pasang flag, mulai battle, minta skill check.
- State Ink ikut tersimpan di save (#26), dan pengacakan di naskah memakai RNG core supaya tetap deterministik.

**Selesai jika**
- [ ] Satu event contoh dengan cabang, syarat item, dan skill check berjalan lewat test tanpa UI.
- [ ] Kesalahan naskah (variabel atau fungsi tak dikenal) tertangkap saat build.

**Bergantung pada:** #13, #26

**Catatan pengerjaan**
- Naskah `.ink` dikompilasi saat diimpor (plugin Vite dan Bun di `tools/`); salah tulis menggagalkan build. Penjalan naskahnya di `src/story`, dan core hanya mengenal antarmuka `StoryRunner`.
- Kosakata fungsi dan tag pilihan (`syarat:`, `uji:`, `lawan:`) ada di `src/core/story.ts`. Lima naskah prolog ada di `src/data/story`.
