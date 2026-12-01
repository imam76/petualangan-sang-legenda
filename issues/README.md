# Petualangan Sang Legenda: daftar issue

Rencana kerja dari setup sampai rilis 1.0: 78 issue dalam 11 milestone, diurutkan sesuai urutan pengerjaan yang disarankan.

Konsep singkat: card dungeon crawler 2D. Pemain memilih kartu di papan untuk maju, monster memicu battle turn-based pendek (aksi + dadu), kartu event membawa cerita bercabang, dan seluruh run bisa dimainkan co-op online berdua. Stack: Bun, Vite, TypeScript, PixiJS; rilis ke web, desktop (Electron), dan Android (Capacitor).

## Cara pakai

- Satu issue satu file. Nomor di nama file sama dengan rujukan `#N` di dalam issue lain.
- Saat mengerjakan, ubah `status` di kepala file (`todo`, `doing`, `done`) dan centang barisnya di daftar ini.
- Issue #19, #38, #44 adalah titik keputusan: hasil playtest menentukan lanjut ke milestone berikutnya atau memperbaiki dulu.

## M0: Fondasi

Proyek berdiri; arsitektur inti dan aturan dasar ditetapkan.

- [x] [#1 Setup proyek: Bun + Vite + TypeScript + PixiJS](001-setup-proyek-bun-vite-typescript-pixijs.md) `infra`
- [x] [#2 Arsitektur state game: logika murni, action, RNG ber-seed](002-arsitektur-state-game-logika-murni-action-rng-be.md) `core`
- [x] [#3 Tulis aturan inti (GDD ringkas) dan putuskan pertanyaan desain terbuka](003-tulis-aturan-inti-gdd-ringkas-dan-putuskan-perta.md) `desain`
- [x] [#4 Skema data konten: kartu, monster, item, skill](004-skema-data-konten-kartu-monster-item-skill.md) `core` `konten`
- [x] [#5 Fondasi render: scene manager, skala layar, pemuat aset](005-fondasi-render-scene-manager-skala-layar-pemuat.md) `ui`
- [x] [#6 CI: lint, typecheck, dan test otomatis](006-ci-lint-typecheck-dan-test-otomatis.md) `infra`

## M1: Prototipe Papan

Satu wilayah bisa dimainkan di papan kartu; monster masih diselesaikan instan.

- [x] [#7 Logika papan 3x3: pilih kartu, maju, tarik baris baru](007-logika-papan-3x3-pilih-kartu-maju-tarik-baris-ba.md) `papan` `core`
- [x] [#8 Kartu dasar: monster, potion, perisai, koin](008-kartu-dasar-monster-potion-perisai-koin.md) `papan` `core`
- [x] [#9 Dek wilayah dan generator baris](009-dek-wilayah-dan-generator-baris.md) `papan` `core`
- [x] [#10 Tampilan papan, kartu, dan HUD](010-tampilan-papan-kartu-dan-hud.md) `papan` `ui`
- [x] [#11 Alur run: dari layar judul sampai layar hasil](011-alur-run-dari-layar-judul-sampai-layar-hasil.md) `ui` `core`
- [x] [#66 Kartu hero di papan dan seret-lepas (drag and drop)](066-kartu-hero-di-papan-dan-seret-lepas.md) `papan` `ui`

## M2: Battle Mode

Monster memicu battle turn-based pendek, lalu inti game diuji keseruannya.

- [x] [#12 Sistem efek dan trigger generik](012-sistem-efek-dan-trigger-generik.md) `core`
- [x] [#13 Stat hero dan sistem dadu](013-stat-hero-dan-sistem-dadu.md) `core` `battle`
- [x] [#14 Inti battle: giliran, 2 aksi, serang, bertahan, item](014-inti-battle-giliran-2-aksi-serang-bertahan-item.md) `battle` `core`
- [x] [#15 Niat musuh dan pola perilaku berbasis data](015-niat-musuh-dan-pola-perilaku-berbasis-data.md) `battle` `core`
- [x] [#16 Skill hero dan status effect](016-skill-hero-dan-status-effect.md) `battle` `core`
- [x] [#17 Bala bantuan: monster tetangga ikut battle](017-bala-bantuan-monster-tetangga-ikut-battle.md) `battle` `papan`
- [ ] [#18 UI battle](018-ui-battle.md) `battle` `ui`
- [ ] [#19 Playtest inti (papan + battle) dan setel tempo](019-playtest-inti-papan-battle-dan-setel-tempo.md) `playtest`

## M3: Progresi dan Build

Level, perk, item, kelas, kustomisasi hero, dan save.

- [x] [#20 XP, level, dan pilihan perk](020-xp-level-dan-pilihan-perk.md) `progresi` `core`
- [x] [#21 Lewati cepat monster lemah](021-lewati-cepat-monster-lemah.md) `battle` `papan`
- [x] [#22 Item pasif dan equipment](022-item-pasif-dan-equipment.md) `progresi` `core`
- [x] [#23 Kartu pedagang](023-kartu-pedagang.md) `progresi` `papan`
- [x] [#24 Kerangka kelas dan kelas pertama](024-kerangka-kelas-dan-kelas-pertama.md) `progresi` `konten`
- [x] [#25 Kustomisasi hero: latar belakang dan portrait berlapis](025-kustomisasi-hero-latar-belakang-dan-portrait-ber.md) `progresi` `ui` `art`
- [x] [#26 Simpan dan lanjutkan run](026-simpan-dan-lanjutkan-run.md) `core` `infra`

## M4: Cerita dan Event

Kartu event bercabang dengan skill check dan konsekuensi.

- [x] [#27 Kerangka dunia dan cerita utama](027-kerangka-dunia-dan-cerita-utama.md) `cerita` `desain`
- [x] [#28 Integrasi Ink untuk kartu event](028-integrasi-ink-untuk-kartu-event.md) `cerita` `core`
- [ ] [#29 UI kartu event: pilihan dan skill check dadu](029-ui-kartu-event-pilihan-dan-skill-check-dadu.md) `cerita` `ui`
- [ ] [#30 Flag cerita dan konsekuensi](030-flag-cerita-dan-konsekuensi.md) `cerita` `core`

## M4.5: Desa dan Ekspedisi

Desa menjadi markas di antara run; hero tumbuh dari run ke run, mencari bahan di Hutan Luar, dan memilih lanjut atau pulang (`docs/gdd.md`, Desa dan ekspedisi). #76 dan #77 menunggu keputusan desain.

- [x] [#67 Profil hero yang dibawa terus, dan kalah membuang hasil run](067-profil-hero-yang-dibawa-terus.md) `progresi` `core` `infra`
- [x] [#68 Desa minimal: berangkat dari desa dan pulang ke desa](068-desa-minimal.md) `ui` `progresi`
- [x] [#78 Quest sebagai data: berurutan, muncul dengan peluang, selesai sekali](078-quest-tidak-terikat-wilayah.md) `cerita` `core` `papan`
- [ ] [#69 Hutan Luar: kartu bahan, dek, dan ikon](069-hutan-luar-kartu-bahan.md) `konten` `papan` `art`
- [ ] [#70 Akhir wilayah: lanjut ke Hutan Dalam atau pulang](070-akhir-wilayah-lanjut-atau-pulang.md) `papan` `core` `ui`
- [ ] [#71 Buruan: skill check melawan stat buruan](071-buruan-skill-check.md) `papan` `core` `konten`
- [ ] [#72 Kelangkaan empat tingkat](072-kelangkaan-empat-tingkat.md) `progresi` `konten` `ui`
- [ ] [#73 Level wajar per wilayah dan batas XP](073-level-wajar-dan-batas-xp.md) `progresi` `core`
- [ ] [#74 Syarat level untuk equipment dan jimat](074-syarat-level-equipment-dan-jimat.md) `progresi` `core` `ui`
- [ ] [#75 Gudang: simpan dan ambil barang](075-gudang-simpan-dan-ambil-barang.md) `progresi` `ui`
- [ ] [#76 Toko desa (menunggu keputusan)](076-toko-desa.md) `desain` `progresi`
- [ ] [#77 Pengrajin (menunggu keputusan)](077-pengrajin.md) `desain` `progresi`

## M5: Vertical Slice (Wilayah 1)

Wilayah 1 lengkap dengan art dan audio, diuji pemain luar.

- [ ] [#31 Arah visual dan art wilayah 1](031-arah-visual-dan-art-wilayah-1.md) `art`
- [ ] [#32 Monster wilayah 1: 6 monster dan 1 elite](032-monster-wilayah-1-6-monster-dan-1-elite.md) `konten` `battle`
- [ ] [#33 Boss wilayah 1 (multi-fase)](033-boss-wilayah-1-multi-fase.md) `konten` `battle`
- [ ] [#34 Kartu papan, item, dan perk wilayah 1](034-kartu-papan-item-dan-perk-wilayah-1.md) `konten`
- [ ] [#35 Kartu event wilayah 1 (8 sampai 10 event)](035-kartu-event-wilayah-1-8-sampai-10-event.md) `konten` `cerita`
- [ ] [#36 Sistem audio, SFX inti, dan musik wilayah 1](036-sistem-audio-sfx-inti-dan-musik-wilayah-1.md) `audio`
- [ ] [#37 Simulator headless untuk balancing](037-simulator-headless-untuk-balancing.md) `core` `infra`
- [ ] [#38 Playtest vertical slice dengan pemain luar](038-playtest-vertical-slice-dengan-pemain-luar.md) `playtest`

## M6: Co-op Online

Dua pemain bermain bersama lewat kode undangan.

- [ ] [#39 Aturan co-op 2 pemain (desain)](039-aturan-co-op-2-pemain-desain.md) `coop` `desain`
- [ ] [#40 Dukungan 2 hero di core dan mode satu perangkat](040-dukungan-2-hero-di-core-dan-mode-satu-perangkat.md) `coop` `core`
- [ ] [#41 Netcode: host-authoritative dan sinkronisasi action](041-netcode-host-authoritative-dan-sinkronisasi-acti.md) `coop` `infra`
- [ ] [#42 Server relay (Bun WebSocket) dan lobi kode undangan](042-server-relay-bun-websocket-dan-lobi-kode-undanga.md) `coop` `infra` `ui`
- [ ] [#43 Putus-sambung dan simpan run co-op](043-putus-sambung-dan-simpan-run-co-op.md) `coop`
- [ ] [#44 Playtest co-op lintas jaringan](044-playtest-co-op-lintas-jaringan.md) `coop` `playtest`

## M7: Konten Penuh

Tiga wilayah, tiga kelas, akhir cerita bercabang, dan meta-progression.

- [ ] [#45 Peta bercabang antar-wilayah](045-peta-bercabang-antar-wilayah.md) `papan` `core` `ui`
- [ ] [#46 Wilayah 2: dek, monster, boss, event](046-wilayah-2-dek-monster-boss-event.md) `konten`
- [ ] [#47 Wilayah 3, boss akhir, dan akhir cerita bercabang](047-wilayah-3-boss-akhir-dan-akhir-cerita-bercabang.md) `konten` `cerita`
- [ ] [#48 Kelas hero 2 dan 3](048-kelas-hero-2-dan-3.md) `konten` `progresi`
- [ ] [#49 Meta-progression: unlock antar-run dan koleksi](049-meta-progression-unlock-antar-run-dan-koleksi.md) `progresi`
- [ ] [#50 Balancing menyeluruh](050-balancing-menyeluruh.md) `playtest` `konten`

## M8: Polish

Juice, art dan audio final, tutorial, aksesibilitas, lokalisasi, dan performa.

- [ ] [#51 Juice: animasi kartu, efek serangan, transisi](051-juice-animasi-kartu-efek-serangan-transisi.md) `ui`
- [ ] [#52 Art final: ganti semua placeholder](052-art-final-ganti-semua-placeholder.md) `art`
- [ ] [#53 Audio lengkap: musik tiap wilayah dan seluruh SFX](053-audio-lengkap-musik-tiap-wilayah-dan-seluruh-sfx.md) `audio`
- [ ] [#54 Tutorial dan kamus istilah](054-tutorial-dan-kamus-istilah.md) `ui`
- [ ] [#55 Pengaturan dan aksesibilitas](055-pengaturan-dan-aksesibilitas.md) `ui`
- [ ] [#56 Lokalisasi Indonesia dan Inggris](056-lokalisasi-indonesia-dan-inggris.md) `ui` `cerita`
- [ ] [#57 Performa dan waktu muat](057-performa-dan-waktu-muat.md) `infra`

## M9: Rilis 1.0

Build web, desktop, dan Android, lalu QA, legal, dan rilis.

- [ ] [#58 Build web dan hosting](058-build-web-dan-hosting.md) `rilis`
- [ ] [#59 Build desktop (Electron)](059-build-desktop-electron.md) `rilis`
- [ ] [#60 Build Android (Capacitor)](060-build-android-capacitor.md) `rilis`
- [ ] [#61 Integrasi Steam (opsional)](061-integrasi-steam-opsional.md) `rilis`
- [ ] [#62 Legal, lisensi aset, dan kredit](062-legal-lisensi-aset-dan-kredit.md) `rilis`
- [ ] [#63 Halaman toko, trailer, dan screenshot](063-halaman-toko-trailer-dan-screenshot.md) `rilis`
- [ ] [#64 QA rilis dan perbaikan bug-blocker](064-qa-rilis-dan-perbaikan-bug-blocker.md) `rilis` `playtest`
- [ ] [#65 Rilis 1.0 dan rencana pasca-rilis](065-rilis-1-0-dan-rencana-pasca-rilis.md) `rilis`
