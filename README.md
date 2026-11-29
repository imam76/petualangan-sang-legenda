# Petualangan Sang Legenda

Card dungeon crawler 2D. Pemain memilih kartu di papan untuk maju, monster memicu battle turn-based pendek, dan kartu event membawa cerita bercabang. Dibangun dengan Bun, Vite, TypeScript, dan PixiJS.

Rencana kerja ada di [`issues/`](issues/README.md).

## Menjalankan

Butuh [Bun](https://bun.sh) versi 1.4 atau lebih baru.

```sh
bun install
bun run dev
```

Lalu buka http://localhost:5173.

Tiap run memakai seed acak yang tampil di layar. Untuk mengulang atau membagikan run tertentu, buka dengan seed-nya di alamat, misalnya `http://localhost:5173/?seed=K7Q2M9XB`.

Supaya orang lain di jaringan yang sama bisa ikut mencoba dari perangkatnya, jalankan `bun run dev --host` dan bagikan alamat "Network" yang tampil.

## Perintah

| Perintah            | Kegunaan                                        |
| ------------------- | ----------------------------------------------- |
| `bun run dev`       | Server pengembangan dengan muat ulang otomatis. |
| `bun run build`     | Build produksi ke `dist/`.                      |
| `bun run preview`   | Menjalankan hasil build secara lokal.           |
| `bun test`          | Semua test.                                     |
| `bun run lint`      | Lint dan cek format (Biome).                    |
| `bun run format`    | Memperbaiki format dan lint yang bisa otomatis. |
| `bun run typecheck` | Pemeriksaan tipe TypeScript.                    |
| `bun run sim [n]`   | Simulasi bot untuk menyetel tempo battle (n run, bawaan 500). |

## Struktur

| Folder        | Isi                                                                                     |
| ------------- | --------------------------------------------------------------------------------------- |
| `src/core`    | Aturan game sebagai logika murni: state, action, RNG ber-seed, skema dan validasi data. |
| `src/data`    | Konten: kartu, monster, item, skill, wilayah.                                           |
| `src/render`  | Tampilan PixiJS: scene, skala layar, pemuat aset.                                       |
| `src/platform` | Penyimpanan milik platform (browser: localStorage). Electron dan Android menyusul di M9. |
| `src/net`     | Jaringan untuk co-op (diisi di M6).                                                     |
| `tests`       | Test lintas-lapisan, termasuk pemeriksa aturan lapisan.                                 |
| `public`      | Aset statis (gambar, audio).                                                            |
| `docs`        | Dokumen desain dan catatan lisensi aset.                                                |

## Aturan lapisan

- `src/core` hanya boleh mengimpor dari `src/core`: tanpa Pixi, DOM, atau paket lain.
- `src/data` hanya boleh mengimpor dari `src/data` dan `src/core`.
- Di kedua folder itu, `Math.random`, `Date.now`, dan sejenisnya dilarang. Semua keacakan lewat RNG ber-seed di `src/core/rng.ts`, supaya run bisa diulang persis.
- State game hanya berubah lewat `applyAction(state, action)`. Tampilan membaca state dan event, lalu mengirim action; tidak pernah mengubah state langsung.

Aturan ini diperiksa otomatis oleh `tests/architecture.test.ts` dan `tsconfig.core.json`.

## Menambah konten

Tambahkan entri di file yang sesuai di `src/data`: `monsters.ts`, `cards.ts`, `items.ts`, `perks.ts`, `skills.ts`, `statuses.ts`, `regions.ts`, dan `classes.ts` (kelas, latar belakang, bagian portrait). Menambah kelas, perk, atau item tidak butuh perubahan kode. Angka kurva level dan aturan toko ada di `progression.ts`. Data divalidasi saat game dimulai dan saat `bun test`: id ganda, rujukan ke id yang tidak ada, dan angka di luar batas akan dilaporkan beserta entri yang bermasalah.

## Simpan otomatis

Run disimpan otomatis ke localStorage setelah tiap action, dan tombol Lanjutkan di layar judul memuatnya. Mengubah bentuk state run berarti menaikkan `SAVE_VERSION` di `src/core/rules.ts` dan menambah satu migrasi di `src/core/save.ts`.
