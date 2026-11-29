/**
 * Angka aturan dasar dari docs/gdd.md. Yang bertanda "(awal)" di GDD disetel
 * lewat playtest; ubah di sini dan catat di riwayat GDD.
 */

/** Jumlah kolom papan. */
export const BOARD_COLUMNS = 3;
/** Jumlah baris papan yang terlihat. */
export const VISIBLE_ROWS = 3;
/** Kolom hero di awal wilayah, dan kolom kartu boss. Keduanya kolom tengah. */
export const CENTER_COLUMN = 1;
/** HP maksimum hero baru (awal). Nantinya ditentukan kelas (#24). */
export const HERO_BASE_MAX_HP = 30;
/** Baris-baris pertama wilayah yang tidak boleh memuat elite (awal). */
export const ELITE_FREE_ROWS = 2;
/** Tiap sekian baris berurutan harus memuat minimal satu kartu potion (awal). */
export const POTION_WINDOW = 4;
