---
id: 66
title: "Kartu hero di papan dan seret-lepas (drag and drop)"
milestone: "M1: Prototipe Papan"
labels: [papan, ui]
status: todo
---

# #66 Kartu hero di papan dan seret-lepas (drag and drop)

**Tujuan:** Hero tampil sebagai kartu di papan, dan pemain maju dengan menyeret kartu hero ke kartu tujuan.

**Lingkup**
- Hero digambar sebagai kartu di bawah baris terdepan, menggantikan bidak. Kartunya memuat portrait (boleh placeholder), HP, dan Perisai.
- Menyeret kartu hero lalu melepasnya di atas kartu baris terdepan yang terjangkau sama artinya dengan memilih kartu itu. Aturan kolom tetap mengikuti #3 dan tetap diputuskan core (#7).
- Selama diseret: kartu tujuan yang sah ditandai, dan kartu yang sedang ditunjuk diberi penekanan.
- Dilepas di kartu yang tak terjangkau atau di luar papan: kartu hero kembali ke tempatnya dan state tidak berubah.
- Klik atau tap pada kartu tujuan tetap berfungsi sebagai cara lain memilih.
- Berjalan dengan mouse dan sentuhan.

**Selesai jika**
- [ ] Satu wilayah bisa ditamatkan hanya dengan seret-lepas, dengan mouse maupun sentuhan.
- [ ] Melepas kartu hero di kartu yang tak terjangkau atau di luar papan tidak mengubah state.
- [ ] Klik atau tap tetap bisa dipakai untuk memilih kartu.

**Bergantung pada:** #10
