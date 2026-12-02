# Petualangan Sang Legenda: cerita

Acuan cerita. Aturan mainnya ada di `gdd.md`. Draf lama yang lebih besar (tiga wilayah, tiga akhir) disimpan di `arsip/cerita-tanah-gelar.md` dan bukan acuan lagi.

## Keputusan

Cerita awal sengaja kecil dan murah: **satu desa, dua hutan, satu nenek, satu cincin**. Lore tidak diperbesar dulu; yang dikunci lebih dulu adalah loop bermain dari level 1 sampai level 5. Cerita tumbuh mengikuti gameplay, bukan sebaliknya.

Dua hal yang dijaga:

- **Cita-cita hero tidak ditertawakan.** Ia serius ingin menjadi legenda, raja seluruh alam, walau hari ini baru sanggup melawan tikus hutan. Kontras itulah identitas gamenya.
- **Cincin bukan artefak dewa.** Kalimat Nenek dipertahankan apa adanya: "Cincin ini tidak terlalu istimewa, Nak. Tapi cukup berguna untuk membantu keseharianmu." Cincin itu benda utilitas, bukan kekuatan tempur.

## Syarat engine

Cerita awal boleh murah, tetapi engine harus siap untuk cerita yang kompleks dan murah diubah: **menambah cabang cerita berarti menambah data, bukan kode.** Ini berlaku untuk semua pekerjaan cerita berikutnya.

Yang sudah berupa data sekarang:

| Hal | Di mana | Kode yang berubah saat ditambah |
| --- | --- | --- |
| Teks, pilihan, cabang, akibat | naskah `.ink` di `src/data/story/` | tidak ada |
| Quest: wilayah, peluang muncul, baris, kartu pembuka dan penutup, urutan antar-quest | `src/data/quests.ts` | tidak ada |
| Cerita wajib yang tidak boleh terlewat (level, flag, babak, item) | `beats` di `src/data/regions.ts` | tidak ada |
| Suasana dan isi dek per babak (siang, senja, malam) | `acts` dan `deck` di `regions.ts`; gambar latar per suasana di `REGION_SCENERY` (`src/render/theme.ts`) | tidak ada |
| Adegan percakapan: latar dan tokoh | latar = `STORY_SCENERY` per cerita (`src/render/theme.ts`), atau gambar wilayah dan babak tempat kartunya muncul kalau cerita tidak punya latar sendiri; tokoh = tag `# pembicara:` di naskah, gambarnya di `SPEAKER_ART` | tidak ada |
| Benda cerita dan kapan kemampuannya terbangun | `keepsake` dan `activeWhen` di `src/data/items.ts` | tidak ada |
| Akhir cerita | `endings` di `src/data/stories.ts`, dipanggil naskah lewat `tamat(id)` | tidak ada |

Salah ketik tertangkap saat build atau saat game dimuat, bukan di tengah permainan: sintaks naskah, fungsi yang tidak dikenal, tag pilihan, dan id item, monster, kelas, akhir cerita, serta flag yang dibaca tetapi tidak pernah dipasang.

Kode baru hanya perlu kalau cerita butuh **kemampuan baru**, misalnya fungsi naskah baru (daftar `STORY_FUNCTIONS` di `src/core/story.ts`) atau jenis syarat baru (`src/core/condition.ts`).

## Prolog

