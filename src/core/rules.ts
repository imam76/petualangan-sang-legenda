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
/**
 * Batas rantai efek (awal): efek yang memicu trigger yang memicu efek lagi
 * dihentikan setelah sekian lapis, supaya aturan yang saling memicu tidak
 * berputar tanpa henti. Lapis pertama (kejadian dari aturan game) bernomor 0.
 */
export const EFFECT_CHAIN_LIMIT = 8;
/** Potensi status tidak bisa menumpuk melebihi ini. */
export const MAX_STATUS_POTENCY = 99;

/** Stat hero baru sebelum kelas dan latar belakang ada (#24, #25). Nilai langsung dipakai sebagai modifier. */
export const HERO_BASE_STATS = { strength: 2, agility: 1, wit: 1, charisma: 1 } as const;
/** Jumlah aksi hero tiap giliran. */
export const HERO_ACTIONS_PER_TURN = 2;
/** Dadu senjata awal; menunggu sistem equipment (#22). */
export const HERO_WEAPON_DICE = '1d6';
/** Kata khusus pada notasi dadu efek yang berarti "dadu senjata hero". */
export const WEAPON_DICE = 'weapon';
/** Perisai sementara dari Bertahan: nilai ini ditambah Kelincahan (awal). */
export const DEFEND_BASE_SHIELD = 2;
/** Damage dari serangan tidak pernah di bawah ini: tidak ada serangan yang meleset total. */
export const MIN_ATTACK_DAMAGE = 1;
/** Satu battle memuat paling banyak sekian musuh, sama dengan jumlah kolom papan. */
export const MAX_ENEMIES = 3;
/** Ronde tempat bala bantuan masuk battle. */
export const REINFORCEMENT_ROUND = 2;
/** Item habis pakai yang boleh dibawa hero (awal). */
export const INVENTORY_LIMIT = 3;
/** Durasi status tidak bisa menumpuk melebihi ini. */
export const MAX_STATUS_DURATION = 99;
/** Angka kesulitan skill check (awal): `1d20 + stat` harus sama dengan atau lebih dari ini. */
export const SKILL_CHECK_DC = { easy: 8, medium: 12, hard: 16 } as const;
/** Dadu skill check. Angka 1 dan 20 tidak punya aturan khusus. */
export const SKILL_CHECK_DICE = '1d20';
