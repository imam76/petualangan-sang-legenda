---
id: 72
title: "Kelangkaan empat tingkat"
milestone: "M4.5: Desa dan Ekspedisi"
labels: [progresi, konten, ui]
status: todo
---

# #72 Kelangkaan empat tingkat

**Tujuan:** Satu skala kelangkaan untuk item dan untuk seberapa jarang sebuah kartu muncul di dek wilayah: Biasa, Langka, Sangat Langka, Legendaris (GDD, Desa dan ekspedisi: Kelangkaan).

**Lingkup**
- Tingkat **Sangat Langka** (SR) ditambahkan di antara Langka dan Legendaris. Legendaris yang sekarang menjadi tingkat tertinggi (UR); item dan perk yang sudah ada tidak berubah tingkat.
- Bobot SR untuk tawaran perk dan stok toko *(awal, usulan)*: Biasa 6, Langka 3, Sangat Langka 2, Legendaris 1. Pita harga dasar SR *(awal, usulan)*: 65 sampai 95 koin. Test pita harga diperbarui.
- `RARITY_COLORS` mendapat warna dan label SR, dipakai di tas, toko, dan tawaran perk.
- **Kelangkaan kartu di dek**: entri dek boleh diberi label kelangkaan, karena kartu yang sama bisa berbeda tingkat di wilayah lain (Tikus Hutan Legendaris di Hutan Luar, biasa di Hutan Dalam). Labelnya tampil di kartu papan sebagai warna bingkai. Bobot tetap yang menentukan seberapa sering kartu muncul.
- Label dek Hutan Luar diisi sesuai GDD: Burung dan Ikan Biasa, Rusa dan Babi Hutan Sangat Langka, monster level 1 Legendaris, bahan mengikuti kelangkaan bahannya.
- GDD: Item dan equipment (Kelangkaan) diperbarui, entri Riwayat ditambah.

**Selesai jika**
- [ ] Konten sah dengan empat tingkat, dan tingkat yang tidak dikenal ditolak validasi.
- [ ] Item SR tampil dengan warna dan label "Sangat Langka" di tas dan toko.
- [ ] Kartu Rusa di Hutan Luar tampil berbingkai Sangat Langka; kartu tanpa label tampil seperti sekarang.
- [ ] Bobot dan pita harga SR hanya ada di data.
- [ ] Dicek di browser.

**Bergantung pada:** #69, #71
