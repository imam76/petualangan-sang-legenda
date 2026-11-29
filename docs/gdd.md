# Petualangan Sang Legenda: aturan inti

Dokumen acuan aturan game. Angka bertanda *(awal)* adalah titik berangkat yang disetel lewat playtest (#19); setiap perubahan dicatat di bagian Riwayat.

## Pilar desain

1. **Memilih kartu selalu sebuah keputusan.** Tidak ada langkah yang jawabannya jelas.
2. **Battle pendek dan terbaca.** Pemain tahu apa yang akan dilakukan musuh, lalu memutuskan.
3. **Pilihan cerita punya akibat.** Yang dipilih di kartu event terasa di sisa run.

## Keputusan desain

| Pertanyaan         | Keputusan                                                                                         |
| ------------------ | ------------------------------------------------------------------------------------------------- |
| Saat hero kalah    | Run berakhir. Pemain mulai lagi dari awal run (wilayah 1), tanpa checkpoint.                       |
| Stat hero          | Empat stat: Kekuatan, Kelincahan, Akal, Karisma.                                                  |
| Target durasi      | Satu wilayah sekitar 15 menit; satu run penuh (3 wilayah) 45 sampai 60 menit.                     |
| Aturan kolom       | Hero hanya boleh memilih kartu di kolomnya sendiri atau kolom yang bersebelahan.                  |
| Tempo battle       | Battle biasa selesai dalam 2 sampai 4 giliran dan di bawah 60 detik.                              |

## Struktur run

Satu run terdiri dari 3 wilayah berurutan. Tiap wilayah adalah satu papan kartu dengan panjang tetap yang ditutup boss. Run baru memakai seed acak; seed yang sama menghasilkan run yang sama. Hero memulai run dengan HP penuh, Perisai 0, koin 0, XP 0, dan 1 Ramuan di inventory *(awal)*; sampai kelas ada (#24), hero juga menguasai empat skill contoh.

## Papan

- Papan menampilkan 3 kolom x 3 baris kartu. Hero berdiri di bawah baris terdepan sebagai sebuah kartu (portrait, HP, Perisai) dan menempati satu kolom; run dimulai di kolom tengah.
- Tiap langkah, pemain memilih satu kartu di **baris terdepan**, di kolom hero atau kolom di sebelahnya. Dari kolom tengah ada 3 pilihan, dari kolom tepi ada 2. Pemain harus memilih; tidak ada langkah lewat. Cara memilih: seret kartu hero lalu lepas di kartu tujuan, atau klik atau tap kartu tujuan langsung. Melepas di kartu yang tak terjangkau atau di luar papan tidak mengubah apa pun.
- Setelah kartu diselesaikan: hero pindah ke kolom kartu itu, baris terdepan dibuang seluruhnya, baris lain turun, dan satu baris baru ditarik dari dek wilayah ke baris terjauh.
- Papan selalu berisi 3 baris sampai dek wilayah habis. Baris biasa selalu berisi 3 kartu.
- Panjang wilayah 12 baris *(awal)*. Sesudahnya muncul **baris boss**: satu kartu boss di kolom tengah, yang selalu terjangkau dari kolom mana pun.

### Jenis kartu

| Kartu   | Efek saat dipilih                                                                          |
| ------- | ------------------------------------------------------------------------------------------ |
| Monster | Membuka battle. Monster di kiri dan kanannya menyusul sebagai bala bantuan.                |
| Potion  | Langsung memulihkan HP sebesar nilainya, tidak melebihi HP maksimum.                       |
| Perisai | Menambah Perisai sebesar nilainya.                                                         |
| Koin    | Menambah koin sebesar nilainya.                                                            |

Jenis lain (event, pedagang, harta) masuk di milestone berikutnya. Kartu monster tidak langsung selesai: memilihnya membuka pratinjau, lalu battle (lihat Battle). Papan baru maju, dan baris terdepan baru dibuang, setelah hero menang; kartu lain di baris itu ikut hilang.

### Dek wilayah

- Isi dek ditentukan data wilayah: daftar kartu dan bobot kemunculannya.
- Kesulitan naik seiring kedalaman: kartu yang berat baru masuk ke dek mulai baris tertentu, diatur per kartu di data wilayah. Dua baris pertama tidak memuat elite *(awal)*.
- Tidak ada baris yang berisi tiga elite.
- Kartu potion muncul minimal sekali tiap 4 baris *(awal)*.

## Stat dan dadu

| Stat       | Kegunaan utama                                                         |
| ---------- | ---------------------------------------------------------------------- |
| Kekuatan   | Ditambahkan ke damage Serang. Skill check fisik.                       |
| Kelincahan | Ditambahkan ke Perisai sementara dari Bertahan. Skill check ketangkasan. |
| Akal       | Memperkuat skill. Skill check pengetahuan dan siasat.                  |
| Karisma    | Skill check sosial di kartu event dan tawar-menawar dengan pedagang.   |

- Nilai stat langsung dipakai sebagai modifier. Hero baru punya nilai 0 sampai 3 per stat *(awal)*, ditentukan kelas dan latar belakang. Sebelum kelas ada (#24), semua hero memulai dengan Kekuatan 2, Kelincahan 1, Akal 1, Karisma 1. Stat tidak turun di bawah 0.
- Selain stat, hero punya **HP maksimum** (30 *(awal)*) dan **Perisai**.
- **Perisai** menyerap damage sebelum HP, tidak punya batas atas, dan bertahan sampai habis terserap, termasuk dari satu battle ke battle berikutnya.
- **Notasi dadu:** `NdS+M` berarti lempar N dadu bersisi S, jumlahkan, lalu tambah M. Contoh: `1d6+2`. N boleh dihilangkan (`d20`), M boleh negatif atau dihilangkan. Batasnya N 1 sampai 10, S 2 sampai 100, M -99 sampai 99. Semua lemparan memakai RNG ber-seed dan dicatat sebagai event supaya bisa dianimasikan; dalam data, kata `weapon` berarti dadu senjata hero.
- **Skill check:** `1d20 + stat` melawan angka kesulitan (DC); berhasil kalau hasilnya sama dengan atau lebih dari DC. DC mudah 8, sedang 12, sulit 16 *(awal)*. Angka 1 dan 20 tidak punya aturan khusus.

## Battle

Memilih kartu monster menampilkan pratinjau (musuh utama dan siapa yang akan menyusul), lalu battle dimulai setelah pemain mengonfirmasi. Pratinjau dan battle dibaca dari aturan yang sama, jadi isinya selalu cocok. Selama battle papan berhenti; hanya aksi battle yang sah.

**Urutan satu ronde:** giliran hero, lalu giliran semua musuh menurut kolomnya (kiri ke kanan), lalu cek menang atau kalah. Hero selalu bergerak lebih dulu. Semua giliran musuh berjalan seketika begitu giliran hero berakhir.

**Giliran hero: 2 aksi.** Aksi yang sama boleh dipakai dua kali. Giliran berakhir sendiri begitu aksi habis, atau lewat **Akhiri giliran** (sisa aksi hangus).

| Aksi     | Efek                                                                                                   |
| -------- | ------------------------------------------------------------------------------------------------------ |
| Serang   | Damage ke satu musuh sebesar dadu senjata + Kekuatan. Senjata awal `1d6` *(awal)*.                      |
| Bertahan | Mendapat Perisai sementara sebesar 2 + Kelincahan *(awal)*, yang hilang di awal giliran hero berikutnya. Bertahan dua kali menumpuk. |
| Item     | Memakai satu item habis pakai dari inventory. Ramuan memulihkan 8 HP *(awal)*. Efeknya ditulis di data item. |
| Skill    | Memakai skill kelas. Tiap skill punya biaya aksi (0 sampai 2), cooldown, dan target sendiri.            |

- **Tidak ada serangan yang meleset.** Dadu menentukan besar damage; damage serangan minimal 1, juga setelah Lemah.
- **Urutan penyerapan damage:** Perisai sementara, lalu Perisai, lalu HP. Racun dan damage lain yang bukan serangan menembus Perisai kalau datanya menyebut begitu.
- **Niat musuh.** Aksi tiap musuh untuk giliran berikutnya selalu terlihat, lengkap dengan jenis dan angkanya. Angka aksi musuh tetap, tidak dilempar. Angka yang tampil sudah memperhitungkan Lemah milik musuh dan Rentan milik hero, jadi sama dengan yang akan terjadi (sebelum diserap Perisai). Niat ditetapkan di akhir giliran musuh itu (dan saat ia masuk battle), lalu dijalankan persis seperti tertulis. Musuh yang Pingsan membatalkan niatnya: ia melewatkan giliran dan memilih niat baru di akhirnya.
- **Jenis niat:**
  - *Serang*: damage ke hero.
  - *Serang berat*: didahului satu giliran *ancang-ancang* yang terlihat (tidak berbuat apa-apa, tetapi angka serangan beratnya sudah tampil); giliran berikutnya pasti serang berat dengan angka itu. Pola tidak maju selama ancang-ancang.
  - *Bertahan*: musuh mendapat Perisai yang hilang di awal giliran musuh itu berikutnya.
  - *Pasang status*: status ke hero dengan potensi dan durasi yang tertulis.
  - *Panggil bantuan*: monster yang disebut masuk ke kolom yang kosong (bukan kolom yang dipesan bala bantuan) dan baru bergerak di ronde berikutnya. Tanpa kolom kosong, aksi ini dilewati dan musuh memilih aksi lain.
- **Pola perilaku** ditulis di data monster sebagai daftar pola. Mesin memakai pola pertama yang syaratnya terpenuhi, jadi pola khusus ditulis lebih dulu dan pola terakhir tanpa syarat. Syarat: HP di bawah sekian persen, dan/atau mulai ronde tertentu (dihitung terhadap ronde tempat niat itu *dijalankan*). Satu pola berupa *urutan tetap* (berulang dari awal setelah habis) atau *pilihan berbobot* (undian dengan RNG ber-seed). Berganti pola memulai urutan dari langkah pertama.
- **Bala bantuan.** Monster yang bersebelahan langsung dengan kartu terpilih, di baris yang sama, masuk battle di awal ronde ke-2 dengan niatnya langsung terlihat dan bergerak di ronde itu juga. Tiap musuh menempati kolom papan kartunya, yang sekaligus menjadi sasaran serangan. Satu battle memuat paling banyak 3 musuh. Battle belum selesai selama masih ada bala bantuan yang menunggu, walau musuh utama sudah kalah. Bala bantuan yang dikalahkan ikut memberi hadiah.
- **Hadiah.** Tiap musuh yang kalah memberi koin, XP, dan kemungkinan drop (peluang dalam persen, tiap drop diundi sendiri). Item habis pakai yang jatuh masuk inventory; kalau inventory penuh, item itu terbuang. XP baru dihitung sekarang; naik level masuk di #20.
- **Menang:** semua musuh kalah dan tidak ada bala bantuan yang menunggu. Hero lalu kembali ke papan: pindah ke kolom kartu yang dipilih, dan baris terdepan dibuang. Mengalahkan boss memenangkan run.
- **Kalah:** HP hero 0. Run berakhir.
- HP dan Perisai terbawa masuk dan keluar battle. Perisai sementara dan status hilang saat battle selesai.

### Skill

- Biaya aksi 0 sampai 2; skill berbiaya 2 butuh dua aksi tersisa dan menghabiskan giliran.
- **Cooldown N:** setelah dipakai, skill bisa dipakai lagi N giliran hero sesudahnya (cooldown 2: dipakai di giliran 1, siap lagi di giliran 3). Cooldown 0 berarti tanpa jeda. Cooldown berjalan terus saat giliran hero terlewat, dan dihitung per battle (battle baru mulai tanpa cooldown).
- Target: `enemy` (pemain memilih satu musuh; satu-satunya musuh langsung dipilih), `all_enemies`, atau `self`.
- Empat skill contoh: Tebasan Kuat (damage besar), Hantaman Perisai (damage kecil dan Pingsan), Raungan Perang (semua musuh Lemah), Tusukan Berbisa (damage kecil dan Racun, diperkuat Akal).

### Status

| Status  | Efek                                                         | Penumpukan *(awal)*                                  | Durasi bawaan |
| ------- | ------------------------------------------------------------ | ---------------------------------------------------- | ------------- |
| Racun   | Kena N damage tiap akhir giliran sendiri, menembus Perisai.  | N dijumlahkan; durasi memakai yang terpanjang.       | 3             |
| Pingsan | Melewatkan giliran berikutnya.                               | Tidak menumpuk; tidak bisa dipasang dua giliran berturut-turut. | 1  |
| Lemah   | Damage serangan keluar berkurang setengah (perubahan dibulatkan ke atas, minimal 1). | Durasi dijumlahkan.                  | 2             |
| Rentan  | Damage serangan masuk bertambah setengah (perubahan dibulatkan ke atas). | Durasi dijumlahkan.                        | 2             |
| Tegar   | Kebal Pingsan. Muncul sendiri setelah Pingsan berakhir.      | Tidak menumpuk.                                      | 1             |

- Status bisa menempel pada hero maupun musuh.
- **Durasi** dihitung dalam giliran pemiliknya dan berkurang 1 di akhir giliran itu; status lepas saat durasinya habis. Pemasang boleh menulis durasi sendiri.
- **Lemah dan Rentan hanya memengaruhi serangan** (Serang, skill, dan aksi serang musuh), bukan racun atau damage lain. Perhitungannya berurutan: Lemah milik penyerang dulu, lalu Rentan milik sasaran. Contoh: serangan 6, penyerang Lemah (6 menjadi 3), sasaran Rentan (3 menjadi 5). Perubahan dibulatkan ke atas, jadi Lemah pada serangan 5 menjadi 2, dan Rentan menjadi 8.
- **Pingsan tidak bisa dikunci terus.** Saat Pingsan berakhir, pemiliknya mendapat Tegar selama satu giliran, sehingga di antara dua giliran terlewat selalu ada satu giliran bergerak.
- **Urutan giliran memengaruhi durasi efektif.** Hero bergerak lebih dulu dan durasinya berkurang di akhir gilirannya sendiri. Akibatnya status berdurasi N yang dipasang musuh pada hero hanya memengaruhi N-1 serangan musuh berikutnya (ditambah serangan musuh lain yang kebagian giliran sesudahnya di ronde pemasangan), sedangkan status berdurasi N yang dipasang hero pada musuh memengaruhi N serangan musuh. Data musuh menuliskan durasinya dengan mempertimbangkan ini.

## Efek dan trigger

Semua aturan berbentuk "saat X terjadi, lakukan Y" (status, item pasif, perk, skill) memakai satu mesin dan ditulis sebagai data, bukan kode per item. Sebuah aturan terdiri dari satu trigger dan daftar efek.

- **Trigger:** awal giliran, akhir giliran, saat menyerang, saat kena damage, saat mengambil kartu (boleh dibatasi ke satu jenis kartu), saat masuk wilayah, saat battle mulai, saat battle selesai.
- **Efek:** damage (boleh menembus Perisai, dan boleh bersifat serangan), pulihkan HP, tambah Perisai, tambah Perisai sementara, tambah koin, ubah stat, pasang atau cabut status, beri item. Stat yang bisa diubah: HP maksimum dan keempat stat hero. HP maksimum yang ditambah ikut menambah HP, yang dikurangi memotong HP, dan tidak pernah di bawah 1; stat hero tidak turun di bawah 0.
- **Sasaran efek:** pemilik sendiri (bawaan), lawan yang dipilih, atau semua lawan. Bagi pemilik hero, lawan adalah musuh (yang sedang diserang untuk trigger "saat menyerang", yang dipilih untuk skill); bagi pemilik musuh, lawannya hero. Efek koin, stat, dan item selalu mengenai hero.
- **Jumlah efek:** angka tetap; kelipatan **potensi** status pemiliknya (racun berpotensi 3 memberi 3 damage per akhir giliran); lemparan dadu ditambah stat hero (misalnya `1d6` + Kekuatan); atau angka tetap ditambah stat (Bertahan: 2 + Kelincahan). Stat hanya dihitung untuk hero.
- **Memasang status yang sudah ada** menumpuk sesuai aturan status itu (lihat Status); potensi paling tinggi 99 dan durasi paling tinggi 99 *(awal)*.
- **Pemilik aturan** adalah item yang dimiliki hero dan status yang menempel pada hero atau musuh. Aturan item menyala untuk kejadian hero; aturan status musuh hanya menyala pada giliran musuh itu.

**Urutan eksekusi** selalu sama untuk state yang sama:

1. Kejadian diproses antre. Efek yang memicu kejadian baru (misalnya damage memicu "saat kena damage") tidak langsung menjalankannya; kejadian itu antre di belakang yang sudah menunggu.
2. Untuk satu kejadian: item lebih dulu menurut urutan didapat, lalu status menurut urutan terpasang. Di tiap pemilik, aturan berjalan menurut urutan di data, dan di tiap aturan, efek berjalan berurutan.
3. Daftar aturan yang menyala ditetapkan saat kejadiannya diproses. Pemilik yang sudah lepas sebelum gilirannya (misalnya status dicabut efek di depannya) tidak menyala. Status yang baru terpasang baru ikut kejadian berikutnya.
4. **Batas rantai:** 8 lapis *(awal)*. Efek yang memicu efek yang memicu efek seterusnya dihentikan setelah lapis ke-8, supaya aturan yang saling memicu tidak berputar tanpa henti.
5. **Hero tumbang menghentikan semuanya.** Begitu HP hero 0, tidak ada aturan atau efek lagi yang berjalan.

Semua trigger sudah dipicu kecuali "saat masuk wilayah", yang menunggu peta (#45): "saat mengambil kartu" oleh papan; giliran (hero dan tiap musuh), serangan, kena damage, dan battle mulai atau selesai oleh battle. "Saat battle selesai" menyala hanya kalau hero menang, sesudah semua hadiah dan sebelum papan maju.

## Progresi

- **XP dan level.** XP didapat dari battle dan event. Naik level menambah HP maksimum, lalu pemain memilih 1 dari 3 perk acak.
- **Item.** Inventory memuat paling banyak 3 item habis pakai *(awal)*. Equipment terdiri dari senjata (menentukan dadu Serang), zirah, dan aksesori. Item didapat dari papan, drop battle, event, dan pedagang.
- **Kelas dan latar belakang.** Kelas menentukan stat awal, HP awal, equipment awal, dan 4 skill. Latar belakang memberi bonus stat kecil dan membuka pilihan khusus di kartu event.
- **Lewati cepat.** Monster biasa yang levelnya 3 atau lebih di bawah hero *(awal)*, dan tidak membawa bala bantuan, dikalahkan seketika dengan XP yang dikurangi. Elite dan boss tidak pernah dilewati.
- **Antar-run.** Kalah mengakhiri run, tetapi unlock dan koleksi tetap tersimpan (#49).

Rincian angka tiap sistem di atas ditetapkan saat issue-nya dikerjakan (#20 sampai #25).

## Co-op

Aturan dua pemain ditulis di sini saat #39 dikerjakan.

## Daftar istilah

| Istilah           | Arti                                                                              |
| ----------------- | --------------------------------------------------------------------------------- |
| Run               | Satu kali main dari awal sampai menang atau kalah.                                |
| Wilayah           | Satu papan kartu dengan panjang tetap, ditutup boss.                              |
| Baris terdepan    | Baris kartu tepat di depan hero; hanya baris ini yang bisa dipilih.               |
| Dek wilayah       | Susunan baris kartu sebuah wilayah, dibentuk dari data dan seed.                  |
| Perisai           | Poin yang menyerap damage sebelum HP dan bertahan sampai habis.                   |
| Perisai sementara | Perisai dari aksi Bertahan; hilang di awal giliran hero berikutnya.               |
| Aksi              | Satu tindakan hero di battle; hero punya 2 aksi per giliran.                      |
| Ronde             | Giliran hero diikuti giliran semua musuh.                                         |
| Niat              | Aksi musuh untuk giliran berikutnya, yang terlihat oleh pemain.                   |
| Bala bantuan      | Monster tetangga yang menyusul masuk battle di ronde ke-2.                        |
| Elite, boss       | Monster kuat; boss menutup wilayah. Keduanya tidak bisa dilewati cepat.           |
| Skill check       | Lemparan `1d20 + stat` melawan DC untuk menentukan hasil sebuah pilihan.          |
| DC                | Angka kesulitan yang harus disamai atau dilampaui skill check.                    |
| Status            | Efek sementara pada hero atau musuh: Racun, Pingsan, Lemah, Rentan.               |
| Perk              | Kemampuan pasif yang dipilih saat naik level.                                     |
| Trigger           | Kejadian yang menyalakan sebuah aturan, misalnya akhir giliran atau mengambil kartu. |
| Potensi           | Kekuatan sebuah status; menumpuk kalau status yang sama dipasang lagi.            |
| Seed              | Kode yang menentukan seluruh keacakan sebuah run.                                 |
| Pratinjau         | Layar sebelum battle: musuh utama dan siapa yang akan menyusul; pemain mengonfirmasi atau membatalkan. |
| Ancang-ancang     | Giliran musuh yang tidak berbuat apa-apa sebelum serang berat; angka serangannya sudah terlihat. |
| Cooldown          | Jumlah giliran hero sebelum sebuah skill bisa dipakai lagi.                       |
| Tegar             | Status kebal Pingsan sesaat, supaya hero atau musuh tidak bisa dikunci terus.     |

## Riwayat

- 29 November 2026: versi pertama. Empat keputusan desain di #3 ditetapkan.
- 29 November 2026: M1. Diperjelas cara kesulitan naik: tiap kartu di dek wilayah bisa punya baris pertama kemunculan.
- 29 November 2026: M2 (#12). Ditetapkan urutan eksekusi efek (antre, item sebelum status), batas rantai 8 lapis, dan hero tumbang menghentikan mesin.
- 29 November 2026: M2 (#13 sampai #18). Ditetapkan: notasi dadu dan skill check; stat awal hero (Kekuatan 2, Kelincahan 1, Akal 1, Karisma 1); battle lengkap (pratinjau, 2 aksi, Perisai sementara, niat dan pola musuh, bala bantuan, hadiah); status berdurasi dengan cara menumpuk per status; skill dengan cooldown. Diperjelas: perubahan Lemah dan Rentan dibulatkan ke atas (bukan hasil akhirnya), Lemah dihitung sebelum Rentan, keduanya hanya memengaruhi serangan; Pingsan diikuti Tegar supaya tidak bisa dikunci terus; syarat ronde pada pola dihitung terhadap ronde niat dijalankan; durasi status yang dipasang musuh pada hero efektif satu serangan lebih pendek karena hero bergerak lebih dulu.
- 29 November 2026: M2 (#19, simulasi bot). 500 run bot (`bun run sim`) pada Hutan Awal. Sebelum disetel, battle biasa hanya 2,0 giliran dan bot menang 100%, jadi konten contoh terlalu mudah. Sesudah disetel: battle biasa 2,8 giliran (9 dari 10 selesai dalam 4) dan sekitar 26 detik (95 persen di bawah 40 detik); elite 5,0 giliran; boss 6,8 giliran dan sekitar 63 detik; bot menang 75% dengan 6,7 battle per run. Yang diubah (konten, bukan aturan): HP tikus 8 ke 10 dan serangan 2 ke 3; HP serigala 13 ke 17, serangan 3 ke 4, amukan 4 ke 5, terkam 8 ke 10; HP beruang 26 ke 28, serangan 5 ke 6, Rentan 2 ke 3 giliran, serang berat 11 ke 14; HP boss 45 ke 44, serangan 6 ke 8, serangan fase dua 8 ke 10, serang berat fase dua 14 ke 18, Lemah 2 ke 3 giliran, serang berat fase satu 12 ke 16; bobot dek tikus 5 ke 7, serigala 5 ke 7, Perisai 2 ke 1, koin 4 ke 2. `tests/tempo.test.ts` menjaga angka-angka ini.
- Yang belum dikerjakan di #19, karena butuh manusia: 20 run sendiri, 2 atau 3 pengamat tanpa bantuan, dan catatan momen membosankan atau tidak adil. Lama satu wilayah sekitar 15 menit juga belum bisa dinilai: simulasi memperkirakan sekitar 6 menit dengan waktu berpikir 2,5 detik per aksi. Pemain nyata lebih lambat, tetapi selisihnya cukup besar sehingga panjang wilayah atau jumlah battle kemungkinan perlu ditambah; putuskan setelah ada data pemain.
- Rekomendasi sementara untuk #19 (belum keputusan): lanjut ke M3, karena XP dan koin baru berguna setelah progresi ada (sekarang bot pun lebih baik menghindari monster kalau tidak perlu), dengan syarat playtest manusia lebih dulu menguji tempo dan keterbacaan niat musuh. Kalau dua dari tiga pengamat tidak bisa menjelaskan niat musuh tanpa dibantu, perbaiki tampilan niat sebelum M3.
