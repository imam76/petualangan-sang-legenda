---
id: 78
title: "Quest sebagai data: berurutan, muncul dengan peluang, selesai sekali"
milestone: "M4.5: Desa dan Ekspedisi"
labels: [cerita, core, papan]
status: done
---

# #78 Quest sebagai data: berurutan, muncul dengan peluang, selesai sekali

**Tujuan:** Quest menumpang di sebuah wilayah sampai selesai. Langkahnya berurutan, kartunya muncul di run dengan peluang (tidak selalu ada), dan pemain boleh mengambil atau melewatinya. Begitu quest selesai, ia tidak muncul lagi dan wilayah berjalan seperti biasa. Misi Nenek menjadi quest pertama, di Hutan Luar (keputusan pemilik proyek, 1 Desember 2026).

**Keputusan**
- Quest tidak terikat wilayah. Wilayah tetap sama; quest hanya menumpang selama belum selesai.
- **Berurutan.** Langkah berikutnya hanya bisa muncul sesudah langkah sebelumnya diambil. Quest yang bersyarat quest lain baru bisa muncul sesudah quest itu selesai.
- **Muncul dengan peluang.** Kartu quest tidak pasti ada di sebuah run. Kalau tidak muncul, tidak terjangkau, atau dilewati, peluangnya tetap ada di run berikutnya.
- **Selesai sekali.** Quest yang selesai tidak pernah muncul lagi.
- Misi Nenek selesai saat Nenek sampai di rumahnya, apa pun pilihan pemain soal cincin.
- Cincin hanya bahan pertimbangan pemain. Diterima: ada kemungkinan cerita berkembang. Ditolak: kemungkinan itu hilang, dan cincin tidak ditawarkan lagi.
- Desa terbuka sejak awal. Hero baru langsung ke desa.
- "Cincin yang Terjaga" bukan quest. Cincin hanya item yang kemampuannya terbuka di level 5 (`activeWhen`, sudah ada).
- Mimpi Besar adalah tujuan jangka panjang game (menjadi legenda), dicapai lewat grinding dan quest-quest penting. Konsep lengkapnya sengaja dipangkas dulu untuk menekan biaya awal.

