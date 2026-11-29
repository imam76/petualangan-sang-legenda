---
id: 13
title: "Stat hero dan sistem dadu"
milestone: "M2: Battle Mode"
labels: [core, battle]
status: todo
---

# #13 Stat hero dan sistem dadu

**Tujuan:** Dasar angka untuk battle dan skill check.

**Lingkup**
- Stat hero sesuai #3 (usulan: Kekuatan, Kelincahan, Akal, Karisma), ditambah HP maksimum dan Perisai.
- Notasi dadu seperti `1d6+2`, dilempar lewat RNG ber-seed (#2).
- Aturan damage: dadu menentukan besarnya; tidak ada serangan yang meleset total.
- Skill check: d20 + modifier stat melawan angka kesulitan (DC). Dipakai kartu event (#29).

**Selesai jika**
- [ ] Test untuk parser dadu dan sebaran hasil lemparan.
- [ ] Tiap lemparan tercatat sebagai event supaya bisa dianimasikan.

**Bergantung pada:** #2, #3
