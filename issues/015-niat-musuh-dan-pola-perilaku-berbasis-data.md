---
id: 15
title: "Niat musuh dan pola perilaku berbasis data"
milestone: "M2: Battle Mode"
labels: [battle, core]
status: todo
---

# #15 Niat musuh dan pola perilaku berbasis data

**Tujuan:** Pemain bisa merencanakan karena tahu apa yang akan dilakukan musuh.

**Lingkup**
- Tiap monster punya pola di data: urutan tetap, pilihan berbobot, dan syarat sederhana (misalnya "jika HP di bawah 50%").
- Niat giliran berikutnya ditentukan di akhir giliran musuh dan terlihat oleh pemain, lengkap dengan jenis aksi dan angkanya.
- Jenis niat awal: serang, serang berat (butuh satu giliran ancang-ancang), bertahan, pasang status, panggil bantuan.

**Selesai jika**
- [ ] Tiga monster contoh punya pola yang terasa berbeda saat dilawan.
- [ ] Test: niat yang ditampilkan selalu sama dengan aksi yang benar-benar dilakukan.

**Bergantung pada:** #14
