---
id: 26
title: "Simpan dan lanjutkan run"
milestone: "M3: Progresi dan Build"
labels: [core, infra]
status: done
---

# #26 Simpan dan lanjutkan run

**Tujuan:** Pemain bisa berhenti kapan saja dan melanjutkan nanti.

**Lingkup**
- Simpan otomatis setelah tiap action.
- Penyimpanan lokal lewat satu antarmuka `SaveStore` (browser dulu; Electron dan Android menyusul di M9).
- Nomor versi skema save dan fungsi migrasi antar-versi.
- Tombol Lanjutkan di layar judul; save yang rusak ditangani tanpa crash.

**Selesai jika**
- [x] Menutup tab di tengah battle lalu membukanya lagi melanjutkan di giliran yang sama.
- [x] Test migrasi dari satu versi skema ke versi berikutnya.

**Bergantung pada:** #2, #14

**Catatan pengerjaan**
- `SaveStore` (async, supaya Electron dan Android bisa menyusul di M9) dengan adapter localStorage di `src/platform`. Save berupa state run berbungkus `SAVE_VERSION` dan penanda game; `parseSave` tidak pernah melempar error dan menyaring save rusak, terlalu baru, tanpa migrasi, atau tidak cocok dengan konten (termasuk keterkaitan fase dan isi state).
- Simpan otomatis tiap action oleh `AutoSaver` (penulisan pertama sinkron, yang terbaru selalu menang, kegagalan penyimpanan hanya dilaporkan). Run baru menggantikan save lama; run berakhir menghapus save-nya. Hanya save yang benar-benar rusak yang dibuang oleh tombol Lanjutkan.
- Diverifikasi di browser: menutup tab di tengah battle (aksi tersisa 1) lalu membuka lagi melanjutkan di ronde dan aksi yang sama dengan state identik; test juga membuktikan run yang dilanjutkan dari save di tiap langkah menghasilkan hasil yang sama persis dengan tanpa henti.
- Test migrasi memakai rantai migrasi buatan (skema 1 ke 2 ke 3), karena versi 1 adalah bentuk pertama dan belum ada migrasi nyata.
