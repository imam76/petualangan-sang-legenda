import type { CardKind } from './content';
import type { CombatantRef } from './state';

/**
 * Bentuk data untuk semua aturan "saat X terjadi, lakukan Y". Status, item,
 * perk, dan skill hanya menulis daftar `Rule`; yang menjalankannya satu mesin
 * (`effect-runner.ts`). File ini hanya berisi tipe dan daftar nilai sah, jadi
 * aman diimpor dari mana saja di core.
 */

/** Empat stat hero (GDD). Nilainya langsung dipakai sebagai modifier. */
export const HERO_STAT_NAMES = ['strength', 'agility', 'wit', 'charisma'] as const;
export type HeroStatName = (typeof HERO_STAT_NAMES)[number];

/**
 * Banyaknya efek:
 * - angka tetap;
 * - kelipatan potensi status pemegangnya (`{ perPotency: 1 }` pada racun berpotensi 3 berarti 3);
 * - lemparan dadu ditambah stat hero, misalnya `{ dice: '1d6', stat: 'strength' }`. Notasi
 *   `weapon` berarti dadu senjata hero. Dadu dilempar lewat RNG ber-seed dan dicatat sebagai event;
 * - angka tetap ditambah stat hero, misalnya `{ flat: 2, stat: 'agility' }` untuk Bertahan.
 *
 * Stat hanya dihitung kalau pelakunya hero; pelaku musuh dianggap bernilai 0.
 */
export type Amount =
  | number
  | { readonly perPotency: number }
  | { readonly dice: string; readonly stat?: HeroStatName }
  | { readonly flat: number; readonly stat: HeroStatName };

/** Stat yang bisa diubah efek: HP maksimum dan empat stat hero. */
export const STAT_NAMES = ['maxHp', ...HERO_STAT_NAMES] as const;
export type StatName = (typeof STAT_NAMES)[number];

/**
 * Siapa yang kena sebuah efek, dilihat dari pemilik atau pelaku efek:
 * - `self`: pemilik sendiri (bawaan);
 * - `foe`: lawan yang dipilih (musuh yang ditarget hero, atau hero kalau pemiliknya musuh);
 * - `allFoes`: semua lawan (semua musuh yang hadir, atau hero).
 */
export const EFFECT_TARGETS = ['self', 'foe', 'allFoes'] as const;
export type EffectTarget = (typeof EFFECT_TARGETS)[number];

export const EFFECT_TYPES = [
  'damage',
  'heal',
  'gainShield',
  'gainTempShield',
  'gainCoins',
  'modifyStat',
  'applyStatus',
  'removeStatus',
  'giveItem',
  'gainXp',
] as const;

/**
 * Yang bisa terjadi akibat sebuah aturan, skill, atau item pakai. `target`
 * menentukan siapa yang kena; efek yang hanya masuk akal untuk hero (koin, item,
 * stat) selalu mengenai hero.
 */
export type Effect =
  | {
      readonly type: 'damage';
      readonly amount: Amount;
      readonly target?: EffectTarget;
      /** `true` membuat damage menembus Perisai, seperti racun. */
      readonly pierceShield?: boolean;
      /**
       * `true` untuk damage dari serangan: dipengaruhi Lemah dan Rentan, tidak
       * pernah di bawah 1, dan memicu "saat menyerang" kalau pelakunya hero.
       * Damage tanpa ini (racun, duri) tidak dipengaruhi status.
       */
      readonly attack?: boolean;
    }
  | { readonly type: 'heal'; readonly amount: Amount; readonly target?: EffectTarget }
  | {
      /** Perisai tetap. Pada musuh, Perisai selalu sementara dan hilang di awal giliran musuh itu. */
      readonly type: 'gainShield';
      readonly amount: Amount;
      readonly target?: EffectTarget;
    }
  | {
      /** Perisai sementara hero: hilang di awal giliran hero berikutnya. Pada musuh sama dengan `gainShield`. */
      readonly type: 'gainTempShield';
      readonly amount: Amount;
      readonly target?: EffectTarget;
    }
  | { readonly type: 'gainCoins'; readonly amount: Amount }
  | {
      readonly type: 'modifyStat';
      readonly stat: StatName;
      /** Boleh negatif. Menambah HP maksimum ikut menambah HP sebesar yang sama. */
      readonly delta: number;
    }
  | {
      readonly type: 'applyStatus';
      readonly status: string;
      readonly target?: EffectTarget;
      /** Potensi yang ditambahkan; bawaan 1. Cara menumpuknya diatur status (`StatusDef.stacking`). */
      readonly potency?: number;
      /** Durasi dalam giliran pemilik status; bawaan `StatusDef.defaultDuration`. */
      readonly duration?: number;
    }
  | {
      readonly type: 'removeStatus';
      readonly status: string;
      readonly target?: EffectTarget;
    }
  | { readonly type: 'giveItem'; readonly itemId: string }
  /** Tambah XP hero; naik level diurus seperti XP dari battle. Dipakai event dan perk. */
  | { readonly type: 'gainXp'; readonly amount: Amount };

export const TRIGGER_TYPES = [
  'turnStart',
  'turnEnd',
  'attack',
  'damageTaken',
  'cardTaken',
  'regionEntered',
  'battleStart',
  'battleEnd',
  'defend',
] as const;
export type TriggerType = (typeof TRIGGER_TYPES)[number];

/**
 * Kapan sebuah aturan menyala. `cardTaken` boleh dipersempit ke satu jenis
 * kartu; tanpa `cardKind` aturan menyala untuk kartu apa pun.
 */
export type Trigger =
  | { readonly on: Exclude<TriggerType, 'cardTaken'> }
  | { readonly on: 'cardTaken'; readonly cardKind?: CardKind };

/** Satu aturan: saat `on` terjadi, jalankan `effects` berurutan. */
export type Rule = Trigger & { readonly effects: readonly Effect[] };

/**
 * Kejadian yang sedang dilaporkan ke mesin, untuk dicocokkan dengan `Trigger`
 * tiap aturan. Dibuat oleh aturan game (core) dan oleh efek yang memicu
 * kejadian baru.
 */
export type Occurrence =
  | {
      /** Giliran siapa; tanpa `actor` berarti giliran hero. */
      readonly type: 'turnStart' | 'turnEnd';
      readonly actor?: CombatantRef;
    }
  | {
      /** Hero menyerang; `target` adalah lawan yang diserang, untuk efek `foe`. */
      readonly type: 'attack';
      readonly target?: CombatantRef;
    }
  | { readonly type: 'cardTaken'; readonly cardKind: CardKind }
  | {
      readonly type: Exclude<TriggerType, 'cardTaken' | 'turnStart' | 'turnEnd' | 'attack'>;
    };

/** Pemilik aturan yang sedang aktif: item atau perk yang dimiliki hero, atau status yang menempel padanya. */
export type SourceKind = 'item' | 'perk' | 'status';

/**
 * Tambahan stat yang berlaku selama pemiliknya (item terpasang atau perk) dimiliki.
 * Dihitung saat dibutuhkan dan tidak mengubah stat dasar hero, jadi melepas item
 * mengembalikan stat persis seperti semula. Nilai negatif boleh (item terkutuk).
 */
export type StatBonuses = { readonly [K in HeroStatName]?: number };
