---
id: 23
title: "Kartu pedagang"
milestone: "M3: Progresi dan Build"
labels: [progresi, papan]
status: done
---

# #23 Kartu pedagang

**Tujuan:** Memberi koin kegunaan dan memberi pemain keputusan belanja.

**Lingkup**
- Kartu pedagang di papan membuka toko: 3 atau 4 item acak, pemulihan HP, dan hapus kutukan.
- Harga mengikuti kelangkaan; Karisma memberi potongan harga.
- Stok ditentukan seed, jadi tidak berubah kalau toko dibuka ulang.

**Selesai jika**
- [x] Membeli mengurangi koin dan menambah item.
- [x] Pembelian dengan koin kurang ditolak dengan pesan yang jelas.

**Bergantung pada:** #22

**Catatan pengerjaan**
- Kartu pedagang membuka fase `shop`. Stok 4 item diundi dari seed run, wilayah, dan kedalaman lalu disimpan di state, jadi tidak berubah kalau toko dibuka ulang atau run dimuat dari save (ada test). Toko juga menjual pemulihan HP dan penghapus kutukan.
- Harga mengikuti kelangkaan (dijaga test data) dan dipotong 5% per poin Karisma efektif, maksimum 30%. Pembelian yang gagal menampilkan alasan dari core ("Koin tidak cukup: harganya 16, koin Anda 3."). Diverifikasi di browser dengan mouse dan sentuhan.
