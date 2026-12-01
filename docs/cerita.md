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
| Kapan sebuah cerita muncul (level, flag, babak, item) | `beats` di `src/data/regions.ts` | tidak ada |
| Suasana dan isi dek per babak (siang, senja) | `acts` dan `deck` di `regions.ts` | tidak ada |
| Wilayah yang terbuka sesudah akhir cerita tertentu | `afterEnding` di `regions.ts` | tidak ada |
| Benda cerita dan kapan kemampuannya terbangun | `keepsake` dan `activeWhen` di `src/data/items.ts` | tidak ada |
| Akhir cerita | `endings` di `src/data/stories.ts`, dipanggil naskah lewat `tamat(id)` | tidak ada |

Salah ketik tertangkap saat build atau saat game dimuat, bukan di tengah permainan: sintaks naskah, fungsi yang tidak dikenal, tag pilihan, dan id item, monster, kelas, akhir cerita, serta flag yang dibaca tetapi tidak pernah dipasang.

Kode baru hanya perlu kalau cerita butuh **kemampuan baru**, misalnya fungsi naskah baru (daftar `STORY_FUNCTIONS` di `src/core/story.ts`) atau jenis syarat baru (`src/core/condition.ts`).

## Prolog

Prolog dimainkan dalam beberapa run, di dua wilayah. Level selalu kembali ke 1 tiap run; yang terbawa antar-run hanya kemajuan cerita, yaitu akhir cerita yang pernah dicapai (`afterEnding` di `regions.ts`). Run baru dimulai di wilayah terbuka yang paling akhir.

> Catatan 1 Desember 2026: rancangan desa di `gdd.md` (bagian Desa dan ekspedisi) akan mengubah ini. Level dibawa terus, Hutan Awal menjadi Hutan Luar, dan run dimulai dari desa. Prolog belum disesuaikan; tempatnya di alur desa masih belum diputuskan.

**Run 1, misi Nenek: Hutan Awal** (10 baris, dua babak). Hutan dekat desa: sepi, kebanyakan koin, ramuan, dan peti, sesekali tikus. Tujuannya mengantar Nenek, bukan naik level.

| Tahap | Di papan | Naskah |
| --- | --- | --- |
| 1. Mimpi besar | Kartu cerita pembuka. Uang saku cukup untuk satu bekal: ramuan, perisai, atau disimpan. | `mimpi_besar` |
| 2. Belajar dari hal kecil | Babak **Siang** (baris 1 sampai 7): jalan tenang, sesekali tikus, serigala jarang. | (kartu biasa) |
| 3. Pertemuan di senja | Babak **Senja** mulai di baris 8. Hero menemukan Nenek yang tersesat; tidak ada yang memberi quest. Jalan pulang (baris 8 sampai 10) sedikit lebih berbahaya: serigala lebih sering. | `nenek_tersesat` |
| 4. Kebaikan kecil | Kartu penutup: rumah Nenek, ternyata di desa yang sama. Sup, nasihat, dan tawaran cincin. | `rumah_nenek` |

Cincin memakan satu slot jimat. Kalau slot jimat penuh, pilihan "Terima" terkunci; pemain membuang satu jimat lewat Tas (tas boleh dibuka selama kartu cerita terbuka), atau menolak. Dua penutup:

- **Cincin dari Nenek**: cincin diterima. Hutan Dalam terbuka.
- **Cincin Masih di Jari Nenek**: cincin ditolak. Hutan Dalam belum terbuka; run berikutnya mengantar Nenek lagi.

**Run berikutnya: Hutan Dalam** (15 baris). Jauh dari desa, jadi monster memang rapat; di sinilah hero naik level. Run dimulai dari level 1 lagi.

| Tahap | Di papan | Naskah |
| --- | --- | --- |
| 5. Membawa hadiah | Kartu cerita pembuka: cincin Nenek dibawa (satu slot jimat terpakai) atau ditinggal di rumah. | `hutan_dalam` |
| 6. Misteri level 5 | Tikus dan serigala, Beruang Buas mulai baris 8, peti besi dan peti gelap mulai baris 9. Target: level 5 dengan cincin di tangan. | `cincin_terjaga`, `pulang` |

Cincin juga boleh dibuang di tengah jalan untuk memberi tempat jimat lain; harganya, cincin tidak bisa terjaga di run itu. Dua penutup:

