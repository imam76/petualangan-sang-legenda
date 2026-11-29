import type { HeroStatName } from './effects';
import type { RngState } from './rng';
import type { EquipSlot, PortraitLayer } from './rules';

/**
 * - `battle`: hero sedang melawan monster; papan berhenti sampai battle selesai.
 * - `shop`: hero sedang di toko pedagang; papan berhenti sampai toko ditinggalkan.
 */
export type GamePhase = 'exploring' | 'battle' | 'shop' | 'ended';
export type RunOutcome = 'won' | 'lost';

/**
 * Satu baris papan: id kartu per kolom, dari kiri ke kanan. `null` berarti
 * kolom itu kosong (baris boss hanya terisi di kolom tengah).
 */
export type BoardRow = readonly (string | null)[];

export interface BoardState {
  /** Baris yang terlihat. Indeks 0 adalah baris terdepan, yang bisa dipilih hero. */
  readonly rows: readonly BoardRow[];
  /** Baris yang belum terlihat, urut dari yang akan ditarik berikutnya. */
  readonly deck: readonly BoardRow[];
}

/**
 * Status yang sedang menempel pada hero atau musuh (definisinya ada di
 * `ContentDb.statuses`).
 */
export interface ActiveStatus {
  readonly id: string;
  /** Kekuatan status; menumpuk sesuai `StatusDef.stacking` (misalnya racun). Selalu 1 atau lebih. */
  readonly potency: number;
  /** Sisa giliran pemilik status; berkurang 1 di akhir tiap gilirannya, dan status lepas saat habis. */
  readonly duration: number;
}

/** Nilai keempat stat hero. */
export type HeroStats = { readonly [K in HeroStatName]: number };

/** Equipment yang sedang dipasang; `null` berarti slotnya kosong. */
export type Equipment = { readonly [K in EquipSlot]: string | null };

/** Pilihan pada tiap lapis portrait hero: id `PortraitPartDef`. */
export type Portrait = { readonly [K in PortraitLayer]: string };

export interface HeroState {
  /** Nama yang dipilih pemain di layar buat hero. */
  readonly name: string;
  /** Kelas dan latar belakang hero; `null` untuk hero tanpa kelas (test dan simulasi lama). */
  readonly classId: string | null;
  readonly backgroundId: string | null;
  /** Tampilan portrait; `null` kalau belum dipilih. */
  readonly portrait: Portrait | null;
  readonly hp: number;
  readonly maxHp: number;
  /** Poin yang menyerap damage sebelum HP. */
  readonly shield: number;
  readonly coins: number;
  /** Total pengalaman run ini. Level mengikuti `ProgressionDef.xpToLevel`. */
  readonly xp: number;
  /** Mulai dari 1. */
  readonly level: number;
  /** Naik level yang perknya belum dipilih (termasuk yang sedang ditawarkan). */
  readonly perkPoints: number;
  /** Id perk yang sudah dipilih, urut dari yang pertama. Aturan perk ikut aktif selama dimiliki. */
  readonly perks: readonly string[];
  /** Kolom papan yang ditempati hero. */
  readonly column: number;
  /** Stat dasar; tambahan dari item terpasang dan perk dihitung terpisah (`heroStat` di `hero.ts`). */
  readonly stats: HeroStats;
  /** Id jimat (item pasif) yang dibawa, urut dari yang pertama didapat; paling banyak `RELIC_LIMIT`. Selalu aktif. */
  readonly items: readonly string[];
  /** Senjata, zirah, dan aksesori yang terpasang. Hanya yang terpasang yang aktif. */
  readonly equipment: Equipment;
  /** Equipment cadangan (paling banyak `BAG_LIMIT`), urut dari yang pertama didapat. Tidak aktif. */
  readonly bag: readonly string[];
  /** Item habis pakai di inventory (paling banyak `INVENTORY_LIMIT`), urut dari yang pertama didapat. */
  readonly consumables: readonly string[];
  /** Id skill dasar hero (dari kelas); skill dari item dan perk ditambahkan saat dihitung. */
  readonly skills: readonly string[];
  /** Status yang menempel, urut dari yang pertama terpasang. */
  readonly statuses: readonly ActiveStatus[];
}

/**
 * Siapa yang dimaksud: hero, atau musuh di battle yang sedang berjalan.
 * `slot` musuh sama dengan kolom papan tempat kartunya, jadi tetap dan unik
 * selama battle walau musuh lain sudah kalah.
 */
export type CombatantRef =
  | { readonly side: 'hero' }
  | { readonly side: 'enemy'; readonly slot: number };

