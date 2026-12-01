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
/** HP maksimum hero tanpa kelas (awal). Hero berkelas memakai HP kelasnya (#24). */
export const HERO_BASE_MAX_HP = 30;
/** Baris-baris pertama wilayah yang tidak boleh memuat elite (awal). */
export const ELITE_FREE_ROWS = 2;
/** Satu baris memuat paling banyak sekian kartu pedagang (awal). */
export const MAX_MERCHANTS_PER_ROW = 1;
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

/** Stat hero tanpa kelas. Hero berkelas memulai dari stat kelasnya (#24). Nilai langsung dipakai sebagai modifier. */
export const HERO_BASE_STATS = { strength: 2, agility: 1, wit: 1, charisma: 1 } as const;
/** Jumlah aksi hero tiap giliran. */
export const HERO_ACTIONS_PER_TURN = 2;
/** Dadu serang hero yang tidak memasang senjata. Senjata yang terpasang menggantinya (#22). */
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
/** Jimat (item pasif) yang boleh dibawa sekaligus (awal). Penuh berarti pemain harus memilih. */
export const RELIC_LIMIT = 4;
/** Perlengkapan yang sedang tidak dipakai, di tas (awal). Isinya tidak aktif. */
export const BAG_LIMIT = 8;
/** Durasi status tidak bisa menumpuk melebihi ini. */
export const MAX_STATUS_DURATION = 99;
/** Angka kesulitan skill check (awal): `1d20 + stat` harus sama dengan atau lebih dari ini. */
export const SKILL_CHECK_DC = { easy: 8, medium: 12, hard: 16 } as const;
/** Dadu skill check. Angka 1 dan 20 tidak punya aturan khusus. */
export const SKILL_CHECK_DICE = '1d20';

/** Bobot undian per kelangkaan, dipakai tawaran perk dan stok toko (awal). */
export const RARITY_WEIGHTS = { common: 6, rare: 3, legendary: 1 } as const;

/**
 * Slot perlengkapan hero, urut seperti aturannya menyala: tangan kanan (senjata),
 * tangan kiri (tameng), kepala (helm), badan (zirah), kaki (sepatu), dan dua
 * aksesori. Satu item terpasang per slot.
 */
export const EQUIP_SLOTS = [
  'weapon',
  'offhand',
  'head',
  'armor',
  'feet',
  'accessory1',
  'accessory2',
] as const;
export type EquipSlot = (typeof EQUIP_SLOTS)[number];
/** Jumlah skill yang dimiliki sebuah kelas (#24). */
export const CLASS_SKILL_COUNT = 4;

/** Lapis portrait hero dari yang paling belakang ke paling depan. Tiap lapis adalah gambar terpisah yang ditumpuk (#25). */
export const PORTRAIT_LAYERS = ['skin', 'face', 'outfit', 'hair', 'accessory'] as const;
export type PortraitLayer = (typeof PORTRAIT_LAYERS)[number];
/** Panjang maksimum nama hero. */
export const HERO_NAME_MAX_LENGTH = 16;
/** Nama hero kalau pemain tidak menulis apa pun. */
export const DEFAULT_HERO_NAME = 'Hero';
/** Versi skema save. Naikkan tiap bentuk `GameState` berubah, dan tambahkan migrasinya di `save.ts`. */
export const SAVE_VERSION = 6;
/** Versi skema profil (hero yang dibawa terus), terpisah dari save run. Naikkan tiap bentuk `Profile` berubah. */
export const PROFILE_VERSION = 4;