- **Cincin yang Terjaga**: hero mencapai level 5 dengan cincin di tangan. Cincin "membuka mata"; apa isinya adalah cerita berikutnya.
- **Jalan Masih Panjang**: hutan habis sebelum level 5, atau cincin tidak dibawa. Hero tetap pulang selamat.

Ceritanya lurus. Pilihan dialog hanya mengubah cara (dan untung-rugi kecil); yang mengubah arah hanya menerima atau menolak cincin, dan membawanya atau tidak.

Aset yang dibutuhkan: 1 latar desa, 2 latar hutan (dekat desa dan Hutan Dalam), 1 variasi pencahayaan senja, hero, Nenek, dan 3 monster (Tikus Hutan, Serigala Hutan, Beruang Buas sebagai elite). Boss Penjaga Gerbang tidak dipakai prolog; datanya disimpan untuk bab berikutnya.

## Cara menambah cabang cerita

1. Tulis naskah baru di `src/data/story/nama_cerita.ink`. Baris pertama `INCLUDE kosakata.ink`, lalu `# judul: Judul Cerita`. Nama berkas menjadi id cerita.
2. Daftarkan di `src/data/stories.ts` (satu baris impor, satu entri).
3. Beri kartunya di `src/data/cards.ts`: `{ id, name, kind: 'event', storyId }`.
4. Tentukan kapan ia muncul di `src/data/regions.ts`:
   - cerita utama yang tidak boleh terlewat: tambah satu `beat` dengan syaratnya, misalnya `when: { flags: { nenek_diberi_minum: true }, minLevel: 3 }`;
   - cerita sampingan yang boleh dilewati: taruh kartunya di `deck` seperti kartu lain.

Di dalam naskah:

- **Membaca game**: `stat("akal")`, `level()`, `hp()`, `koin()`, `punya("id_item")`, `kelas("id")`, `latar("id")`, `flag("nama")`, `nama()`.
- **Mengubah game**: `beri_item`, `ambil_item`, `beri_koin`, `ambil_koin`, `pulih`, `luka`, `beri_perisai`, `beri_xp`, `set_flag`, `tambah_flag`, `tamat("id_akhir")`.
- **Tag pada pilihan**:
  - `# syarat: akal>=3` membuat pilihan terkunci (tetap terlihat, dengan alasannya) kalau syarat tidak terpenuhi. Bentuk lain: `level>=5`, `koin>=10`, `item=id`, `muat=id` (masih ada slot untuk item itu), `kelas=id`, `latar=id`, `flag:nama`, `!flag:nama`; beberapa syarat dipisah koma.
  - `# uji: karisma mudah` melempar skill check saat pilihan diambil; naskah membaca hasilnya dengan `lolos()`. Gagal tidak boleh menjadi jalan buntu.
  - `# lawan: id_monster` memulai battle dulu; naskah lanjut kalau hero menang.
- **Tag pada baris**: `# pembicara: Nenek` untuk dialog, `# catatan` untuk keterangan bagi pemain.

Pedoman menulis: orang kedua ("kamu"), kalimat pendek, satu layar sekitar 60 kata (pilihan tunggal bisa dipakai sebagai jeda halaman). Lihat `nenek_tersesat.ink` sebagai contoh yang memakai syarat item dan skill check.

## Belum diputuskan

- **Kemampuan cincin.** Sengaja belum ditentukan. Calon: deteksi, penyimpanan, penghangat, penarik, identifikasi, efisiensi. Begitu diputuskan, cukup tulis `rules`, `bonuses`, atau `grantsSkills` di item `cincin_nenek`; ia otomatis baru berlaku di level 5.
- **Angka prolog** (panjang wilayah, bobot dek). Simulasi bot: misi Nenek hampir selalu selamat dengan sekitar 1 battle per run; di Hutan Dalam sekitar 95% selamat dan hampir separuh run mencapai level 5 dengan cincin. Perlu diuji pemain sungguhan.
- **Sesudah prolog.** Belum ada; engine-nya siap, ceritanya menunggu loop level 1 sampai 5 terasa hidup.

Bagian yang berupa terjemahan konsep ke game kartu (bukan dari konsep aslinya) dan boleh diubah lewat data: pilihan bekal di cerita pembuka, pembagian tiga babak dan nomor barisnya, pembagian prolog menjadi run misi Nenek dan run Hutan Dalam, serta cincin sebagai jimat yang memakan slot dan boleh dibuang.
