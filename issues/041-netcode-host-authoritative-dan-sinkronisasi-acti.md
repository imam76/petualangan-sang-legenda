---
id: 41
title: "Netcode: host-authoritative dan sinkronisasi action"
milestone: "M6: Co-op Online"
labels: [coop, infra]
status: todo
---

# #41 Netcode: host-authoritative dan sinkronisasi action

**Tujuan:** Dua pemain di tempat berbeda melihat game yang sama persis.

**Lingkup**
- Satu pemain menjadi host yang menjalankan core. Tamu mengirim action yang diinginkan; host memvalidasi lalu menyiarkan action yang sah.
- Kedua sisi menerapkan action yang sama ke state masing-masing. Ini mungkin karena core deterministik (#2).
- Checksum state berkala; kalau berbeda, tamu meminta state penuh dari host.
- Protokol pesan bertipe dan bernomor versi di `src/net`, dengan transport yang bisa diganti (transport tiruan dipakai di test).

**Selesai jika**
- [ ] Test: dua instance core yang terhubung lewat transport tiruan tetap sinkron selama satu run penuh, termasuk saat pesan tertunda.
- [ ] Action dari pemain yang bukan gilirannya ditolak host.

**Bergantung pada:** #40
