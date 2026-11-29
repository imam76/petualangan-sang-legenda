---
id: 42
title: "Server relay (Bun WebSocket) dan lobi kode undangan"
milestone: "M6: Co-op Online"
labels: [coop, infra, ui]
status: todo
---

# #42 Server relay (Bun WebSocket) dan lobi kode undangan

**Tujuan:** Mengajak teman bermain cukup dengan membagikan kode.

**Lingkup**
- Server relay kecil dengan WebSocket bawaan Bun: buat room, gabung dengan kode, dan teruskan pesan antara dua pemain. Server tidak menjalankan logika game.
- Layar lobi: buat room, masukkan kode, lihat status rekan, pilih hero, tombol siap.
- Batas dasar: ukuran pesan, jumlah room, dan room kosong dihapus otomatis.
- Deploy server ke satu layanan hosting murah dan catat caranya.

**Selesai jika**
- [ ] Dua browser di jaringan berbeda bisa masuk room yang sama dan memulai run.
- [ ] Kode salah atau room penuh memberi pesan yang jelas.

**Bergantung pada:** #41
