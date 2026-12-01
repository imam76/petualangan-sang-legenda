---
id: 71
title: "Buruan: skill check melawan stat buruan"
milestone: "M4.5: Desa dan Ekspedisi"
labels: [papan, core, konten]
status: todo
---

# #71 Buruan: skill check melawan stat buruan

**Tujuan:** Hewan di papan ditangkap dengan satu lemparan dadu, stat hero melawan stat buruan, tanpa battle. Buruan yang berbeda menguji stat yang berbeda, jadi latar belakang ikut berguna (GDD, Desa dan ekspedisi: Hutan Luar).

**Lingkup**
- **Kartu buruan** (jenis kartu baru) dengan data: stat yang diuji, nilai stat buruan, hasil (bahan dan jumlahnya), dan XP.
- Empat buruan dengan stat dan nilai dari GDD *(awal, usulan)*: Burung (Kelincahan 0), Ikan (Akal 0), Rusa (Kelincahan 4), Babi Hutan (Kekuatan 4).
- Hasil buruan *(awal, usulan)*, karena GDD belum menyebutnya: Burung memberi Daging Unggas ×1 dan 2 XP; Ikan memberi Ikan ×1 dan 2 XP; Rusa memberi Kulit ×1, Daging ×2, dan 6 XP; Babi Hutan memberi Daging ×3 dan 6 XP. Bahan baru ini ditambahkan ke data bahan (#69).
- DC = 10 + nilai stat buruan. Angka dasar 10 *(awal)* ada di data.
- Memilih kartu buruan melempar `1d20 +` stat efektif hero melawan DC, dengan RNG run, dicatat sebagai event dan dianimasikan seperti skill check di kartu event. Berhasil: bahan dan XP (XP lewat jalur yang sama dengan sumber lain). Gagal: buruan kabur, kartunya habis tanpa hasil, dan papan tetap maju.
- Kartu buruan di papan menampilkan stat, DC, dan peluang hero sekarang (persen) sebelum dipilih.
- Ikon: Burung `b/icon_hen`, Ikan `b/icon_fish_trout`, Babi Hutan `b/icon_pig`; hasilnya `b/icon_drumstick_raw`, `b/icon_fish_carp`, `b/icon_leather`, `b/icon_ham_raw`. Pack tidak punya ikon rusa, jadi Rusa memakai ikon sementara sampai ada aset.
- Buruan masuk dek Hutan Luar dengan bobot GDD *(awal, usulan)*.
- Bot simulasi menangani buruan; `tests/tempo.test.ts` diperbarui lewat `bun run sim`.
- GDD: aturan buruan dipindah ke aturan yang berlaku, entri Riwayat ditambah.

**Selesai jika**
- [ ] Petarung baru berlatar Pedagang Keliling melihat peluang 60%, 60%, 40%, dan 45% di kartu Burung, Ikan, Rusa, dan Babi Hutan.
- [ ] Hero berlatar Pemburu melihat peluang Burung naik ke 65% dan Rusa ke 45%.
- [ ] Dengan seed yang sama hasil lemparannya sama; berhasil memberi bahan dan XP, gagal tidak memberi apa pun dan papan tetap maju (test).
- [ ] Stat, nilai, DC dasar, hasil, dan XP buruan hanya ada di data.
- [ ] Dicek di browser: peluang di kartu dan animasi dadu.

**Bergantung pada:** #69
