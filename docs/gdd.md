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

Satu run terdiri dari 3 wilayah berurutan. Tiap wilayah adalah satu papan kartu dengan panjang tetap yang ditutup boss. Run baru memakai seed acak; seed yang sama menghasilkan run yang sama. Hero memulai run dengan HP penuh, Perisai 0, koin 0, dan 1 Ramuan di inventory *(awal)*.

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

Jenis lain (event, pedagang, harta) masuk di milestone berikutnya. Selama battle belum ada (M1), kartu monster diselesaikan instan: hero kena damage sebesar `attack` monster, lalu monster dianggap kalah.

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

- Nilai stat langsung dipakai sebagai modifier. Hero baru punya nilai 0 sampai 3 per stat *(awal)*, ditentukan kelas dan latar belakang.
- Selain stat, hero punya **HP maksimum** (30 *(awal)*) dan **Perisai**.
- **Perisai** menyerap damage sebelum HP, tidak punya batas atas, dan bertahan sampai habis terserap, termasuk dari satu battle ke battle berikutnya.
- **Notasi dadu:** `NdS+M` berarti lempar N dadu bersisi S, jumlahkan, lalu tambah M. Contoh: `1d6+2`. Semua lemparan memakai RNG ber-seed dan dicatat supaya bisa dianimasikan.
- **Skill check:** `1d20 + stat` melawan angka kesulitan (DC); berhasil kalau hasilnya sama dengan atau lebih dari DC. DC mudah 8, sedang 12, sulit 16 *(awal)*. Angka 1 dan 20 tidak punya aturan khusus.

## Battle

Memilih kartu monster menampilkan pratinjau (musuh utama dan siapa yang akan menyusul), lalu battle dimulai setelah pemain mengonfirmasi.

**Urutan satu ronde:** giliran hero, lalu giliran semua musuh, lalu cek menang atau kalah. Hero selalu bergerak lebih dulu.

**Giliran hero: 2 aksi.** Aksi yang sama boleh dipakai dua kali.

| Aksi     | Efek                                                                                                   |
| -------- | ------------------------------------------------------------------------------------------------------ |
| Serang   | Damage ke satu musuh sebesar dadu senjata + Kekuatan. Senjata awal `1d6` *(awal)*.                      |
| Bertahan | Mendapat Perisai sementara sebesar 2 + Kelincahan *(awal)*, yang hilang di awal giliran hero berikutnya. |
| Item     | Memakai satu item habis pakai dari inventory. Ramuan memulihkan 8 HP *(awal)*.                          |
| Skill    | Memakai skill kelas. Tiap skill punya biaya aksi, cooldown, dan target sendiri.                         |

- **Tidak ada serangan yang meleset.** Dadu menentukan besar damage; damage minimal 1.
- **Urutan penyerapan damage:** Perisai sementara, lalu Perisai, lalu HP.
- **Niat musuh.** Aksi tiap musuh untuk giliran berikutnya selalu terlihat, lengkap dengan jenis dan angkanya. Angka aksi musuh tetap, tidak dilempar. Jenis niat: serang, serang berat (didahului satu giliran ancang-ancang), bertahan, pasang status, panggil bantuan.
- **Bala bantuan.** Monster yang bersebelahan langsung dengan kartu terpilih, di baris yang sama, masuk battle di awal ronde ke-2. Satu battle memuat paling banyak 3 musuh. Bala bantuan yang dikalahkan ikut memberi hadiah.
- **Menang:** semua musuh kalah. Hero mendapat XP, koin, dan kemungkinan drop, lalu kembali ke papan.
- **Kalah:** HP hero 0. Run berakhir.
- HP dan Perisai terbawa masuk dan keluar battle. Perisai sementara dan status hilang saat battle selesai.

### Status

| Status  | Efek                                                         | Penumpukan *(awal)*                                  |
| ------- | ------------------------------------------------------------ | ---------------------------------------------------- |
| Racun   | Kena N damage tiap akhir giliran sendiri, menembus Perisai.  | N dijumlahkan; durasi memakai yang terpanjang.       |
| Pingsan | Melewatkan giliran berikutnya.                               | Tidak menumpuk; tidak bisa dipasang dua giliran berturut-turut. |
| Lemah   | Damage keluar berkurang setengah (dibulatkan ke atas).       | Durasi dijumlahkan.                                  |
| Rentan  | Damage masuk bertambah setengah (dibulatkan ke atas).        | Durasi dijumlahkan.                                  |

Durasi status dihitung dalam giliran pemiliknya dan berkurang 1 di akhir giliran itu.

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
| Seed              | Kode yang menentukan seluruh keacakan sebuah run.                                 |

## Riwayat

- 29 November 2026: versi pertama. Empat keputusan desain di #3 ditetapkan.
- 29 November 2026: M1. Diperjelas cara kesulitan naik: tiap kartu di dek wilayah bisa punya baris pertama kemunculan.