**Lingkup**
- **Data quest**: id, nama, wilayah tempat ia muncul, syarat muncul (misalnya quest lain sudah selesai), dan langkah-langkahnya berurutan. Tiap langkah punya kartu dan syaratnya (babak, baris, level, flag, item). Kartu langkah pertama juga punya peluang muncul. Kartu penutup quest boleh ada.
- **Kartu langkah pertama diundi seperti kartu dek** dengan peluang dari data *(awal, disetujui sebagai titik berangkat: misi Nenek muncul di sekitar 50% run Hutan Luar)*. Ia hanya muncul di baris dan babak yang diizinkan syaratnya (Nenek: saat senja), paling banyak sekali per run, dan di kolom mana pun. Seperti kartu lain, ia belum tentu terjangkau karena aturan kolom. Tidak diambil berarti quest belum dimulai di run itu.
- **Langkah berikutnya** muncul sesudah langkah sebelumnya diambil dan syaratnya terpenuhi. Sesudah menolong Nenek, quest boleh menambah kartu ke dek *(usulan)*, misalnya serigala lebih sering saat senja supaya jalan pulang bersama Nenek terasa lebih berbahaya.
- **Kartu penutup quest** menggantikan akhir wilayah kalau quest sudah dimulai. Rumah Nenek ada di desa, jadi menolong Nenek berarti run berakhir pulang, tanpa pilihan lanjut ke Hutan Dalam. Itulah harga menolong.
- **Wilayah boleh tanpa kartu penutup** (sebelumnya direncanakan di #70): wilayah seperti itu selesai begitu baris terakhirnya dilewati. Penutup Hutan Awal sekarang (Rumah Nenek) pindah menjadi milik quest.
- Quest yang sedang berjalan dicatat di state run, dan save run naik versi dengan migrasinya. Quest yang selesai dicatat di profil bersama hasil run lain saat pulang. Kalah sebelum quest selesai berarti quest belum selesai. Profil naik versi dengan migrasinya.
- **Misi Nenek dipindah dari data wilayah `hutan_awal` ke quest**: langkah 1 "Nenek di Tepi Jalan", penutup "Rumah Nenek".
- **Mimpi Besar**: kartu ceritanya tetap pembuka run pertama hero baru, yang memperkenalkan tujuan game. Tujuan besarnya belum dibuat (lihat Keputusan).
- **Naskah `rumah_nenek.ink`** dan keterangan akhir "Cincin Masih di Jari Nenek" tidak lagi menjanjikan pengulangan. Usulan teks, diperiksa pemilik proyek sebelum dipakai:
  - Nenek saat ditolak: "Ya sudah, Nenek simpan saja. Cincin tua memang lebih betah di jari yang tua." (menggantikan "Kalau kamu berubah pikiran, antar Nenek lagi lain kali.")
  - Keterangan akhir: "Kamu mengantar Nenek sampai rumah dan menolak cincinnya dengan halus. Cincin itu tetap di jari Nenek."
- **Gerbang wilayah lewat akhir cerita** (`afterEnding`, dan kunci wilayah di `villageRegions`) dihapus; desa sudah menentukan wilayah tujuan sejak #68.
- **Hutan Dalam**: cerita pembuka "bawa cincin atau tinggalkan" dihapus. Cincin sudah ada di bawaan hero (atau di gudang, #75), jadi membawanya atau tidak adalah keputusan pemain di desa. Beat "Cincin yang Terjaga" dan penutup "Jalan Pulang" (yang menagih target level 5 dengan cincin) juga dicabut; naskah dan akhir ceritanya yang tak terpakai dibicarakan dengan pemilik proyek sebelum dihapus.
- Bot simulasi bisa mengambil atau melewati quest. `tests/tempo.test.ts`: penjaga misi Nenek diperbarui lewat `bun run sim` (run yang menolong Nenek), tidak dihapus.
- `docs/cerita.md` (Prolog) dan GDD (Alur; Papan: kartu quest; "Tempat prolog" keluar dari "Belum diputuskan") diperbarui, entri Riwayat ditambah.

**Selesai jika**
- [x] Dengan ratusan seed, kartu Nenek muncul di sekitar persentase run yang ditulis di data, hanya saat senja, dan tidak pernah dua kali di satu run (test).
- [x] Peluang misi Nenek hanya ada di data.
- [x] Memilih kolom lain saat kartu Nenek ada di baris terdepan tidak memicu apa pun: tidak ada cerita, flag, atau catatan quest, dan papan maju seperti biasa (test).
- [x] Run yang tidak memuat, tidak menjangkau, atau melewati kartu Nenek berjalan seperti run biasa, tanpa Rumah Nenek di akhir; di run berikutnya kartu Nenek tetap bisa muncul (test).
- [x] Rumah Nenek hanya muncul sesudah kartu Nenek diambil (test urutan).
- [x] Menolong Nenek membuat run berakhir di rumah Nenek dan pulang; misi selesai, dan sesudah itu kartu Nenek tidak pernah muncul lagi (test).
- [x] Menolak cincin tetap menyelesaikan misi, dan cincin tidak ditawarkan lagi (test).
- [x] Kalah sesudah menolong Nenek tetapi sebelum sampai rumahnya membuat misi Nenek belum selesai (test).
- [x] Quest contoh di test bisa ditambahkan hanya dengan data, tanpa kode baru.
- [x] Save run dan profil versi sebelumnya bisa dimuat (test migrasi).
- [x] Dicek di browser: kartu quest di papan dan run yang ditutup di rumah Nenek.

**Bergantung pada:** #67, #68

**Catatan pengerjaan**
- Data quest di `src/data/quests.ts` (`QuestDef` di `content.ts`), aturannya di `src/core/quest.ts`: kartu pembuka diundi ke dek saat run dibuat (`placeQuestCards`), dan kartu yang diambil dicatat di `state.quests` (`noteQuestCard`). Melewati kartu tidak menyentuh state sama sekali. Validasi konten menolak kartu quest yang juga ada di dek, beat, atau penutup wilayah, jadi cincin Nenek hanya bisa didapat lewat misi Nenek.
- Misi selesai saat kartu Rumah Nenek diambil, sebelum pilihan soal cincin, jadi menerima atau menolak sama-sama menyelesaikannya.
- Mimpi Besar menjadi quest pembuka berpeluang 100% di baris pertama, tanpa penutup. Kalau baris pertama berisi potion semua (jarang), ia tidak muncul di run itu dan muncul lagi di run berikutnya.
- Belum dibuat: kartu tambahan dari quest sesudah diterima (misalnya serigala saat senja). Sejak #69 dek Hutan Luar tidak memuat serigala, jadi jalan pulang bersama Nenek sama sepinya dengan run biasa; kartu tambahan dari quest belum punya issue.
- Naskah `hutan_dalam`, `cincin_terjaga`, dan `pulang` beserta kartu dan akhir ceritanya tidak dipakai lagi tetapi belum dihapus; menunggu keputusan pemilik proyek.
- Profil yang dibuat sebelum #78: hero yang sudah membawa cincin Nenek dicatat sudah menyelesaikan Mimpi Besar dan misi Nenek, supaya tidak ditawari cincin kedua (dijaga test data). Hero lain mulai dari daftar quest kosong.
- Simulasi bot dan cek browser: lihat Riwayat GDD (1 Desember 2026, #78).
