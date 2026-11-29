---
id: 20
title: "XP, level, dan pilihan perk"
milestone: "M3: Progresi dan Build"
labels: [progresi, core]
status: done
---

# #20 XP, level, dan pilihan perk

**Tujuan:** Hero berkembang selama run, dan tiap run menghasilkan build yang berbeda.

**Lingkup**
- XP dari battle dan event; kurva level di data.
- Naik level: HP maksimum bertambah, lalu pemain memilih 1 dari 3 perk acak.
- Perk didefinisikan data lewat sistem efek (#12), punya kelangkaan dan syarat kelas.
- Monster punya level, dipakai untuk hadiah XP dan untuk #21.

**Selesai jika**
- [x] Layar pilih perk muncul saat naik level dan pilihannya langsung berlaku.
- [x] Minimal 12 perk contoh, sebagian besar mengubah cara bermain dan bukan sekadar menambah angka.

**Bergantung pada:** #12, #14

**Catatan pengerjaan**
- Kurva level (10 tingkat) dan HP per level ada di `src/data/progression.ts`; monster punya `level`. `gainXp` ditambahkan sebagai jenis efek, jadi perk (dan nanti event) bisa memberi XP lewat sistem yang sama.
- Naik level terjadi seketika (HP naik), tetapi tawaran 3 perk baru muncul begitu hero kembali ke papan, bukan di tengah battle. Selama tawaran terbuka, `choosePerk` satu-satunya action yang sah; ini juga menjaga save dan co-op nanti tetap sederhana.
- 18 perk contoh (13 berupa aturan, bukan angka), 3 di antaranya khusus Petarung. Diverifikasi di browser (mouse, tombol 1 sampai 3, dan sentuhan): panel pilih perk muncul sesudah battle yang menaikkan level dan pilihannya langsung berlaku. Uji sentuhan menemukan bug (kartu papan tetap terblokir sesudah perk dipilih) dan sudah diperbaiki.
