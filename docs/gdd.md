# Petualangan Sang Legenda: aturan inti

Dokumen acuan aturan game. Angka bertanda *(awal)* adalah titik berangkat yang disetel lewat playtest (#19); setiap perubahan dicatat di bagian Riwayat.

## Pilar desain

1. **Memilih kartu selalu sebuah keputusan.** Tidak ada langkah yang jawabannya jelas.
2. **Battle pendek dan terbaca.** Pemain tahu apa yang akan dilakukan musuh, lalu memutuskan.
3. **Pilihan cerita punya akibat.** Yang dipilih di kartu event terasa di sisa run.

## Keputusan desain

| Pertanyaan         | Keputusan                                                                                         |
| ------------------ | ------------------------------------------------------------------------------------------------- |
| Saat hero kalah    | Run berakhir dan semua yang didapat di run itu hilang; hero kembali ke desa seperti saat berangkat (lihat Desa dan ekspedisi: Kalah). |
| Stat hero          | Empat stat: Kekuatan, Kelincahan, Akal, Karisma.                                                  |
| Target durasi      | Satu wilayah sekitar 15 menit; satu run penuh (3 wilayah) 45 sampai 60 menit.                     |
| Aturan kolom       | Hero hanya boleh memilih kartu di kolomnya sendiri atau kolom yang bersebelahan.                  |
| Tempo battle       | Battle biasa selesai dalam 2 sampai 4 giliran dan di bawah 60 detik.                              |

## Struktur run

Rancangan penuhnya 3 wilayah berurutan, tiap wilayah satu papan kartu dengan panjang tetap yang ditutup boss. **Yang dimainkan sekarang adalah prolog** (`cerita.md`): dua wilayah, masing-masing satu run, tanpa boss dan tanpa kartu penutup, keduanya dipilih dari desa. Hutan Luar (10 baris, tempat mencari bahan) tempat misi Nenek bisa muncul sebagai quest; Hutan Dalam (15 baris, monster rapat) tempat hero naik level. Run baru memakai seed acak; seed yang sama dengan hero yang sama menghasilkan run yang sama. Hero baru dibuat di layar buat hero dari kelas, latar belakang, nama, dan tampilan pilihan pemain: level 1, XP 0, koin 0, serta equipment, skill, dan item habis pakai milik kelasnya (Petarung: Pedang Latih, empat skill, 1 Ramuan). Sesudah itu hero dibawa terus dari run ke run (lihat Desa dan ekspedisi): tiap run berangkat dengan HP penuh dan Perisai 0, sisanya seperti di profil.

Struktur ini sedang diganti oleh desa dan ekspedisi (bagian berikut), bertahap; bagian yang sudah berlaku ditandai di sana.

## Desa dan ekspedisi

*Ditetapkan 1 Desember 2026 bersama pemilik proyek, dibuat bertahap (#67 sampai #78).* **Sudah berlaku:** Yang dibawa terus dan Kalah (#67); desa sebagai tempat berangkat dan pulang (#68); Hutan Luar (kecuali buruan), bahan, dan gudang bahan (#69). Bagian lain masih rancangan; sampai dibuat, yang berjalan adalah aturan lama.

### Alur

- **Desa** adalah markas di antara run. Di desa pemain memilih: **Berpetualang** (pilih wilayah lalu berangkat), **Gudang**, **Toko** (jual beli), atau **Pengrajin** (membuat item dari bahan). *Berlaku sejak #68:* desa menampilkan hero (potret, level, XP, perk, koin); Berpetualang membuka daftar wilayah dengan keterangannya. *Berlaku sejak #69:* Gudang menampilkan bahan yang tersimpan (hanya dilihat). Toko dan Pengrajin tampil terkunci sampai isinya diputuskan (#76, #77).
- Satu run adalah satu kali berangkat dari desa sampai pulang atau kalah. *Berlaku sejak #68:* hero baru langsung masuk desa, dan run yang berakhir (pulang atau kalah) menampilkan layar hasil lalu kembali ke desa.
- Wilayah yang bisa dipilih dari desa: **Hutan Luar**, dan nanti **Gua**. *Berlaku sejak #69:* Hutan Awal sudah menjadi Hutan Luar (`hutan_luar`); run yang tersimpan di Hutan Awal berlanjut di Hutan Luar. *Sementara:* yang bisa dipilih sekarang Hutan Luar dan Hutan Dalam; Hutan Dalam dicabut dari pilihan desa begitu bisa dicapai lewat "lanjut" (#70).
- Selesai Hutan Luar atau Gua, pemain memilih: **lanjut** ke Hutan Dalam, atau **pulang**. Selesai Hutan Dalam, hero pulang.
- Pulang hanya bisa di akhir wilayah. Pulang membawa semua hasil run ke desa. Pilihan lanjut atau pulang adalah inti tegangnya: lanjut berarti hasil lebih bagus, tetapi semua yang sudah dikumpulkan ikut dipertaruhkan.

### Yang dibawa terus

*Berlaku sejak #67; gudang bahan sejak #69.*

- Hero disimpan sebagai **profil**: nama, kelas, latar belakang, tampilan, stat dasar, HP maksimum, level, XP, poin perk yang belum dipilih, perk, koin, dan barang. Gudang desa ikut di profil. Profil hanya berubah saat hero baru dibuat dan saat run berakhir; selama run berjalan, profil tetap keadaan saat berangkat.
- **Level, XP, dan perk** dibawa dari run ke run; hero tumbuh terus. Level maksimum belum ditetapkan; kurva XP (`xpToLevel`) diperpanjang sesuai kebutuhan. Poin perk yang belum dipilih ikut dibawa, dan tawarannya muncul begitu run berikutnya dimulai.
- **Barang** yang dibawa pulang tetap di tempatnya pada hero: terpasang, jimat, tas, dan habis pakai.
- **Bahan** dibawa hero selama run sebagai jumlah per bahan, tanpa batas slot, dan terlihat di HUD papan. Pulang memindahkan semua bahan run ke **gudang** desa, menumpuk dengan isinya; hero berangkat lagi tanpa bahan. Kalah membuang bahan run itu, dan gudang tidak berubah. Kapasitas gudang belum ditetapkan, jadi sementara tanpa batas. Menyimpan dan mengambil barang di gudang menyusul (#75).
- **Koin** satu mata uang: koin di run dan di desa sama.

### Kalah

*Berlaku sejak #67.*

Semua yang **didapat** selama run itu hilang: barang, bahan, koin, XP, serta level dan perk yang naik di run itu. Hero kembali seperti saat berangkat. Barang yang dibawa saat berangkat tetap ada, kecuali yang sudah terpakai (dipakai, dibuang, diambil cerita, atau lenyap karena kutukannya dihapus); kalau hero juga membawa salinan yang sama yang didapat di run itu, salinan itulah yang dianggap terpakai lebih dulu. Koin yang sudah dibelanjakan (misalnya di pedagang keliling) tetap habis, jadi koin menjadi koin saat berangkat dikurangi koin yang dibelanjakan, paling sedikit 0; barang yang dibeli ikut hilang.

Contoh: hero berangkat dengan level 3, 50 koin, dan 2 Ramuan; di jalan naik ke level 4, mendapat 30 koin, membelanjakan 40, memakai 1 Ramuan, lalu kalah. Hero kembali ke level 3 dengan perk saat berangkat, 10 koin, dan 1 Ramuan.

### Level wajar dan batas XP

Tiap wilayah punya **level wajar** yang tampil saat memilih wilayah: Hutan Luar level 1 sampai 5, Hutan Dalam level 5 sampai 10 *(awal)*. Kalau level hero di atas batas atas wilayah yang sedang dimainkan, semua XP dari wilayah itu berkurang:

| Level hero di atas batas | XP yang didapat |
| ------------------------ | --------------- |
| 0 (sampai batas)         | 100%            |
| 1                        | 50% *(awal)*    |
| 2                        | 25% *(awal)*    |
| 3 atau lebih             | 10% *(awal)*    |

- Berlaku untuk semua sumber XP di wilayah itu (battle, buruan, event), dan dikalikan dengan potongan lewati cepat.
- Hasilnya dibulatkan ke bawah, minimal 1, supaya kembali ke wilayah awal untuk mencari bahan tetap terasa ada hasilnya.

### Syarat level item

- Equipment dan jimat boleh punya **level minimum pemakai**. Sebelum level itu, item tidak bisa dipasang dan tampil "Butuh Lv N", sama seperti pilihan cerita yang terkunci.
- Syarat dicek saat memasang, bukan saat membuat atau mendapatkan item. Item boleh dibuat atau disimpan lebih dulu, lalu dipakai begitu levelnya tercapai.
- Level menentukan besar angka; kelangkaan menentukan keunikan efek. Item Legendaris boleh bersyarat level rendah asal angkanya sesuai levelnya.
- Item habis pakai tidak bersyarat level; jumlahnya sudah dibatasi slot.
- Benda cerita boleh memakai bentuk "tertidur" yang sudah ada (`activeWhen`): bisa dibawa, kemampuannya baru bangun di level tertentu.
- Isi peti dan drop di run kebanyakan sesuai level hero. Item di atas level hero sesekali muncul dan disimpan untuk nanti.

Grind ditahan tiga lapis: batas XP menahan level, syarat level menahan kualitas item, dan slot (satu per slot perlengkapan, tas 8, jimat 4, habis pakai 3) menahan jumlahnya.

### Kelangkaan

Empat tingkat, dipakai untuk item dan untuk seberapa jarang sebuah kartu muncul di dek wilayah: **Biasa** (common), **Langka** (rare), **Sangat Langka** (SR), **Legendaris** (UR). Tingkat Legendaris yang sekarang menjadi UR.

### Hutan Luar

*Berlaku sejak #69, kecuali buruan (#71).* Wilayah untuk mencari bahan; monster sangat jarang. 10 baris, tanpa kartu penutup. Babak Siang (baris 1 sampai 5), Senja (6 sampai 8, tempat misi Nenek), dan Malam (9 dan 10) *(awal, usulan)* hanya suasana: isi deknya sama, yang berganti gambar latar papan.

- **Bahan:** ranting, rumput, kayu, dan jamur paling sering (Biasa); lalu batu, tanaman obat, dan telur (Langka) *(awal, usulan)*. Kartu bahan memberi satu bahan sejumlah tertentu *(awal, usulan)*: Ranting ×1, Rumput ×2, Kayu ×3, Jamur ×1, Batu ×2, Tanaman Obat ×1, Sarang Telur (Telur ×2). Bahan langka baru muncul mulai baris 4 (batu), 6 (tanaman obat), dan 7 (sarang telur) *(awal, usulan)*.
- **Temuan langka:** kartu yang memberi satu item acak dari daftar isinya di data *(awal, usulan)*, boleh di atas level hero. Item seperti itu menjadi pilihan pemain: dijual (begitu toko desa ada, #76) atau disimpan sampai levelnya cukup (#74).
- **Buruan:** burung dan ikan (Biasa), rusa dan babi hutan (Sangat Langka). Belum dibuat (#71).
- **Monster level 1** (Legendaris): Tikus Hutan, monster biasa, jadi tetap lewat battle, dan menyerang kalau hero mengambil kartu di sebelahnya (lihat Serangan saat lewat).
- **Tanpa potion**, jadi aturan potion tiap 4 baris tidak berlaku di sini (lihat Dek wilayah).

**Menangkap buruan** memakai lemparan dadu, stat hero melawan stat dasar buruan, tanpa battle. Bentuknya skill check biasa: `1d20 +` stat efektif hero melawan DC = 10 + stat buruan *(awal)*. Rata-ratanya sama dengan kalau buruan ikut melempar dadu, tetapi peluangnya cukup ditulis sebagai satu angka, dan stat, DC, serta peluang itu terlihat sebelum kartu dipilih. Berhasil: hero mendapat bahan dan XP dari buruan itu. Gagal: buruan kabur dan kartunya habis tanpa hasil.

| Buruan     | Stat       | Nilai | DC  | Peluang Petarung baru |
| ---------- | ---------- | ----- | --- | --------------------- |
| Burung     | Kelincahan | 0     | 10  | 60%                   |
| Ikan       | Akal       | 0     | 10  | 60%                   |
| Rusa       | Kelincahan | 4     | 14  | 40%                   |
| Babi hutan | Kekuatan   | 4     | 14  | 45%                   |

Stat dan nilai di tabel ini *(awal, usulan)*. Buruan yang berbeda menguji stat yang berbeda, jadi latar belakang ikut berguna (Pemburu menambah Kelincahan).

Bobot dek *(awal, usulan)*, untuk 10 baris atau sekitar 30 kartu per run. Yang berlaku sekarang adalah tabel ini tanpa buruan (total bobot 80, bukan 100), jadi tiap kartu lain sedikit lebih sering dari perkiraan di kolom kanan: temuan langka sekitar 1,6 kartu per run, dan monster level 1 muncul di sekitar sepertiga run.

| Kartu                            | Bobot          | Kira-kira                         |
| -------------------------------- | -------------- | --------------------------------- |
| Ranting, Rumput, Kayu, Jamur     | 18, 15, 12, 12 | belasan kartu per run             |
| Batu, Tanaman obat, Sarang telur | 8, 6, 4        | 5 sampai 6 kartu per run          |
| Burung, Ikan                     | 8, 6           | sekitar 4 kartu per run           |
| Temuan langka                    | 4              | sekitar 1 kartu per run           |
| Rusa, Babi hutan                 | 3, 3           | muncul di 84% run                 |
| Monster level 1                  | 1              | muncul di 26% run (45% kalau 2)   |

"Muncul" berarti ada di papan, belum tentu terjangkau karena aturan kolom. Supaya memilih kartu tetap sebuah keputusan walau kebanyakan bahan biasa, jumlah bahan per kartu berbeda (misalnya Ranting ×1 dan Kayu ×3), bahan langka baru muncul di baris belakang (`fromRow`), dan kartu langka sesekali bersebelahan dengan buruan.

### Belum diputuskan

- Level maksimum, dan rentang level Gua.
- Isi toko desa, resep pengrajin, kapasitas gudang, dan apakah bahan khas tiap wilayah menjadi syarat tingkat perlengkapan (misalnya logam dari Gua).
- Perk yang dibawa terus: jumlah perk perlu ditambah (sekarang 18), perk langka dan legendaris mungkin dikunci per rentang level, dan atur ulang perk di desa dengan bayaran koin.

## Papan

- Papan menampilkan 3 kolom x 3 baris kartu. Hero berdiri di bawah baris terdepan sebagai sebuah kartu (portrait, HP, Perisai) dan menempati satu kolom; run dimulai di kolom tengah.
- Tiap langkah, pemain memilih satu kartu di **baris terdepan**, di kolom hero atau kolom di sebelahnya. Dari kolom tengah ada 3 pilihan, dari kolom tepi ada 2. Pemain harus memilih; tidak ada langkah lewat. Cara memilih: seret kartu hero lalu lepas di kartu tujuan, atau klik atau tap kartu tujuan langsung. Melepas di kartu yang tak terjangkau atau di luar papan tidak mengubah apa pun.
- Setelah kartu diselesaikan: hero pindah ke kolom kartu itu, baris terdepan dibuang seluruhnya, baris lain turun, dan satu baris baru ditarik dari dek wilayah ke baris terjauh.
- Papan selalu berisi 3 baris sampai dek wilayah habis. Baris biasa selalu berisi 3 kartu.
- Panjang wilayah 14 baris *(awal)*. Sesudahnya muncul **baris boss**: satu kartu boss di kolom tengah, yang selalu terjangkau dari kolom mana pun. Wilayah boleh tanpa kartu penutup; wilayah seperti itu selesai begitu baris terakhirnya dilewati.

### Jenis kartu

| Kartu   | Efek saat dipilih                                                                          |
| ------- | ------------------------------------------------------------------------------------------ |
| Bahan   | Menambah bahan sejumlah nilainya ke bawaan hero, tanpa batas slot (#69).                   |
| Monster | Membuka battle. Monster di kiri dan kanannya menyusul sebagai bala bantuan.                |
| Potion  | Langsung memulihkan HP sebesar nilainya, tidak melebihi HP maksimum.                       |
| Perisai | Menambah Perisai sebesar nilainya.                                                         |
| Koin    | Menambah koin sebesar nilainya.                                                            |
| Peti    | Memberi satu item yang diundi dari daftar isi peti. Peti yang isinya terkutuk semua ditandai "Terkutuk!". |
| Pedagang | Membuka toko; papan menunggu sampai toko ditinggalkan (lihat Progresi).                  |
| Cerita  | Membuka kartu event; papan menunggu sampai cerita ditutup (lihat Cerita dan event).        |

Kartu monster tidak langsung selesai: memilihnya membuka pratinjau, lalu battle (lihat Battle). Papan baru maju, dan baris terdepan baru dibuang, setelah hero menang; kartu lain di baris itu ikut hilang.

### Serangan saat lewat

Monster tidak bisa dilewati gratis. Jangkauan monster adalah kolomnya sendiri dan kolom sebelahnya, jadi hero yang mengambil kartu tepat di sebelah monster melangkah ke dalam jangkauannya.

- Saat hero memilih kartu yang bukan monster, tiap monster di baris terdepan yang bersebelahan langsung dengan kartu itu menyerang sekali, sebesar angka Serang di kartunya. Monster yang lebih jauh diam, walau terjangkau dari kolom hero. Yang menentukan adalah kartu tujuan, bukan kolom asal hero: dari tepi kiri, mengambil kartu tengah tetap memancing monster di tepi kanan.
- Memilih monster tidak memancing serangan lewat, karena monster di sebelahnya sudah ikut battle sebagai bala bantuan.
- Serangannya terjadi saat hero melangkah, sebelum kartu yang dipilih diselesaikan. Perisai menyerap lebih dulu, Rentan pada hero ikut berlaku, dan trigger "saat kena damage" menyala.
- Serangan yang menghabiskan HP mengakhiri run, dan kartu yang dipilih tidak sempat diselesaikan.
- Monster yang akan dilewati cepat (biasa, 3 level atau lebih di bawah hero) tidak menyerang.
- Sebelum memilih, kartu terjangkau yang akan memancing serangan ditandai pita merah "Diserang N" di tepi bawahnya.

### Dek wilayah

- Isi dek ditentukan data wilayah: daftar kartu dan bobot kemunculannya.
- Kesulitan naik seiring kedalaman: kartu yang berat baru masuk ke dek mulai baris tertentu, diatur per kartu di data wilayah. Dua baris pertama tidak memuat elite *(awal)*.
- Tidak ada baris yang berisi tiga elite, dan tiap baris memuat paling banyak satu pedagang.
- Kartu potion muncul minimal sekali tiap 4 baris *(awal)*, di wilayah yang deknya memuat potion. Wilayah tanpa potion di deknya (Hutan Luar) tidak dipaksa memuatnya.
- Kesulitan yang naik seiring kedalaman berlaku untuk wilayah bermonster. Di Hutan Luar, yang naik adalah kelangkaan bahan.

## Stat dan dadu

| Stat       | Kegunaan utama                                                         |
| ---------- | ---------------------------------------------------------------------- |
| Kekuatan   | Ditambahkan ke damage Serang. Skill check fisik.                       |
| Kelincahan | Ditambahkan ke Perisai sementara dari Bertahan. Skill check ketangkasan. |
| Akal       | Memperkuat skill. Skill check pengetahuan dan siasat.                  |
| Karisma    | Skill check sosial di kartu event dan tawar-menawar dengan pedagang.   |

- Nilai stat langsung dipakai sebagai modifier. Hero baru punya nilai 0 sampai 3 per stat *(awal)*: stat kelas ditambah bonus latar belakang. Hero tanpa kelas (test dan simulasi) memulai dengan Kekuatan 2, Kelincahan 1, Akal 1, Karisma 1. Stat tidak turun di bawah 0.
- **Stat efektif** (yang dipakai semua aturan) adalah stat dasar ditambah bonus dari item aktif dan perk, tidak pernah di bawah 0. Bonus tidak mengubah stat dasar, jadi melepas item mengembalikan stat persis seperti semula.
- Selain stat, hero punya **HP maksimum** (30 untuk Petarung *(awal)*) dan **Perisai**.
- **Perisai** menyerap damage sebelum HP, tidak punya batas atas, dan bertahan sampai habis terserap, termasuk dari satu battle ke battle berikutnya.
- **Notasi dadu:** `NdS+M` berarti lempar N dadu bersisi S, jumlahkan, lalu tambah M. Contoh: `1d6+2`. N boleh dihilangkan (`d20`), M boleh negatif atau dihilangkan. Batasnya N 1 sampai 10, S 2 sampai 100, M -99 sampai 99. Semua lemparan memakai RNG ber-seed dan dicatat sebagai event supaya bisa dianimasikan; dalam data, kata `weapon` berarti dadu senjata hero.
- **Skill check:** `1d20 + stat` melawan angka kesulitan (DC); berhasil kalau hasilnya sama dengan atau lebih dari DC. DC mudah 8, sedang 12, sulit 16 *(awal)*. Angka 1 dan 20 tidak punya aturan khusus.

## Battle

Memilih kartu monster menampilkan pratinjau (musuh utama dan siapa yang akan menyusul), lalu battle dimulai setelah pemain mengonfirmasi. Pratinjau dan battle dibaca dari aturan yang sama, jadi isinya selalu cocok. Selama battle papan berhenti; hanya aksi battle yang sah.

**Urutan satu ronde:** giliran hero, lalu giliran semua musuh menurut kolomnya (kiri ke kanan), lalu cek menang atau kalah. Hero selalu bergerak lebih dulu. Semua giliran musuh berjalan seketika begitu giliran hero berakhir.

**Giliran hero: 2 aksi.** Aksi yang sama boleh dipakai dua kali. Giliran berakhir sendiri begitu aksi habis, atau lewat **Akhiri giliran** (sisa aksi hangus).

| Aksi     | Efek                                                                                                   |
| -------- | ------------------------------------------------------------------------------------------------------ |
| Serang   | Damage ke satu musuh sebesar dadu senjata + Kekuatan. Dadu senjata yang terpasang; tanpa senjata `1d6` *(awal)*. |
| Bertahan | Mendapat Perisai sementara sebesar 2 + Kelincahan *(awal)*, yang hilang di awal giliran hero berikutnya. Bertahan dua kali menumpuk. |
| Item     | Memakai satu item habis pakai dari inventory. Ramuan memulihkan 8 HP *(awal)*. Efeknya ditulis di data item. Di luar battle item juga bisa dipakai lewat tas (lihat Item). |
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
- **Hadiah.** Tiap musuh yang kalah memberi koin, XP, dan kemungkinan drop (peluang dalam persen, tiap drop diundi sendiri). Item habis pakai yang jatuh masuk inventory; kalau inventory penuh, item itu terbuang. XP menaikkan level (lihat Progresi).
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

- **Trigger:** awal giliran, akhir giliran, saat menyerang, saat kena damage, saat mengambil kartu (boleh dibatasi ke satu jenis kartu), saat masuk wilayah, saat battle mulai, saat battle selesai, saat Bertahan.
- **Efek:** damage (boleh menembus Perisai, dan boleh bersifat serangan), pulihkan HP, tambah Perisai, tambah Perisai sementara, tambah koin, ubah stat, pasang atau cabut status, beri item, tambah XP. Stat yang bisa diubah: HP maksimum dan keempat stat hero. HP maksimum yang ditambah ikut menambah HP, yang dikurangi memotong HP, dan tidak pernah di bawah 1; stat hero tidak turun di bawah 0.
- **Sasaran efek:** pemilik sendiri (bawaan), lawan yang dipilih, atau semua lawan. Bagi pemilik hero, lawan adalah musuh (yang sedang diserang untuk trigger "saat menyerang", yang dipilih untuk skill); bagi pemilik musuh, lawannya hero. Efek koin, stat, dan item selalu mengenai hero.
- **Jumlah efek:** angka tetap; kelipatan **potensi** status pemiliknya (racun berpotensi 3 memberi 3 damage per akhir giliran); lemparan dadu ditambah stat hero (misalnya `1d6` + Kekuatan); atau angka tetap ditambah stat (Bertahan: 2 + Kelincahan). Stat hanya dihitung untuk hero.
- **Memasang status yang sudah ada** menumpuk sesuai aturan status itu (lihat Status); potensi paling tinggi 99 dan durasi paling tinggi 99 *(awal)*.
- **Pemilik aturan** adalah item aktif hero (jimat dan equipment terpasang), perk hero, dan status yang menempel pada hero atau musuh. Aturan item dan perk menyala untuk kejadian hero; aturan status musuh hanya menyala pada giliran musuh itu.

**Urutan eksekusi** selalu sama untuk state yang sama:

1. Kejadian diproses antre. Efek yang memicu kejadian baru (misalnya damage memicu "saat kena damage") tidak langsung menjalankannya; kejadian itu antre di belakang yang sudah menunggu.
2. Untuk satu kejadian: item aktif lebih dulu (jimat menurut urutan didapat, lalu perlengkapan menurut urutan slot: tangan kanan, tangan kiri, helm, zirah, kaki, aksesori 1, aksesori 2), lalu perk menurut urutan dipilih, lalu status menurut urutan terpasang. Di tiap pemilik, aturan berjalan menurut urutan di data, dan di tiap aturan, efek berjalan berurutan.
3. Daftar aturan yang menyala ditetapkan saat kejadiannya diproses. Pemilik yang sudah lepas sebelum gilirannya (misalnya status dicabut efek di depannya) tidak menyala. Status yang baru terpasang baru ikut kejadian berikutnya.
4. **Batas rantai:** 8 lapis *(awal)*. Efek yang memicu efek yang memicu efek seterusnya dihentikan setelah lapis ke-8, supaya aturan yang saling memicu tidak berputar tanpa henti.
5. **Hero tumbang menghentikan semuanya.** Begitu HP hero 0, tidak ada aturan atau efek lagi yang berjalan.

Semua trigger sudah dipicu kecuali "saat masuk wilayah", yang menunggu peta (#45): "saat mengambil kartu" oleh papan; giliran (hero dan tiap musuh), serangan, kena damage, dan battle mulai atau selesai oleh battle. "Saat battle selesai" menyala hanya kalau hero menang, sesudah semua hadiah dan sebelum papan maju.

## Progresi

### XP, level, dan perk

- **XP** didapat dari battle (tiap musuh yang kalah) dan, lewat efek `gainXp`, dari perk dan nanti event. **Level** dimulai dari 1; ambang XP kumulatif untuk level 2 sampai 16 adalah 8, 20, 36, 56, 80, 110, 145, 185, 230, 280, 335, 395, 460, 530, 605 *(awal)*, ditulis di data (`ProgressionDef.xpToLevel`). Level maksimum belum ditetapkan. Panjang kurva dibatasi jumlah perk, karena tiap naik level harus masih bisa menawarkan pilihan perk penuh: 18 perk cukup untuk 15 kali naik level. Menambah perk membuat kurva bisa diperpanjang.
- Tiap naik level, HP maksimum dan HP bertambah 4 *(awal)*, dan satu **poin perk** menunggu dipilih. XP besar bisa menaikkan beberapa level sekaligus. Hero yang sudah tumbang tidak hidup lagi karena naik level.
- **Tawaran perk:** begitu hero kembali ke papan (bukan di tengah battle atau toko), 3 perk acak ditawarkan dan pemain memilih satu; efeknya langsung berlaku. Selama tawaran terbuka, tidak ada action lain yang sah. Tawaran tidak memuat perk yang sudah dimiliki atau perk kelas lain; kalau yang tersisa kurang dari 3, semuanya ditawarkan, dan kalau tidak ada lagi, poinnya hangus. Undian berbobot kelangkaan: biasa 6, langka 3, legendaris 1 *(awal)*, memakai RNG run.
- **Perk** adalah data yang memakai sistem efek: aturan "saat X terjadi, lakukan Y" (`rules`), efek sekali jalan saat dipilih (`gain`), bonus stat, dan/atau skill tambahan. Perk punya kelangkaan dan boleh dibatasi ke satu kelas. Ada 18 perk contoh (13 di antaranya aturan, bukan sekadar angka); sebagian besar mengubah cara bermain (misalnya racun tiap menyerang, Perisai tiap akhir giliran, musuh Rentan di awal battle), hanya sedikit yang sekadar menambah angka.

### Item dan equipment

- Item terdiri dari **habis pakai** (dipakai di battle atau dari tas, paling banyak 3 *(awal)*), **jimat** (pasif, selalu aktif selama dibawa, paling banyak 4 *(awal)*), dan **perlengkapan**. Perlengkapan dipasang di tujuh slot: tangan kanan (senjata), tangan kiri (tameng), helm, zirah, kaki (sepatu), dan dua slot aksesori. Satu item per slot, dan hanya yang terpasang yang aktif. Perlengkapan yang tidak dipakai disimpan di **tas** (paling banyak 8 *(awal)*) dan tidak aktif.
- Peran tiap slot *(awal, usulan)*: senjata menentukan dadu serang; **tameng** memperkuat Bertahan (Perisai sementara tambahan saat Bertahan); **helm** membuat hero kebal status yang melemahkan (Lemah, lalu Rentan dan Racun di tingkat atas); zirah memberi Perisai sementara di awal battle atau stat; **sepatu** menambah Kelincahan; aksesori memberi stat atau aturan kecil. Peran yang berbeda menjaga supaya tujuh slot tidak sekadar menumpuk stat.
- **Senjata dua tangan** (Kapak Perang *(awal, usulan)*) mengunci tangan kiri. Memasangnya menurunkan tameng ke tas, dan memasang tameng menurunkan senjata dua tangan ke tas; kalau tas tidak muat, pemasangan ditolak. Pilihannya: dadu besar atau tameng.
- **Senjata menentukan dadu Serang** (misalnya `1d8+1`). Item dan perk bisa memberi efek pasif, mengubah stat, atau menambah skill.
- Item yang didapat dari peti, drop battle, toko, atau efek: habis pakai masuk inventory; jimat masuk daftar jimat; perlengkapan langsung dipasang kalau ada slot kosong yang tidak terkunci senjata dua tangan (aksesori mengisi slot kosong pertama), kalau tidak masuk tas. Kalau tempatnya penuh, item terbuang dan pemain diberi tahu. Memasang, melepas, dan membuang item hanya di papan dan di toko, tidak di battle.
- Item habis pakai juga boleh **dipakai dari tas di luar battle** (di papan, di toko, dan selama kartu event terbuka), tanpa menggeser papan. Yang efeknya hanya berarti di battle tidak bisa: efek ke musuh dan Perisai sementara (Gulungan Pelindung), karena di luar battle Perisai sementara akan menjadi Perisai tetap. Item yang tidak akan mengubah apa pun juga ditolak, misalnya ramuan saat HP penuh.
- **Kelangkaan:** biasa, langka, legendaris. Harga dasar mengikuti kelangkaan: biasa 8 sampai 30 koin, langka 35 sampai 60, legendaris 100 sampai 140.
- **Item terkutuk** punya untung dan rugi (misalnya koin tambahan tetapi kehilangan HP tiap battle). Tidak bisa dilepas, diganti, atau dibuang; satu-satunya jalan adalah membayar penghapus kutukan di pedagang, dan itemnya ikut lenyap. Item terkutuk tidak dijual; mereka datang dari Peti Gelap.
- Ada 35 item contoh (3 terkutuk).

### Pedagang

- Memilih kartu pedagang membuka toko. Stok **4 item** diundi dari seed run, wilayah, dan kedalaman (bukan dari RNG yang berjalan) lalu disimpan di state, jadi stok tidak berubah kalau toko dibuka ulang atau run dimuat dari save. Item terkutuk dan item yang tidak dijual tidak masuk stok; kelangkaan memengaruhi peluang muncul.
- Selain item, toko menjual **pemulihan 12 HP seharga 15 koin** dan **penghapus kutukan seharga 30 koin** *(awal)* per item terkutuk.
- **Harga** = harga dasar dikurangi potongan Karisma: 5% per poin Karisma efektif, paling banyak 30% *(awal)*; tidak pernah di bawah 1 koin. Karisma dari item yang baru dipasang ikut menurunkan harga.
- Pembelian ditolak dengan alasan yang jelas kalau koin kurang, barang sudah terjual, tidak ada tempat untuk barangnya, HP sudah penuh (pemulihan), atau item bukan terkutuk. Meninggalkan toko memindahkan hero ke kolom pedagang dan memajukan papan seperti kartu biasa.

### Kelas, latar belakang, dan tampilan

- **Kelas** (`ClassDef`) menentukan stat awal, HP awal, equipment awal, item habis pakai awal, dan tepat 4 skill; perk khusus kelas ditandai `classId` di perk. Menambah kelas cukup dengan data. Kelas pertama: **Petarung** (HP 30, Kekuatan 2, Kelincahan 1, Akal 1, Karisma 1, Pedang Latih, 1 Ramuan; empat skill contoh dari #16 kini milik kelas ini).
- **Latar belakang** memberi bonus stat kecil (+1 satu stat): Pemburu (Kelincahan), Pedagang Keliling (Karisma), Bekas Prajurit (Kekuatan), Cendekiawan (Akal). Pilihan khusus di kartu event yang dibuka latar belakang masuk bersama sistem event (M4).
- **Tampilan:** portrait berlapis dari 5 lapis (kulit, wajah, pakaian, rambut, hiasan) dengan 3 pilihan tiap lapis; tiap lapis adalah gambar terpisah yang ditumpuk. Nama hero paling banyak 16 huruf; kosong berarti "Hero". Kelas, latar belakang, nama, dan portrait tersimpan di profil, dan pilihan terakhir diingat untuk hero berikutnya. Membuat hero baru saat sudah ada hero meminta konfirmasi; hero baru menggantikan hero lama, dan run yang belum selesai ikut dibuang.

### Lewati cepat

Monster biasa yang levelnya 3 atau lebih di bawah level hero *(awal)*, dan tidak membawa bala bantuan, dikalahkan seketika tanpa pratinjau dan battle: koin dan drop penuh, XP 50% *(awal)*, dan papan maju. Monster biasa sejauh itu di bawah level hero juga tidak menyerang saat dilewati. Elite dan boss tidak pernah dilewati. Kartu yang akan dilewati ditandai pita hijau LEWATI di papan. Level monster ada di data (`MonsterDef.level`).

### Simpan dan lanjutkan

- Run disimpan otomatis setelah tiap action, dan run baru langsung menggantikan save lama. Tombol Lanjutkan di layar judul memuat run tersimpan, atau kalau tidak ada, membuka desa dengan hero dari profil; menutup tab di tengah battle lalu membukanya melanjutkan di giliran yang sama (state RNG ikut tersimpan, jadi hasilnya persis sama dengan tanpa menutup).
- Save adalah state run berbungkus nomor versi skema (`SAVE_VERSION`), ditulis lewat satu antarmuka `SaveStore` (browser memakai localStorage; Electron dan Android menyusul di M9). Bentuk state yang berubah menaikkan versi dan menambah satu fungsi migrasi. State run juga mencatat keadaan saat berangkat (hero dari profil, koin yang dibelanjakan, dan barang bawaan yang sudah terpakai), jadi hasil kalah tetap sama walau tab ditutup di tengah run.
- **Profil** (hero yang dibawa terus, akhir cerita yang pernah dicapai, quest yang sudah selesai, dan gudang) disimpan terpisah dari save run, dengan nomor versi (`PROFILE_VERSION`) dan migrasinya sendiri. Profil ditulis saat hero baru dibuat dan saat run berakhir.
- Save atau profil yang rusak ditangani tanpa crash: pesan di layar judul, dan hanya yang benar-benar rusak yang dibuang. Yang berasal dari versi game lain atau tidak cocok dengan konten dibiarkan. Run yang berakhir menghapus save-nya.
- **Antar-run.** Hero dibawa terus lewat profil (lihat Desa dan ekspedisi: Yang dibawa terus, Kalah). Wilayah tidak lagi dikunci akhir cerita; quest yang selesai, yang tersimpan di profil, tidak muncul lagi. Hero baru memulai semua quest dari awal. Unlock dan koleksi menyusul (#49).

## Cerita dan event

Cerita adalah data. Naskah ditulis dengan Ink di `src/data/story`, dan cara menambah cerita ada di `cerita.md`.

- **Kartu event.** Memilihnya membuka cerita: teks, lalu pilihan. Selama event terbuka hanya pilihan cerita dan mengatur tas yang sah. Cerita yang tamat ditutup pemain, lalu hero pindah ke kolom kartunya dan papan maju.
- **Pilihan bersyarat** tetap terlihat saat syaratnya tidak terpenuhi, terkunci, dengan alasannya. Syarat bisa berupa level, stat, koin, item, tempat untuk item, kelas, latar belakang, atau flag. Cerita yang hanya menyisakan pilihan terkunci dianggap tamat, supaya pemain tidak terjebak.
- **Skill check** dilempar saat pilihannya diambil, dan stat, DC, serta peluangnya terlihat sebelumnya. Gagal berarti cerita lanjut dengan harga, bukan jalan buntu.
- **Battle dari pilihan.** Pilihan boleh memulai battle; cerita lanjut kalau hero menang, dan papan baru maju saat event ditutup.
- **Akibat.** Naskah bisa memberi atau mengambil item dan koin, memulihkan atau mengurangi HP (menembus Perisai), memberi Perisai dan XP, dan memasang **flag cerita** (nama ke bilangan bulat, tersimpan di state run). HP 0 di tengah cerita mengakhiri run.
- **Quest** (#78). Cerita yang menumpang di sebuah wilayah sampai selesai; wilayahnya sendiri tetap sama. Langkahnya berurutan: kartu pembuka, lalu kartu penutup kalau ada. Tiap run, kartu pembuka masuk dek dengan peluang (persen, ditulis di data), paling banyak sekali, di baris dan babak yang diizinkan, di kolom mana pun (belum tentu terjangkau, seperti kartu lain), dan tidak pernah menggantikan kartu potion. Melewatinya tidak memicu apa pun, dan peluangnya tetap ada di run berikutnya. Mengambilnya memulai quest: kartu penutupnya menunggu di belakang semua baris yang tersisa, sendirian di kolom tengah. Quest selesai saat kartu penutupnya diambil (tanpa penutup: saat kartu pembukanya diambil), dan tercatat di profil kalau hero pulang; kalah berarti quest itu belum selesai. Quest yang selesai tidak muncul lagi, dan quest boleh menunggu quest lain selesai lebih dulu. Kartu quest hanya boleh muncul lewat quest-nya, jadi hadiahnya (misalnya cincin Nenek) tidak bisa didapat dengan cara lain.
- **Alur wilayah (beat).** Untuk cerita wajib: tiap wilayah boleh punya daftar kartu cerita beserta syarat munculnya (babak, level, flag, item). Begitu syaratnya terpenuhi saat papan maju, kartu itu menjadi baris terdepan, sendirian di kolom tengah, jadi tidak bisa dilewati. Tiap beat muncul sekali, dan baris cerita tidak dihitung sebagai baris wilayah. Prolog sekarang tidak memakainya.
- **Babak.** Wilayah bisa dibagi menjadi babak menurut baris (siang, senja, malam). Papannya sama; yang berubah suasana tampilan dan isi dek. Wilayah yang punya gambar latar per suasana memakai gambar itu; suasana tanpa gambar memakai gambar siang dengan selubung warna.
- **Benda cerita** memakan slot jimat seperti jimat lain, jadi ada harganya. Pemberian cerita saat slot penuh dikunci dengan syarat tempat (`muat=`): pemain membuang sesuatu lewat Tas, atau menolak. Benda cerita boleh dibuang, dan cerita yang membutuhkannya ikut tertutup. Ia tidak dijual dan tidak terkutuk. Kemampuan sebuah item bisa **tertidur** sampai syaratnya terpenuhi, misalnya level 5.
- **Akhir cerita.** Naskah bisa menutup run sebagai kemenangan dengan akhir tertentu, yang tampil di layar hasil.

## Co-op

Aturan dua pemain ditulis di sini saat #39 dikerjakan.

## Daftar istilah

| Istilah           | Arti                                                                              |
| ----------------- | --------------------------------------------------------------------------------- |
| Run               | Satu kali berangkat sampai pulang atau kalah.                                     |
| Profil            | Hero yang dibawa terus dari run ke run, disimpan terpisah dari save run.          |
| Wilayah           | Satu papan kartu dengan panjang tetap, ditutup boss.                              |
| Baris terdepan    | Baris kartu tepat di depan hero; hanya baris ini yang bisa dipilih.               |
| Dek wilayah       | Susunan baris kartu sebuah wilayah, dibentuk dari data dan seed.                  |
| Perisai           | Poin yang menyerap damage sebelum HP dan bertahan sampai habis.                   |
| Perisai sementara | Perisai dari aksi Bertahan; hilang di awal giliran hero berikutnya.               |
| Aksi              | Satu tindakan hero di battle; hero punya 2 aksi per giliran.                      |
| Ronde             | Giliran hero diikuti giliran semua musuh.                                         |
| Niat              | Aksi musuh untuk giliran berikutnya, yang terlihat oleh pemain.                   |
| Bala bantuan      | Monster tetangga yang menyusul masuk battle di ronde ke-2.                        |
| Serangan saat lewat | Serangan sekali dari monster yang bersebelahan dengan kartu bukan monster yang diambil hero. |
| Elite, boss       | Monster kuat; boss menutup wilayah. Keduanya tidak bisa dilewati cepat.           |
| Skill check       | Lemparan `1d20 + stat` melawan DC untuk menentukan hasil sebuah pilihan.          |
| DC                | Angka kesulitan yang harus disamai atau dilampaui skill check.                    |
| Status            | Efek sementara pada hero atau musuh: Racun, Pingsan, Lemah, Rentan.               |
| Perk              | Kemampuan pasif yang dipilih saat naik level.                                     |
| Level             | Tingkat hero; naik tiap XP melewati ambang, menambah HP dan satu pilihan perk.    |
| Jimat             | Item pasif yang selalu aktif selama dibawa; jumlahnya terbatas.                    |
| Equipment         | Senjata, zirah, dan aksesori; hanya yang terpasang yang aktif.                    |
| Tas               | Tempat perlengkapan yang sedang tidak dipakai (8 slot); barang di dalamnya tidak aktif. Habis pakai, jimat, dan bahan punya tempat sendiri. |
| Terkutuk          | Item beruntung sekaligus merugikan yang tidak bisa dilepas sampai kutukannya dihapus di pedagang. |
| Peti              | Kartu papan yang memberi satu item acak.                                          |
| Pedagang          | Kartu papan yang membuka toko: item, pemulihan HP, dan penghapus kutukan.         |
| Lewati cepat      | Kemenangan seketika atas monster biasa yang jauh di bawah level hero.             |
| Latar belakang    | Asal hero; memberi bonus stat kecil.                                              |
| Trigger           | Kejadian yang menyalakan sebuah aturan, misalnya akhir giliran atau mengambil kartu. |
| Potensi           | Kekuatan sebuah status; menumpuk kalau status yang sama dipasang lagi.            |
| Seed              | Kode yang menentukan seluruh keacakan sebuah run.                                 |
| Pratinjau         | Layar sebelum battle: musuh utama dan siapa yang akan menyusul; pemain mengonfirmasi atau membatalkan. |
| Ancang-ancang     | Giliran musuh yang tidak berbuat apa-apa sebelum serang berat; angka serangannya sudah terlihat. |
| Cooldown          | Jumlah giliran hero sebelum sebuah skill bisa dipakai lagi.                       |
| Tegar             | Status kebal Pingsan sesaat, supaya hero atau musuh tidak bisa dikunci terus.     |
| Desa              | Markas di antara run: berpetualang, toko, dan pengrajin (toko dan pengrajin belum dibuka). |
| Quest             | Cerita yang muncul dengan peluang di sebuah wilayah, boleh dilewati, dan tidak muncul lagi sesudah selesai. |
| Gudang            | Tempat di desa untuk bahan yang dibawa pulang; isinya aman walau hero kalah. Menyimpan barang menyusul (#75). |
| Pengrajin         | Tempat di desa untuk membuat item dari bahan (rancangan).                         |
| Bahan             | Barang dari wilayah (ranting, kayu, jamur, dan lainnya) untuk dibuat jadi item; dibawa tanpa batas slot dan masuk gudang saat pulang. |
| Temuan langka     | Kartu papan Hutan Luar yang memberi satu item acak, boleh di atas level hero.    |
| Buruan            | Hewan di papan yang memberi bahan: burung, ikan, rusa, babi hutan (rancangan).   |
| Level wajar       | Rentang level sebuah wilayah; di atasnya XP dari wilayah itu berkurang (rancangan). |

## Riwayat

- 29 November 2026: versi pertama. Empat keputusan desain di #3 ditetapkan.
- 29 November 2026: M1. Diperjelas cara kesulitan naik: tiap kartu di dek wilayah bisa punya baris pertama kemunculan.
- 29 November 2026: M2 (#12). Ditetapkan urutan eksekusi efek (antre, item sebelum status), batas rantai 8 lapis, dan hero tumbang menghentikan mesin.
- 29 November 2026: M2 (#13 sampai #18). Ditetapkan: notasi dadu dan skill check; stat awal hero (Kekuatan 2, Kelincahan 1, Akal 1, Karisma 1); battle lengkap (pratinjau, 2 aksi, Perisai sementara, niat dan pola musuh, bala bantuan, hadiah); status berdurasi dengan cara menumpuk per status; skill dengan cooldown. Diperjelas: perubahan Lemah dan Rentan dibulatkan ke atas (bukan hasil akhirnya), Lemah dihitung sebelum Rentan, keduanya hanya memengaruhi serangan; Pingsan diikuti Tegar supaya tidak bisa dikunci terus; syarat ronde pada pola dihitung terhadap ronde niat dijalankan; durasi status yang dipasang musuh pada hero efektif satu serangan lebih pendek karena hero bergerak lebih dulu.
- 29 November 2026: M2 (#19, simulasi bot). 500 run bot (`bun run sim`) pada Hutan Awal. Sebelum disetel, battle biasa hanya 2,0 giliran dan bot menang 100%, jadi konten contoh terlalu mudah. Sesudah disetel: battle biasa 2,8 giliran (9 dari 10 selesai dalam 4) dan sekitar 26 detik (95 persen di bawah 40 detik); elite 5,0 giliran; boss 6,8 giliran dan sekitar 63 detik; bot menang 75% dengan 6,7 battle per run. Yang diubah (konten, bukan aturan): HP tikus 8 ke 10 dan serangan 2 ke 3; HP serigala 13 ke 17, serangan 3 ke 4, amukan 4 ke 5, terkam 8 ke 10; HP beruang 26 ke 28, serangan 5 ke 6, Rentan 2 ke 3 giliran, serang berat 11 ke 14; HP boss 45 ke 44, serangan 6 ke 8, serangan fase dua 8 ke 10, serang berat fase dua 14 ke 18, Lemah 2 ke 3 giliran, serang berat fase satu 12 ke 16; bobot dek tikus 5 ke 7, serigala 5 ke 7, Perisai 2 ke 1, koin 4 ke 2. `tests/tempo.test.ts` menjaga angka-angka ini.
- Yang belum dikerjakan di #19, karena butuh manusia: 20 run sendiri, 2 atau 3 pengamat tanpa bantuan, dan catatan momen membosankan atau tidak adil. Lama satu wilayah sekitar 15 menit juga belum bisa dinilai: simulasi memperkirakan sekitar 6 menit dengan waktu berpikir 2,5 detik per aksi. Pemain nyata lebih lambat, tetapi selisihnya cukup besar sehingga panjang wilayah atau jumlah battle kemungkinan perlu ditambah; putuskan setelah ada data pemain.
- Rekomendasi sementara untuk #19 (belum keputusan): lanjut ke M3, karena XP dan koin baru berguna setelah progresi ada (sekarang bot pun lebih baik menghindari monster kalau tidak perlu), dengan syarat playtest manusia lebih dulu menguji tempo dan keterbacaan niat musuh. Kalau dua dari tiga pengamat tidak bisa menjelaskan niat musuh tanpa dibantu, perbaiki tampilan niat sebelum M3.
- 29 November 2026: keputusan #19: lanjut ke M3, dikonfirmasi pemilik proyek. Yang belum tertutup di #18 dan #19 (playtest manusia: 20 run, 2 sampai 3 pengamat, keterbacaan niat musuh) tetap terbuka dan menjadi syarat sebelum M5.
- 29 November 2026: M3 (#20 sampai #26). Ditetapkan: kurva level 10 tingkat, HP +4 per level, 3 perk per tawaran dan tawaran hanya di papan; 18 perk, 25 item (3 terkutuk), slot (jimat 4, tas 3, habis pakai 3), stat efektif = dasar + bonus; toko 4 item dengan stok dari seed turunan, potongan Karisma 5% per poin (maks 30%); kelas, latar belakang, dan portrait sebagai data; lewati cepat selisih 3 level dengan XP 50%; save berversi dengan simpan otomatis tiap action.
- 29 November 2026: M3, penyetelan ulang tempo. Progresi membuat bot jauh lebih kuat (bot menang 100%, HP per level saja menaikkan kemenangan dari 77% ke 96%), jadi konten contoh wilayah 1 diperberat supaya kesulitan naik bersama kedalaman, bukan di awal: wilayah 14 baris (dari 12); Beruang Buas HP 28 ke 42, serangan 6 ke 10, serang berat 14 ke 22, baru muncul dari baris 6 dengan bobot 6; Penjaga Gerbang HP 44 ke 62, serangan 8 ke 13, serangan fase satu dan dua serta serang beratnya ×1,6 (16 ke 26, 10 ke 16, 18 ke 29); bobot dek tikus dan serigala 7 ke 9, pedagang 1, peti kayu 1, peti besi 1, peti gelap 1. Tikus dan serigala tidak diubah, jadi awal run tetap seperti hasil #19. Hasil 400 run bot: menang 82%, 6,7 battle per run, battle biasa 2,75 giliran (9 dari 10 selesai dalam 4) dan sekitar 25 detik, elite 5,1 giliran, boss 6 giliran, level akhir rata-rata 5,4, 3,3 perk, 3,6 item, toko dikunjungi 0,55 kali per run. `tests/tempo.test.ts` menjaga angka-angka ini, termasuk progresi. Lama satu wilayah diperkirakan 6 menit dengan waktu berpikir bot; target 15 menit untuk pemain nyata tetap perlu dinilai lewat playtest (#19, #38).
- 30 November 2026: M4, cerita. Pemilik proyek mengganti kerangka cerita besar dengan prolog yang murah (satu desa, satu hutan, Nenek, cincin; `cerita.md`), dengan syarat engine tetap siap untuk cerita kompleks: menambah cabang berarti menambah data. Ditetapkan: kartu event dengan naskah Ink, pilihan bersyarat, skill check, battle dari pilihan, flag cerita, alur wilayah (beat), babak, benda cerita, item yang tertidur, dan akhir cerita. Wilayah boleh ditutup kartu cerita, bukan hanya boss (`finalCardId`). Skema save naik ke versi 2, dengan migrasi dari versi 1.
- 30 November 2026: prolog, angka awal. Hutan Awal 15 baris: Siang (baris 1 sampai 7), Senja (8 sampai 10, serigala lebih rapat dan Beruang Buas mulai muncul), Hari Berikutnya (11 sampai 15). Tanpa boss. Hasil 500 run bot: 98% selamat, 5,7 battle per run, battle biasa 2,7 giliran, level akhir rata-rata 4,65, dan sekitar 70% mencapai level 5 (akhir "Cincin yang Terjaga"). `tests/tempo.test.ts` menjaga angka-angka ini. Belum diuji pemain sungguhan.
- 30 November 2026: prolog dipecah menjadi beberapa run, atas permintaan pemilik proyek: hutan dekat desa yang penuh monster tidak masuk akal, dan misi Nenek bukan untuk naik level. Hutan Awal menjadi run misi Nenek (10 baris, babak Siang dan Senja, 28% kartu monster dari sebelumnya 68%, ditutup di rumah Nenek); Hutan Dalam menjadi wilayah baru untuk naik level (15 baris, dek padat seperti prolog lama), terbuka sesudah akhir "Cincin dari Nenek". Benda cerita kini memakan slot jimat dan boleh dibuang; cincin boleh dibawa atau ditinggal di awal Hutan Dalam. Hasil bot: misi Nenek 100% selamat dengan 1,25 battle per run; Hutan Dalam 95% selamat, 6,1 battle per run, battle biasa 2,6 giliran, dan 46% run mencapai "Cincin yang Terjaga". `tests/tempo.test.ts` menjaga angka-angka ini.
- 1 Desember 2026: rancangan desa dan ekspedisi, ditetapkan bersama pemilik proyek, belum dibuat. Desa menjadi markas (berpetualang, toko, pengrajin). Hutan Awal menjadi Hutan Luar, wilayah untuk mencari bahan; selesai wilayah awal, pemain memilih lanjut ke Hutan Dalam atau pulang. Level, XP, perk, barang, dan koin dibawa terus (satu mata uang); kalah menghilangkan semua yang didapat di run itu. Ditambah: level wajar per wilayah dengan batas XP, syarat level minimum untuk equipment dan jimat, dan kelangkaan empat tingkat. Buruan ditangkap dengan skill check melawan stat buruan, tanpa battle. Begitu dibuat, ini mengganti keputusan lama "kalah berarti mulai dari awal" dan "level, item, dan koin tidak terbawa". Level maksimum sengaja belum ditetapkan.
- 1 Desember 2026: #67, hero dibawa terus. Level, XP, perk, poin perk yang belum dipilih, koin, dan barang disimpan di profil, terpisah dari save run, dan hanya ditulis saat hero baru dibuat atau run berakhir. Pulang membawa hero apa adanya; kalah mengembalikan hero ke keadaan saat berangkat, dengan barang bawaan yang terpakai dan koin yang dibelanjakan tetap hilang (salinan yang didapat di run itu dianggap terpakai lebih dulu). Barang yang dibawa pulang tetap pada hero; gudang menyusul (#69, #75). Kurva XP diperpanjang sampai level 16 (selisih ambang naik 5 tiap level sesudah level 10, *(awal)*), dibatasi jumlah perk supaya tiap naik level masih menawarkan 3 perk. Save run naik ke versi 3 (run versi 2 yang sedang berjalan berangkat dari bekal awal hero-nya); profil versi 1. Sampai desa ada (#68), "Main lagi" di layar hasil memberangkatkan lagi hero dari profil, dan Lanjutkan di layar judul juga berlaku untuk hero di profil.
- 1 Desember 2026: #68, desa minimal. Hero baru langsung masuk desa, dan run yang berakhir kembali ke desa lewat layar hasil ("Ulangi seed ini" dihapus karena hero berikutnya sudah berbeda; seed tetap tampil dan `?seed=` tetap dipakai). Desa menampilkan hero dan tiga pilihan: Berpetualang membuka daftar wilayah yang ditandai bisa dipilih dari desa (`RegionDef.fromVillage`, dengan keterangan), sedangkan Toko dan Pengrajin terkunci. Wilayah yang dibuka akhir cerita tampil terkunci sampai akhir itu dicapai; run baru tidak lagi dimulai otomatis di wilayah terbuka yang paling akhir. Layar judul: Lanjutkan menuju run tersimpan atau desa; Hero baru meminta konfirmasi, dan hero lama baru diganti saat hero baru selesai dibuat, bersama run-nya yang belum selesai.
- 1 Desember 2026: #78, quest. Ditetapkan pemilik proyek: quest tidak terikat wilayah, langkahnya berurutan, kartunya muncul dengan peluang dan boleh dilewati tanpa akibat apa pun, dan quest yang selesai tidak muncul lagi. Misi Nenek menjadi quest di Hutan Awal: kartu "Nenek di Tepi Jalan" muncul saat senja di sekitar 50% run *(awal)*; mengambilnya berarti menolong, dan run berakhir di Rumah Nenek, tempat satu-satunya cincin ditawarkan. Misi selesai saat Nenek sampai di rumahnya, apa pun pilihan soal cincin; menolak berarti cincin dan kemungkinan ceritanya hilang. Mimpi Besar menjadi quest pembuka di baris pertama (peluang 100%); tujuan jangka panjangnya (menjadi legenda lewat quest-quest penting) sengaja dipangkas dulu. "Cincin yang Terjaga" bukan cerita lagi: cincin hanya item yang bangun di level 5. Dicabut: beat prolog di Hutan Awal, pembuka Hutan Dalam yang memberi cincin, beat "Cincin yang Terjaga", penutup "Jalan Pulang", dan kunci wilayah lewat akhir cerita (`afterEnding`). Wilayah boleh tanpa kartu penutup. Save run naik ke versi 4 (catatan quest), profil ke versi 2 (quest yang selesai). Simulasi bot (500 run, hero baru): Hutan Awal 100% selamat, 1,2 battle per run, kartu Nenek muncul di 51% run dan bot sampai ke rumah Nenek di 40% run; Hutan Dalam 94% selamat (dari 95%), 6,5 battle per run (dari 6,1, karena run tidak lagi berhenti di "Cincin yang Terjaga"), dan 49% run mencapai level 5. `tests/tempo.test.ts` tetap lulus tanpa perubahan angka.
- 1 Desember 2026: #69, Hutan Luar. Hutan Awal menjadi Hutan Luar (`hutan_luar`), wilayah untuk mencari bahan: tujuh bahan sebagai data baru (empat Biasa, tiga Langka *(awal, usulan)*), kartu bahan yang memberi satu bahan sejumlah tertentu, kartu Temuan Langka, dan dek dari tabel bobot GDD tanpa buruan (#71), dengan Tikus Hutan berbobot 1 dan bahan langka baru muncul di baris belakang. Babak Siang dan Senja tinggal suasana. Ditetapkan pemilik proyek, mengikuti usulan: aturan potion tiap 4 baris hanya berlaku untuk wilayah yang deknya memuat potion, karena dek Hutan Luar tanpa potion. Bahan dibawa hero selama run tanpa batas slot dan tampil di HUD; pulang memindahkannya ke gudang desa (dilihat lewat tombol Gudang), kalah membuangnya. Save run naik ke versi 5 (bahan hero; run di `hutan_awal` dipetakan ke `hutan_luar`), profil ke versi 3 (gudang). Simulasi bot (500 run, hero baru): Hutan Luar 100% selamat, 0 battle per run (bot selalu memilih bahan atau temuan di atas Tikus Hutan), 12,9 bahan per run, 2,4 item per run; kartu Nenek muncul di 51% run dan bot sampai ke rumah Nenek di 39% run (dari 40%). Hutan Dalam tidak berubah: 94% selamat, 6,5 battle per run. `tests/tempo.test.ts` menjaga Hutan Luar (battle di bawah 1 dan minimal 10 bahan per run) dan tetap menjaga misi Nenek.
- 1 Desember 2026: ditetapkan pemilik proyek: item habis pakai boleh dipakai dari tas di luar battle. Ramuan dan Penawar Racun bisa; Gulungan Pelindung tetap hanya di battle karena Perisai sementaranya akan menjadi Perisai tetap di luar battle. Item yang tidak mengubah apa pun (ramuan saat HP penuh) ditolak. Bot simulasi tidak memakai aturan ini, jadi angka `tests/tempo.test.ts` tidak berubah. Panel tas ditata ulang mengikuti mockup pemilik proyek: kartu hero, slot perlengkapan dan tas cadangan, grid ikon per kelompok (habis pakai, jimat, bahan) dengan kapasitas per kelompok, dan panel detail untuk item yang dipilih.
- 1 Desember 2026: ditetapkan pemilik proyek, mengikuti usulan: perlengkapan menjadi tujuh slot (tangan kanan, tangan kiri, helm, zirah, kaki, aksesori 1 dan 2), tas menjadi 8 slot dan hanya berisi perlengkapan yang tidak dipakai (sebelumnya disebut "tas cadangan"), jimat tetap 4. Tangan kiri khusus tameng; Kapak Perang menjadi senjata dua tangan yang mengunci tangan kiri. Ditambah tiga jenis item (tameng, helm, sepatu) masing-masing tiga item Biasa, Langka, dan Legendaris *(awal, usulan)*, trigger "saat Bertahan", dan kekebalan status dari item (`immuneTo`). Item Biasa dan Langka baru masuk Peti Kayu, Peti Besi, dan Temuan Langka; yang Legendaris hanya dijual. Save run naik ke versi 6 dan profil ke versi 4: aksesori lama pindah ke aksesori 1. Simulasi bot (500 run, Hutan Dalam): 94,6% selamat (dari 94%), 6,5 battle per run; `tests/tempo.test.ts` tetap lulus.
- 2 Desember 2026: ditetapkan pemilik proyek: serangan saat lewat, dengan serangan penuh dulu, dan hanya dari monster terdekat. Tiap monster yang bersebelahan langsung dengan kartu bukan monster yang diambil hero menyerang sekali sebesar Serang-nya saat hero melangkah; monster yang akan dilewati cepat tidak menyerang, dan memilih monster tidak memancing serangan karena tetangganya menjadi bala bantuan. Versi pertama hari itu (semua monster dalam jangkauan kolom hero menyerang) dicabut karena monster di sisi seberang ikut menyerang padahal hero menjauh darinya; dengan versi itu Hutan Dalam hanya 69,4% selamat. Bot simulasi kini menimbang damage itu saat memilih kartu. Simulasi bot (500 run, hero baru): Hutan Dalam 82,4% selamat (dari 94,6%), 8,2 battle per run (dari 6,5), sekitar 3,4 serangan lewat per run yang menghabiskan rata-rata 14 HP; tidak ada bot yang tumbang tepat saat lewat. `tests/tempo.test.ts` gagal di batas 85% selamat Hutan Dalam, menunggu keputusan penyetelan. Hutan Luar 100% selamat, 0,21 battle per run (dari 0), 12,5 bahan per run. Hutan Luar juga mendapat babak Malam: Siang baris 1 sampai 5, Senja 6 sampai 8, Malam 9 dan 10 *(awal, usulan)*, masing-masing dengan gambar latar dari pemilik proyek; kartu Nenek tetap muncul di 51% run dan bot sampai ke rumah Nenek di 39% run.
