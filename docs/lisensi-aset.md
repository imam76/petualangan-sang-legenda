# Lisensi aset

Setiap aset yang masuk ke game dicatat di sini: sumber, pembuat, dan lisensinya.

## Nama berkas

Aset milik proyek ada di `public/assets/<jenis>/<nama>.<ekstensi>`. Nama ditulis huruf kecil, kata dipisah tanda hubung, dalam bahasa Indonesia. Aliasnya di kode sama dengan path tanpa ekstensi (`latar/hutan-luar-siang`), lewat `own()` di `src/render/assets.ts`.

| Jenis | Isi | Contoh |
| --- | --- | --- |
| `latar/` | Gambar latar penuh: `<tempat>-<suasana>` | `hutan-luar-senja.png`, `rumah-nenek-gia-malam.png` |
| `tokoh/` | Tokoh berlatar transparan, hasil `scripts/hapus-latar.ts` | `nenek-gia.png` |
| `ikon/` | Ikon kecil | `koin.png`, `kelopak-bunga.svg` |
| `ui/` | Bingkai dan hiasan antarmuka | `bingkai-potret-dialog.svg` |
| `audio/` | Suara | `klik.wav` |

Gambar mentah yang masih perlu diolah (misalnya tokoh berlatar polos) disimpan di `aset-mentah/<jenis>/` dengan nama yang sama dengan hasilnya, di luar `public/` supaya tidak ikut dimuat game. Folder paket pihak ketiga (`ui/Cozy Free/`, `ui/COZY WORLD UI PREMIUM PACK/`) dibiarkan dengan nama aslinya.

## Daftar aset

| Aset                             | Sumber                                             | Lisensi                  | Catatan                                   |
| -------------------------------- | -------------------------------------------------- | ------------------------ | ----------------------------------------- |
| Huruf Alegreya (400, 700)        | Paket npm `@fontsource/alegreya` (Huerta Tipográfica) | SIL Open Font License 1.1 | Huruf sementara sampai arah visual (#31). |
| `public/assets/ui/lambang.svg`   | Dibuat untuk proyek ini                            | Milik proyek             | Placeholder.                              |
| `public/assets/audio/klik.wav`   | Dibuat untuk proyek ini (nada sintetis)            | Milik proyek             | Placeholder.                              |
| `public/assets/latar/hutan-luar-siang.png` | Dari pemilik proyek (30 Nov 2026)        | Belum dicatat            | Latar papan Hutan Luar.                   |
| `public/assets/latar/hutan-luar-senja.png`, `hutan-luar-malam.png` | Dari pemilik proyek (1 Des 2026) | Belum dicatat | Latar papan Hutan Luar saat babak Senja dan Malam. |
| `public/assets/latar/rumah-nenek-gia-malam.png` | Dari pemilik proyek (2 Des 2026)    | Belum dicatat            | Latar adegan percakapan Rumah Nenek. |
| `aset-mentah/tokoh/petualang-pemula.png` | Dari pemilik proyek (30 Nov 2026)          | Belum dicatat            | Hero berlatar hijau polos; contoh potret hero untuk semua pilihan tampilan, sampai gambar per lapis ada (#52). |
| `aset-mentah/tokoh/nenek-gia.png` | Dari pemilik proyek (1 Des 2026)                  | Belum dicatat            | Nenek berlatar oranye polos. |
| `public/assets/tokoh/`           | Turunan dua gambar di atas, latarnya dibuang dengan `scripts/hapus-latar.ts` (2 Des 2026) | Mengikuti gambar asalnya | Potret hero di semua tempat; Nenek di adegan percakapan. |
| `public/assets/ui/bingkai-potret-dialog.svg` | Dari pemilik proyek (2 Des 2026) | Belum dicatat | Bingkai potret hero di adegan percakapan. |
| `public/assets/ui/bingkai-dialog-box.svg` | Dari pemilik proyek (2 Des 2026) | Belum dicatat | Kotak dialog dengan plakat nama, di adegan percakapan. |
| `public/assets/ui/bingkai-dialog-box-tanpa-plakat.svg` | Turunan berkas di atas: bagian "PLAKAT NAMA" dibuang (2 Des 2026) | Mengikuti berkas asalnya | Kotak dialog untuk baris narasi. Kalau berkas asalnya diganti, buat ulang dengan memotong bagian setelah komentar `PLAKAT NAMA`. |
| `public/assets/ikon/kelopak-bunga.svg` | Dari pemilik proyek (2 Des 2026) | Belum dicatat | Belum dipakai: plakat nama di kotak dialog sudah punya bintang sendiri. |
| `public/assets/ikon/koin.png`    | Dari pemilik proyek (1 Des 2026)                   | Belum dicatat            | Ikon koin di HUD papan dan panel hero battle. |
| `public/assets/ui/Cozy Free/`    | Paket "Cozy Fantasy RPG UI - Free Sample", ZSSGameLab (zssgamelab.com) | Belum pasti: README paket menyebut teks lisensi final masih menunggu konfirmasi | Dipakai: tombol utama/kedua (4 keadaan), panah kiri/kanan, bingkai batang perkamen, bingkai slot bulat, ikon ikat herba. Pastikan lisensinya sebelum rilis (#62). |
| `public/assets/ui/COZY WORLD UI PREMIUM PACK/` | Paket "Cozy World UI Assets", ursula2085 (ursula2085.itch.io/cozy-world-ui-assets), dari pemilik proyek (1 Des 2026) | Belum pasti: `License.txt` di paket kosong | Dipakai: tujuh ikon bahan di `Icons objects/a` dan `b` (ranting, rumput, kayu, jamur, batu, tanaman obat, telur; #69), dipetakan di `MATERIAL_ICONS` (`src/render/theme.ts`); ikon 29 item di `Icons objects/b`, `c`, dan `Others/lamp_01` (Lentera Tua), termasuk tameng, helm, dan sepatu, dipetakan di `ITEM_ICONS`; ikon tas (`c/icon_backpack`) dan hati (`d/icon_heart`) di panel tas. Ikon obrolan (`Icons system/a system brown/icon_system_chat_brown`), main (`Icons system/b system beige/icon_system_play_beige`), dan pedang besi (`c/icon_sword_iron`) di adegan percakapan. Enam item belum punya ikon di paket (Cincin Tenaga, Gelang Perak, Taring Serigala, Cincin Serakah, Topeng Darah, Cincin Nenek) dan memakai cincin gambaran kode sebagai pengganti. Pastikan lisensinya sebelum rilis (#62). |
