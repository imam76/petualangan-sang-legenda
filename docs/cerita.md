# Petualangan Sang Legenda: cerita

Acuan cerita. Aturan mainnya ada di `gdd.md`. Draf lama yang lebih besar (tiga wilayah, tiga akhir) disimpan di `arsip/cerita-tanah-gelar.md` dan bukan acuan lagi.

## Keputusan

Cerita awal sengaja kecil dan murah: **satu desa, satu hutan, satu nenek, satu cincin**. Lore tidak diperbesar dulu; yang dikunci lebih dulu adalah loop bermain dari level 1 sampai level 5. Cerita tumbuh mengikuti gameplay, bukan sebaliknya.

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
| Benda cerita dan kapan kemampuannya terbangun | `keepsake` dan `activeWhen` di `src/data/items.ts` | tidak ada |
| Akhir cerita | `endings` di `src/data/stories.ts`, dipanggil naskah lewat `tamat(id)` | tidak ada |

Salah ketik tertangkap saat build atau saat game dimuat, bukan di tengah permainan: sintaks naskah, fungsi yang tidak dikenal, tag pilihan, dan id item, monster, kelas, akhir cerita, serta flag yang dibaca tetapi tidak pernah dipasang.

Kode baru hanya perlu kalau cerita butuh **kemampuan baru**, misalnya fungsi naskah baru (daftar `STORY_FUNCTIONS` di `src/core/story.ts`) atau jenis syarat baru (`src/core/condition.ts`).

## Prolog

Semuanya terjadi di satu papan, wilayah **Hutan Awal**, yang dilewati dalam tiga babak. Senja dan hari berikutnya tidak punya papan baru; yang berubah hanya pencahayaan dan isi dek.

| Tahap | Di papan | Naskah |
| --- | --- | --- |
| 1. Mimpi besar | Kartu cerita pembuka, di awal run. Uang saku cukup untuk satu bekal: ramuan, perisai, atau disimpan. | `mimpi_besar` |
| 2. Belajar dari hal kecil | Babak **Siang** (baris 1 sampai 7): tikus dan serigala, ramuan, koin, peti, pedagang. | (kartu biasa) |
| 3. Pertemuan di senja | Babak **Senja** mulai di baris 8. Hero menemukan Nenek yang tersesat; tidak ada yang memberi quest. Jalan pulang (baris 8 sampai 10) sedikit lebih berbahaya: monster yang sama, lebih rapat. | `nenek_tersesat` |
| 4. Kebaikan kecil | Rumah Nenek, ternyata di desa yang sama. Sup, nasihat, dan cincin. | `rumah_nenek` |
| 5. Misteri level 5 | Babak **Hari Berikutnya** (baris 11 sampai 15): cincin masih tertidur, dan targetnya level 5. | `cincin_terjaga`, `pulang` |

Ceritanya lurus. Pilihan hanya mengubah cara (dan untung-rugi kecil), tidak mengubah arah. Prolog punya dua penutup, ditentukan oleh target dari cerita, bukan oleh pilihan dialog:

- **Cincin yang Terjaga**: hero mencapai level 5 dengan cincin di tangan. Cincin "membuka mata"; apa isinya adalah cerita berikutnya.
- **Jalan Masih Panjang**: hutan habis sebelum level 5. Hero tetap pulang selamat, cincin tetap tertidur.

Aset yang dibutuhkan: 1 latar desa, 1 latar hutan, 1 variasi pencahayaan senja, hero, Nenek, dan 3 monster (Tikus Hutan, Serigala Hutan, Beruang Buas sebagai elite). Boss Penjaga Gerbang tidak dipakai prolog; datanya disimpan untuk bab berikutnya.

## Cara menambah cabang cerita

1. Tulis naskah baru di `src/data/story/nama_cerita.ink`. Baris pertama `INCLUDE kosakata.ink`, lalu `# judul: Judul Cerita`. Nama berkas menjadi id cerita.
2. Daftarkan di `src/data/stories.ts` (satu baris impor, satu entri).
3. Beri kartunya di `src/data/cards.ts`: `{ id, name, kind: 'event', storyId }`.
4. Tentukan kapan ia muncul di `src/data/regions.ts`:
   - cerita utama yang tidak boleh terlewat: tambah satu `beat` dengan syaratnya, misalnya `when: { flags: { antar_nenek: true }, minLevel: 3 }`;
   - cerita sampingan yang boleh dilewati: taruh kartunya di `deck` seperti kartu lain.

Di dalam naskah:

- **Membaca game**: `stat("akal")`, `level()`, `hp()`, `koin()`, `punya("id_item")`, `kelas("id")`, `latar("id")`, `flag("nama")`, `nama()`.
- **Mengubah game**: `beri_item`, `ambil_item`, `beri_koin`, `ambil_koin`, `pulih`, `luka`, `beri_perisai`, `beri_xp`, `set_flag`, `tambah_flag`, `tamat("id_akhir")`.
- **Tag pada pilihan**:
  - `# syarat: akal>=3` membuat pilihan terkunci (tetap terlihat, dengan alasannya) kalau syarat tidak terpenuhi. Bentuk lain: `level>=5`, `koin>=10`, `item=id`, `kelas=id`, `latar=id`, `flag:nama`, `!flag:nama`; beberapa syarat dipisah koma.
  - `# uji: karisma mudah` melempar skill check saat pilihan diambil; naskah membaca hasilnya dengan `lolos()`. Gagal tidak boleh menjadi jalan buntu.
  - `# lawan: id_monster` memulai battle dulu; naskah lanjut kalau hero menang.
- **Tag pada baris**: `# pembicara: Nenek` untuk dialog, `# catatan` untuk keterangan bagi pemain.

Pedoman menulis: orang kedua ("kamu"), kalimat pendek, satu layar sekitar 60 kata (pilihan tunggal bisa dipakai sebagai jeda halaman). Lihat `nenek_tersesat.ink` sebagai contoh yang memakai syarat item dan skill check.

## Belum diputuskan

- **Kemampuan cincin.** Sengaja belum ditentukan. Calon: deteksi, penyimpanan, penghangat, penarik, identifikasi, efisiensi. Begitu diputuskan, cukup tulis `rules`, `bonuses`, atau `grantsSkills` di item `cincin_nenek`; ia otomatis baru berlaku di level 5.
- **Angka prolog** (panjang babak, bobot dek, XP dari cerita). Simulasi bot: 97% run selamat, sekitar 70% mencapai level 5. Perlu diuji pemain sungguhan.
- **Sesudah prolog.** Belum ada; engine-nya siap, ceritanya menunggu loop level 1 sampai 5 terasa hidup.

Bagian yang berupa terjemahan konsep ke game kartu (bukan dari konsep aslinya) dan boleh diubah lewat data: pilihan bekal di cerita pembuka, pembagian tiga babak dan nomor barisnya, dua penutup prolog, serta cincin sebagai jimat yang tidak memakan slot dan tidak bisa dibuang.
