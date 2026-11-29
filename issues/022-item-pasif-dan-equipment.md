---
id: 22
title: "Item pasif dan equipment"
milestone: "M3: Progresi dan Build"
labels: [progresi, core]
status: done
---

# #22 Item pasif dan equipment

**Tujuan:** Sumber utama kustomisasi build.

**Lingkup**
- Inventory item pasif dengan slot terbatas, sehingga pemain harus memilih apa yang dibawa.
- Equipment: senjata (menentukan dadu serang), zirah, dan aksesori.
- Item bisa memberi efek pasif, mengubah stat, atau menambah skill.
- Sumber item: kartu harta di papan, drop battle, event, dan pedagang (#23).
- Kelangkaan: biasa, langka, legendaris. Ada juga item terkutuk yang punya untung dan rugi.
- Layar inventory: lihat, pasang, buang.

**Selesai jika**
- [x] Minimal 15 item contoh, termasuk 2 item terkutuk.
- [x] Mengganti senjata mengubah dadu serang di battle.

**Bergantung pada:** #12, #14

**Catatan pengerjaan**
- Jenis item bertambah: jimat (`relic`, pasif, maksimum 4) di samping senjata, zirah, dan aksesori. Tiga slot equipment, tas cadangan (maksimum 3), dan inventory habis pakai (3). Bonus stat dihitung dari isi tas saat dibutuhkan, tidak disimpan, jadi melepas item mengembalikan stat persis semula.
- 25 item contoh, 3 terkutuk. Item terkutuk tidak bisa dilepas, diganti, atau dibuang; jalannya lewat penghapus kutukan di pedagang (#23). Layar tas (panel di papan, juga bisa dibuka di toko) menampilkan stat efektif, dadu serang, dan alasan penolakan. Diverifikasi di browser.
- Peti harta (`treasure`) ditambahkan sebagai jenis kartu papan; Peti Gelap hanya berisi item terkutuk dan ditandai "Terkutuk!".
