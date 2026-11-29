---
id: 1
title: "Setup proyek: Bun + Vite + TypeScript + PixiJS"
milestone: "M0: Fondasi"
labels: [infra]
status: done
---

# #1 Setup proyek: Bun + Vite + TypeScript + PixiJS

**Tujuan:** Proyek bisa dijalankan, di-build, dan diuji dengan satu perintah.

**Lingkup**
- Inisialisasi proyek Vite + TypeScript (mode strict) + PixiJS v8, dengan Bun sebagai package manager dan test runner.
- Struktur folder: `src/core` (logika murni, tanpa impor Pixi atau DOM), `src/render` (Pixi), `src/data` (konten), `src/net` (jaringan, diisi nanti).
- Script: `dev`, `build`, `test`, `lint`, `typecheck`. Linter dan formatter: Biome.
- README singkat cara menjalankan.

**Selesai jika**
- [x] `bun run dev` menampilkan canvas Pixi dengan judul game.
- [x] `bun run build`, `bun test`, `bun run lint`, dan `bun run typecheck` lolos.
- [x] Ada pemeriksaan otomatis (lint atau test) yang gagal kalau `src/core` mengimpor dari `src/render`.
