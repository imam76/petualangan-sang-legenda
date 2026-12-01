---
id: 75
title: "Gudang: simpan dan ambil barang"
milestone: "M4.5: Desa dan Ekspedisi"
labels: [progresi, ui]
status: todo
---

# #75 Gudang: simpan dan ambil barang

**Tujuan:** Barang yang tidak dibawa berangkat disimpan di gudang desa, dan pemain memilih bawaannya sebelum berangkat (GDD, Desa dan ekspedisi: Yang dibawa terus).

**Lingkup**
- Gudang (dibuat di #69 untuk bahan) juga menyimpan barang: equipment, jimat, dan item habis pakai.
- Di desa, pemain memindahkan barang dari hero ke gudang dan sebaliknya, dengan batas slot hero (satu per equipment, jimat 4, tas 3, habis pakai 3) dan syarat level (#74).
- Item terkutuk tidak bisa disimpan, sama seperti tidak bisa dilepas atau dibuang.
- Isi gudang tidak ikut berangkat, jadi tidak pernah hilang karena kalah.
- Profil naik versi dengan migrasinya.
- GDD: gudang dipindah ke aturan yang berlaku, entri Riwayat ditambah.

**Menunggu keputusan**
- Kapasitas gudang (ada di daftar "Belum diputuskan"). Usulan sementara: tanpa batas dulu, lalu batasnya ditambahkan sebagai data begitu diputuskan.

**Selesai jika**
- [ ] Equipment dari tas bisa disimpan di gudang dan diambil lagi sebelum run berikutnya.
- [ ] Barang tidak bisa diambil kalau slot hero untuknya penuh, dengan alasan yang jelas.
- [ ] Item terkutuk tidak bisa disimpan.
- [ ] Dicek di browser: panel gudang di desa.

**Bergantung pada:** #68, #69, #74
