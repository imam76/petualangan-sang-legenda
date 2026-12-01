---
id: 74
title: "Syarat level untuk equipment dan jimat"
milestone: "M4.5: Desa dan Ekspedisi"
labels: [progresi, core, ui]
status: todo
---

# #74 Syarat level untuk equipment dan jimat

**Tujuan:** Equipment dan jimat boleh punya level minimum pemakai. Level menahan kualitas item, sedangkan kelangkaan menentukan keunikan efeknya (GDD, Desa dan ekspedisi: Syarat level item).

**Lingkup**
- Item boleh punya level minimum di data. Validasi konten menolaknya pada item habis pakai.
- Syarat dicek saat memasang, bukan saat mendapat atau membuat item. Memasang sebelum levelnya ditolak dengan alasan "Butuh Lv N", dan tas menampilkan "Butuh Lv N" seperti pilihan cerita yang terkunci.
- Equipment bersyarat yang didapat di run tidak dipasang otomatis kalau level hero belum cukup; ia masuk tas, atau terbuang kalau tas penuh (aturan lama).
- Jimat bersyarat mengikuti keputusan di bawah.
- Isi peti dan drop condong ke item yang sesuai level hero; item di atas level sesekali muncul. Bobotnya *(awal)* ada di data.
- Benda cerita tetap memakai bentuk "tertidur" (`activeWhen`); tidak berubah.
- Sebagian item yang ada diberi syarat level *(awal, usulan)*, dicatat di GDD.
- GDD: bagian ini dipindah ke aturan yang berlaku, entri Riwayat ditambah.

**Arahan pemilik proyek:** item yang belum bisa dipakai dibiarkan menjadi pilihan pemain: dijual sekarang, atau disimpan sampai levelnya cukup lalu dilihat efeknya.

**Menunggu keputusan**
- Ke mana jimat bersyarat pergi sebelum levelnya tercapai. Jimat selalu aktif selama dibawa, dan tas sekarang hanya menampung equipment. Pilihannya: tas juga menampung jimat cadangan yang belum bisa dipasang (dan jimat bisa dipasang atau dilepas seperti equipment); jimat dibawa di slot jimat tetapi tertidur sampai levelnya; atau jimat seperti itu langsung dicatat sebagai bawaan pulang.

**Selesai jika**
- [ ] Senjata dengan syarat level 5 ditolak dipasang oleh hero level 4 dengan alasan "Butuh Lv 5", dan bisa dipasang begitu hero level 5 (test).
- [ ] Equipment bersyarat dari peti masuk tas dan tidak terpasang otomatis sebelum levelnya.
- [ ] Item habis pakai dengan syarat level ditolak validasi konten.
- [ ] Dengan banyak seed, peti lebih sering memberi item yang sesuai level hero daripada yang di atasnya (test).
- [ ] Dicek di browser: label "Butuh Lv N" di tas.

**Bergantung pada:** #67