/**
 * Aksi musuh untuk giliran berikutnya, dengan angka yang sudah pasti (aksi
 * musuh tidak dilempar). Yang tampil ke pemain adalah angka ini, disesuaikan
 * status yang menempel (`intentDamage` di `intent.ts`).
 */
export type Intent =
  | { readonly kind: 'attack'; readonly damage: number }
  | { readonly kind: 'heavyAttack'; readonly damage: number }
  /** Ancang-ancang: tidak berbuat apa-apa, dan giliran berikutnya pasti `heavyAttack` dengan damage yang sama. */
  | { readonly kind: 'windup'; readonly damage: number }
  | { readonly kind: 'defend'; readonly shield: number }
  | {
      readonly kind: 'applyStatus';
      readonly status: string;
      readonly potency: number;
      readonly duration: number;
    }
  | { readonly kind: 'summon'; readonly monsterId: string };

export interface EnemyState {
  /** Kolom papan tempat kartu monster ini; juga id target. */
  readonly slot: number;
  readonly monsterId: string;
  readonly hp: number;
  readonly maxHp: number;
  /** Perisai dari aksi bertahan; hilang di awal giliran musuh ini berikutnya. */
  readonly shield: number;
  readonly statuses: readonly ActiveStatus[];
  /** Aksi untuk giliran berikutnya. */
  readonly intent: Intent;
  /** Pola yang sedang dipakai (indeks di `MonsterDef.patterns`) dan langkah berikutnya di dalamnya. */
  readonly patternIndex: number;
  readonly step: number;
}

/** Monster tetangga yang menunggu untuk ikut battle di ronde ke-2. */
export interface PendingEnemy {
  readonly slot: number;
  readonly monsterId: string;
}

export interface BattleState {
  /** Kolom kartu monster yang dipilih; hero pindah ke sini setelah menang. */
  readonly column: number;
  /** Ronde sekarang, mulai dari 1. */
  readonly round: number;
  /** Sisa aksi hero di giliran ini. Selalu 1 atau lebih saat menunggu pemain. */
  readonly actionsLeft: number;
  /** Perisai sementara dari Bertahan; hilang di awal giliran hero berikutnya. */
  readonly tempShield: number;
  /** Sisa giliran sebelum skill bisa dipakai lagi; hanya memuat skill yang masih cooldown. */
  readonly cooldowns: Readonly<Record<string, number>>;
  /** Musuh yang sedang bertarung, urut menurut `slot`. */
  readonly enemies: readonly EnemyState[];
  /** Bala bantuan yang belum masuk. */
  readonly reinforcements: readonly PendingEnemy[];
}

/** Satu item yang dijual toko. Harganya dihitung saat dilihat (potongan Karisma bisa berubah). */
export interface ShopStockItem {
  readonly itemId: string;
  readonly sold: boolean;
}

/** Toko yang sedang dibuka (`phase` `shop`). Stoknya ditetapkan saat toko dibuka dan tidak berubah. */
export interface ShopState {
  /** Kolom kartu pedagang; hero pindah ke sini saat toko ditinggalkan. */
  readonly column: number;
  readonly stock: readonly ShopStockItem[];
}

/** Catatan untuk ringkasan di layar hasil. */
export interface RunStats {
  readonly cardsTaken: number;
  readonly monstersDefeated: number;
}

/**
 * Seluruh keadaan satu run. Aturannya:
 * - hanya data polos yang aman untuk JSON (tanpa class, Map, Set, Date, atau undefined);
 * - tidak pernah diubah langsung; semua perubahan lewat `applyAction`.
 */
export interface GameState {
  /** Seed run, disimpan supaya bisa ditampilkan dan run bisa diulang. */
  readonly seed: string;
  readonly rng: RngState;
  readonly phase: GamePhase;
  /** Terisi saat `phase` sudah `ended`. */
  readonly outcome: RunOutcome | null;
  /** Id wilayah yang sedang dijelajahi. */
  readonly regionId: string;
  /** Jumlah baris yang sudah dilewati di wilayah ini. */
  readonly depth: number;
  readonly hero: HeroState;
  readonly board: BoardState;
  /** Terisi selama `phase` adalah `battle`, dan hanya saat itu. */
  readonly battle: BattleState | null;
  /** Terisi selama `phase` adalah `shop`, dan hanya saat itu. */
  readonly shop: ShopState | null;
  /**
   * Perk yang sedang ditawarkan sesudah naik level. Selama terisi, satu-satunya
   * action yang sah adalah memilih salah satunya.
   */
  readonly perkOffer: readonly string[] | null;
  readonly stats: RunStats;
}
