---
id: 59
title: "Build desktop (Electron)"
milestone: "M9: Rilis 1.0"
labels: [rilis]
status: todo
---

# #59 Build desktop (Electron)

**Tujuan:** Aplikasi desktop untuk Windows, Linux, dan macOS.

**Lingkup**
- Bungkus build web dengan Electron; halaman game tidak diberi akses Node.
- `SaveStore` (#26) memakai folder data pengguna.
- Layar penuh, ikon, nama aplikasi, dan pengaturan jendela.
- Installer untuk tiap OS; tanda tangan kode sesuai kebutuhan toko.
- Tambahkan `electron` ke `trustedDependencies` supaya binary-nya terunduh saat `bun install`.

**Selesai jika**
- [ ] Installer terpasang dan berjalan di ketiga OS (macOS boleh menyusul kalau belum ada perangkatnya).
- [ ] Save bertahan setelah aplikasi diperbarui.

**Bergantung pada:** #57
