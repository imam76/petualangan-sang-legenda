---
id: 26
title: "Simpan dan lanjutkan run"
milestone: "M3: Progresi dan Build"
labels: [core, infra]
status: todo
---

# #26 Simpan dan lanjutkan run

**Tujuan:** Pemain bisa berhenti kapan saja dan melanjutkan nanti.

**Lingkup**
- Simpan otomatis setelah tiap action.
- Penyimpanan lokal lewat satu antarmuka `SaveStore` (browser dulu; Electron dan Android menyusul di M9).
- Nomor versi skema save dan fungsi migrasi antar-versi.
- Tombol Lanjutkan di layar judul; save yang rusak ditangani tanpa crash.

**Selesai jika**
- [ ] Menutup tab di tengah battle lalu membukanya lagi melanjutkan di giliran yang sama.
- [ ] Test migrasi dari satu versi skema ke versi berikutnya.

**Bergantung pada:** #2, #14