Prolog terjadi di dua wilayah yang dipilih dari desa. Hero dibawa terus dari run ke run (level, perk, barang, koin; #67), dan desa terbuka sejak awal (#68). Ceritanya menumpang di wilayah sebagai **quest** (#78): kartunya muncul dengan peluang, boleh dilewati tanpa akibat apa pun, dan quest yang selesai tidak muncul lagi. Wilayahnya sendiri tetap hutan biasa.

**Hutan Luar** (10 baris, babak Siang, Senja, dan Malam; dulu Hutan Awal, #69). Hutan dekat desa, tempat mencari bahan: kebanyakan kartu bahan (ranting, rumput, kayu, jamur; batu, tanaman obat, dan telur di baris belakang), sesekali temuan langka, dan tikus yang jarang sekali. Tanpa potion dan tanpa kartu penutup.

| Quest | Di papan | Naskah |
| --- | --- | --- |
| Mimpi Besar | Kartu cerita di baris pertama (peluang 100%). Cita-cita hero, dan uang saku untuk satu bekal: ramuan, perisai, atau disimpan. Selesai begitu diambil. | `mimpi_besar` |
| Misi Nenek | Kartu "Nenek di Tepi Jalan" muncul saat senja di sekitar separuh run *(awal)*. Mengambilnya berarti menolong: Nenek ikut pulang, dan "Rumah Nenek" menunggu di akhir hutan. Melewatinya tidak memicu apa pun; tidak ada cincin, dan run berjalan biasa. | `nenek_tersesat`, `rumah_nenek` |

Misi Nenek selesai begitu Nenek sampai di rumahnya, ternyata di desa yang sama: sup, nasihat, dan tawaran cincin. Run berakhir di sana, jadi hero yang menolong Nenek pulang dari Hutan Luar, membawa bahan yang sudah dikumpulkan. Cincin hanya bisa didapat di sini. Ia memakan satu slot jimat; kalau slot penuh, pilihan "Terima" terkunci, dan pemain membuang satu jimat lewat Tas (tas boleh dibuka selama kartu cerita terbuka), atau menolak. Dua penutup:

- **Cincin dari Nenek**: cincin diterima.
- **Cincin Masih di Jari Nenek**: cincin ditolak. Cincin dan kemungkinan ceritanya hilang; Nenek tidak menawarkannya lagi.

**Hutan Dalam** (15 baris). Jauh dari desa, jadi monster memang rapat: tikus dan serigala, Beruang Buas mulai baris 8, peti besi dan peti gelap mulai baris 9. Di sinilah hero naik level. Tanpa quest dan tanpa kartu penutup. Cincin Nenek, kalau dibawa, bangun di level 5 seperti item biasa (`activeWhen`); bangunnya bukan cerita dan tidak menutup run.

Ceritanya lurus. Pilihan dialog hanya mengubah cara (dan untung-rugi kecil); yang mengubah arah hanya menolong Nenek atau tidak, dan menerima cincinnya atau tidak.

**Mimpi Besar** adalah tujuan jangka panjang game: hero ingin menjadi legenda, dan tujuan itu tercapai lewat grinding dan quest-quest penting. Konsep lengkapnya sengaja dipangkas dulu untuk menekan biaya awal; yang ada sekarang hanya kartu pembukanya.

Gambar tokoh dibuat badan penuh berdiri di atas latar satu warna polos dan disimpan di `aset-mentah/tokoh/`, lalu latarnya dibuang dengan `bun scripts/hapus-latar.ts aset-mentah/tokoh/<nama>.png` (hasilnya di `public/assets/tokoh/`). Aturan nama berkas ada di `lisensi-aset.md`.

Aset yang dibutuhkan: 1 latar desa, 2 latar hutan (dekat desa dan Hutan Dalam), 1 variasi pencahayaan senja, hero, Nenek, dan 3 monster (Tikus Hutan, Serigala Hutan, Beruang Buas sebagai elite). Boss Penjaga Gerbang tidak dipakai prolog; datanya disimpan untuk bab berikutnya. Naskah `hutan_dalam`, `cincin_terjaga`, dan `pulang` beserta kartu dan akhir ceritanya tidak dipakai lagi; menunggu keputusan pemilik proyek sebelum dihapus.

## Cara menambah cabang cerita

1. Tulis naskah baru di `src/data/story/nama_cerita.ink`. Baris pertama `INCLUDE kosakata.ink`, lalu `# judul: Judul Cerita`. Nama berkas menjadi id cerita.
2. Daftarkan di `src/data/stories.ts` (satu baris impor, satu entri).
3. Beri kartunya di `src/data/cards.ts`: `{ id, name, kind: 'event', storyId }`.
4. Tentukan kapan ia muncul:
   - quest (boleh dilewati, selesai sekali, berurutan): tambah entri di `src/data/quests.ts` dengan wilayah, kartu pembuka, peluang, baris (`when`), dan kalau perlu kartu penutup serta quest sebelumnya (`after`). Kartu quest tidak boleh ikut di dek wilayah; validasi konten menolaknya;
   - cerita utama yang tidak boleh terlewat: tambah satu `beat` di `src/data/regions.ts` dengan syaratnya, misalnya `when: { flags: { nenek_diberi_minum: true }, minLevel: 3 }`;
   - cerita sampingan yang boleh muncul berulang: taruh kartunya di `deck` wilayah seperti kartu lain.

Di dalam naskah:

- **Membaca game**: `stat("akal")`, `level()`, `hp()`, `koin()`, `punya("id_item")`, `kelas("id")`, `latar("id")`, `flag("nama")`, `nama()`.
- **Mengubah game**: `beri_item`, `ambil_item`, `beri_koin`, `ambil_koin`, `pulih`, `luka`, `beri_perisai`, `beri_xp`, `set_flag`, `tambah_flag`, `tamat("id_akhir")`.
- **Tag pada pilihan**:
  - `# syarat: akal>=3` membuat pilihan terkunci (tetap terlihat, dengan alasannya) kalau syarat tidak terpenuhi. Bentuk lain: `level>=5`, `koin>=10`, `item=id`, `muat=id` (masih ada slot untuk item itu), `kelas=id`, `latar=id`, `flag:nama`, `!flag:nama`; beberapa syarat dipisah koma.
  - `# uji: karisma mudah` melempar skill check saat pilihan diambil; naskah membaca hasilnya dengan `lolos()`. Gagal tidak boleh menjadi jalan buntu.
  - `# lawan: id_monster` memulai battle dulu; naskah lanjut kalau hero menang.
- **Tag pada baris**: `# pembicara: Nenek` untuk dialog, `# catatan` untuk keterangan bagi pemain. Pembicara yang punya gambar di `SPEAKER_ART` berdiri di tengah adegan sejak kalimat pertamanya dan tetap di sana selama narasi, sampai pembicara lain mengambil alih. Pembicara tanpa gambar hanya tampil namanya.

Pedoman menulis: orang kedua ("kamu"), kalimat pendek. Tiap baris naskah tampil sebagai satu halaman di kotak dialog, jadi jaga satu baris di bawah sekitar 35 kata (baris yang lebih panjang diperkecil hurufnya). Pilihan tunggal tetap bisa dipakai sebagai jeda sebelum bagian berikutnya. Lihat `nenek_tersesat.ink` sebagai contoh yang memakai syarat item dan skill check.

## Belum diputuskan

- **Kemampuan cincin.** Sengaja belum ditentukan. Calon: deteksi, penyimpanan, penghangat, penarik, identifikasi, efisiensi. Begitu diputuskan, cukup tulis `rules`, `bonuses`, atau `grantsSkills` di item `cincin_nenek`; ia otomatis baru berlaku di level 5.
- **Angka prolog** (panjang wilayah, bobot dek, peluang misi Nenek). Simulasi bot (500 run, hero baru): di Hutan Luar 100% selamat dengan hampir tanpa battle, kartu Nenek muncul di 51% run dan bot sampai ke rumah Nenek di 39% run; di Hutan Dalam 94% selamat dengan 6,5 battle per run, dan 49% run mencapai level 5. Perlu diuji pemain sungguhan.
- **Sesudah prolog.** Belum ada; engine-nya siap, ceritanya menunggu loop level 1 sampai 5 terasa hidup.

Bagian yang berupa terjemahan konsep ke game kartu (bukan dari konsep aslinya) dan boleh diubah lewat data: pilihan bekal di cerita pembuka, pembagian babak dan nomor barisnya, misi Nenek sebagai quest berpeluang di Hutan Luar, serta cincin sebagai jimat yang memakan slot dan boleh dibuang.
