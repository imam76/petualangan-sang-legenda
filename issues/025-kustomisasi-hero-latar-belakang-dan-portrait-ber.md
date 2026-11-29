---
id: 25
title: "Kustomisasi hero: latar belakang dan portrait berlapis"
milestone: "M3: Progresi dan Build"
labels: [progresi, ui, art]
status: done
---

# #25 Kustomisasi hero: latar belakang dan portrait berlapis

**Tujuan:** Pemain merasa hero itu miliknya sejak sebelum run dimulai.

**Lingkup**
- Layar buat hero: nama, kelas, latar belakang, dan tampilan.
- Latar belakang (misalnya pemburu, pedagang, bekas prajurit) memberi bonus stat kecil dan membuka pilihan khusus di kartu event.
- Portrait berlapis: bentuk wajah, rambut, warna kulit, warna pakaian, aksesori. Tiap lapis adalah gambar terpisah yang ditumpuk.
- Portrait tampil di papan, battle, dan event.

**Selesai jika**
- [x] Minimal 4 latar belakang dan 3 pilihan untuk tiap lapis portrait (boleh placeholder).
- [x] Hero hasil kustomisasi tersimpan di state run.

**Bergantung pada:** #24

**Catatan pengerjaan**
- 4 latar belakang (bonus +1 satu stat) dan portrait berlapis dengan 5 lapis (kulit, wajah, pakaian, rambut, hiasan), masing-masing 3 pilihan, digambar prosedural sebagai placeholder. Tiap lapis adalah objek gambar terpisah yang ditumpuk; yang tersimpan di state hanya id pilihannya, jadi art final (#52) tinggal mengganti gambarnya.
- Layar buat hero (nama lewat elemen input tersembunyi supaya papan ketik layar sentuh muncul, kelas, latar belakang, tampilan, tombol acak) dengan ringkasan stat yang dihitung `createGame` yang sama. Hero terakhir diingat untuk run berikutnya.
- Portrait tampil di papan (kartu hero dan HUD) dan battle. **Belum:** layar event belum ada (M4); `PortraitView` sudah siap dipakai di #29. Pilihan khusus kartu event dari latar belakang juga menunggu M4.
