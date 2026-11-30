import type { ContentIndex, RegionDef } from './content';
import { HERO_STAT_NAMES, type HeroStatName } from './effects';
import { heroStat } from './hero';
import { hasRoomFor } from './inventory';
import { actAt } from './region';
import { EQUIP_SLOTS } from './rules';
import type { GameState, HeroState } from './state';

/**
 * Syarat: satu bahasa kecil untuk semua pertanyaan "apakah ini berlaku sekarang?"
 * yang ditanyakan cerita kepada game. Dipakai beat cerita (kapan sebuah kartu
 * cerita muncul), pilihan di naskah (tag `syarat:`), dan kemampuan item
 * (`activeWhen`). Karena bentuknya data, cerita baru cukup menulis syarat, tanpa
 * kode baru.
 *
 * Semua isian yang ditulis harus terpenuhi sekaligus. `any` dan `not` membuat
 * syarat bisa disusun untuk cabang yang rumit.
 */
export interface Condition {
  readonly minLevel?: number;
  readonly maxLevel?: number;
  /**
   * Flag cerita. `true`: sudah terpasang (bukan 0); `false`: belum terpasang;
   * atau rentang nilainya (kedua ujung termasuk).
   */
  readonly flags?: Readonly<Record<string, FlagTest>>;
  /** Hero membawa semua item ini, di mana pun: terpasang, di tas, jimat, atau habis pakai. */
  readonly items?: readonly string[];
  /** Masih ada tempat untuk tiap item ini kalau didapat sekarang (lihat `hasRoomFor`). */
  readonly fits?: readonly string[];
  readonly classId?: string;
  readonly backgroundId?: string;
  /** Stat efektif (termasuk bonus item dan perk) minimal sekian. */
  readonly stats?: { readonly [K in HeroStatName]?: number };
  readonly minCoins?: number;
  /** Baris wilayah yang sedang dinilai (0 = baris pertama), kedua ujung termasuk. */
  readonly fromRow?: number;
  readonly toRow?: number;
  /** Baris yang sedang dinilai berada di babak ini (`ActDef.id`). */
  readonly act?: string;
  /** Minimal satu dari syarat-syarat ini terpenuhi. */
  readonly any?: readonly Condition[];
  /** Syarat ini tidak boleh terpenuhi. */
  readonly not?: Condition;
}

export type FlagTest = boolean | { readonly min?: number; readonly max?: number };

/**
 * Isian yang hanya bertanya tentang hero sendiri dan tidak bergantung pada stat.
 * Hanya ini yang boleh dipakai `activeWhen` sebuah item atau perk, karena
 * kemampuan pasif dihitung dari hero saja dan ikut menentukan stat.
 */
export const HERO_CONDITION_KEYS = ['minLevel', 'maxLevel', 'classId', 'backgroundId'] as const;

/** Nama stat seperti ditulis di naskah dan tag, dan stat yang dimaksud. */
export const STAT_WORDS: Readonly<Record<string, HeroStatName>> = {
  kekuatan: 'strength',
  kelincahan: 'agility',
  akal: 'wit',
  karisma: 'charisma',
};

/** Nama stat untuk ditampilkan ke pemain. */
export const STAT_LABELS: Readonly<Record<HeroStatName, string>> = {
  strength: 'Kekuatan',
  agility: 'Kelincahan',
  wit: 'Akal',
  charisma: 'Karisma',
};

const NAME_PATTERN = /^[a-z][a-z0-9_]*$/;

/** Apakah `name` boleh menjadi nama flag (huruf kecil, angka, dan garis bawah). */
export function isFlagName(name: unknown): name is string {
  return typeof name === 'string' && NAME_PATTERN.test(name);
}

type ConditionHero = Pick<
  HeroState,
  | 'level'
  | 'classId'
  | 'backgroundId'
  | 'coins'
  | 'items'
  | 'bag'
  | 'consumables'
  | 'equipment'
  | 'perks'
  | 'stats'
  | 'skills'
>;

/** Keadaan yang dinilai sebuah syarat. */
export interface ConditionScope {
  readonly hero: ConditionHero;
  readonly flags: Readonly<Record<string, number>>;
  /** Baris wilayah yang sedang dinilai, untuk `fromRow`, `toRow`, dan `act`. */
  readonly row: number;
  /** Wilayah tempat babak dicari. */
  readonly region: Pick<RegionDef, 'acts'>;
}

/** Keadaan run sekarang sebagai bahan penilaian syarat. Tanpa `row`, yang dinilai baris terdepan. */
export function scopeOf(
  state: Pick<GameState, 'hero' | 'flags' | 'depth' | 'regionId'>,
  content: ContentIndex,
  row: number = state.depth,
): ConditionScope {
  return { hero: state.hero, flags: state.flags, row, region: content.region(state.regionId) };
}

function carries(hero: ConditionHero, itemId: string): boolean {
  return (
    hero.items.includes(itemId) ||
    hero.bag.includes(itemId) ||
    hero.consumables.includes(itemId) ||
    EQUIP_SLOTS.some((slot) => hero.equipment[slot] === itemId)
  );
}

function flagPasses(value: number, test: FlagTest): boolean {
  if (test === true) return value !== 0;
  if (test === false) return value === 0;
  return (
    value >= (test.min ?? Number.NEGATIVE_INFINITY) &&
    value <= (test.max ?? Number.POSITIVE_INFINITY)
  );
}

/** Apakah `condition` terpenuhi. Tanpa syarat berarti selalu terpenuhi. */
export function meets(
  condition: Condition | undefined,
  scope: ConditionScope,
  content: ContentIndex,
): boolean {
  if (condition === undefined) return true;
  const { hero } = scope;
  if (condition.minLevel !== undefined && hero.level < condition.minLevel) return false;
  if (condition.maxLevel !== undefined && hero.level > condition.maxLevel) return false;
  if (condition.classId !== undefined && hero.classId !== condition.classId) return false;
  if (condition.backgroundId !== undefined && hero.backgroundId !== condition.backgroundId) {
    return false;
  }
  if (condition.minCoins !== undefined && hero.coins < condition.minCoins) return false;
  for (const [name, test] of Object.entries(condition.flags ?? {})) {
    if (!flagPasses(scope.flags[name] ?? 0, test)) return false;
  }
  for (const itemId of condition.items ?? []) {
    if (!carries(hero, itemId)) return false;
  }
  for (const itemId of condition.fits ?? []) {
    if (!hasRoomFor(hero, content, itemId)) return false;
  }
  for (const stat of HERO_STAT_NAMES) {
    const needed = condition.stats?.[stat];
    if (needed !== undefined && heroStat(hero, content, stat) < needed) return false;
  }
  if (condition.fromRow !== undefined && scope.row < condition.fromRow) return false;
  if (condition.toRow !== undefined && scope.row > condition.toRow) return false;
  if (condition.act !== undefined && actAt(scope.region, scope.row)?.id !== condition.act) {
    return false;
  }
  if (condition.any !== undefined && !condition.any.some((one) => meets(one, scope, content))) {
    return false;
  }
  if (condition.not !== undefined && meets(condition.not, scope, content)) return false;
  return true;
}

// Bentuk teks, dipakai tag `syarat:` di naskah

const NUMBER_TERM = /^(level|koin|kekuatan|kelincahan|akal|karisma)\s*(>=|<=)\s*(\d+)$/;
const ID_TERM = /^(item|muat|kelas|latar)\s*=\s*([a-z][a-z0-9_]*)$/;
const FLAG_TERM = /^(!)?flag:([a-z][a-z0-9_]*)(?:\s*(>=|<=|=)\s*(\d+))?$/;

/**
 * Baca syarat dari teks tag. Beberapa syarat dipisah koma, dan semuanya harus terpenuhi:
 * - `level>=5`, `level<=3`
 * - `akal>=3` (juga `kekuatan`, `kelincahan`, `karisma`), `koin>=10`
 * - `item=ramuan_penyembuh`, `kelas=petarung`, `latar=pemburu`
 * - `muat=cincin_nenek`: masih ada slot untuk item itu
 * - `flag:nama` (terpasang), `!flag:nama` (belum), `flag:nama>=2`, `flag:nama<=1`, `flag:nama=2`
 *
 * Melempar error yang menyebut bagian yang salah, supaya salah tulis tertangkap saat naskah dikompilasi.
 */
export function parseCondition(text: string): Condition {
  const result: {
    minLevel?: number;
    maxLevel?: number;
    minCoins?: number;
    classId?: string;
    backgroundId?: string;
    items?: string[];
    fits?: string[];
    stats?: { [K in HeroStatName]?: number };
    flags?: Record<string, FlagTest>;
  } = {};
  const terms = text
    .split(',')
    .map((term) => term.trim())
    .filter((term) => term !== '');
  if (terms.length === 0) throw new Error('syarat kosong');

  for (const term of terms) {
    const number = NUMBER_TERM.exec(term);
    if (number) {
      const [, subject = '', operator, digits] = number;
      const value = Number(digits);
      if (subject === 'level') {
        if (operator === '>=') result.minLevel = value;
        else result.maxLevel = value;
        continue;
      }
      if (operator !== '>=') {
        throw new Error(`syarat "${term}": ${subject} hanya bisa dibandingkan dengan >=`);
      }
      if (subject === 'koin') {
        result.minCoins = value;
      } else {
        const stat = STAT_WORDS[subject];
        if (stat) result.stats = { ...result.stats, [stat]: value };
      }
      continue;
    }
    const id = ID_TERM.exec(term);
    if (id) {
      const [, subject, value = ''] = id;
      if (subject === 'item') result.items = [...(result.items ?? []), value];
      else if (subject === 'muat') result.fits = [...(result.fits ?? []), value];
      else if (subject === 'kelas') result.classId = value;
      else result.backgroundId = value;
      continue;
    }
    const flag = FLAG_TERM.exec(term);
    if (flag) {
      const [, negated, name = '', operator, digits] = flag;
      let test: FlagTest;
      if (operator === undefined) {
        test = negated === undefined;
      } else {
        if (negated !== undefined) {
          throw new Error(`syarat "${term}": "!" tidak bisa digabung dengan perbandingan`);
        }
        const value = Number(digits);
        test =
          operator === '>='
            ? { min: value }
            : operator === '<='
              ? { max: value }
              : { min: value, max: value };
      }
      result.flags = { ...result.flags, [name]: test };
      continue;
    }
    throw new Error(
      `syarat "${term}" tidak dikenal (contoh yang sah: level>=5, akal>=3, koin>=10, item=id_item, muat=id_item, kelas=id_kelas, latar=id_latar, flag:nama, !flag:nama)`,
    );
  }
  return result;
}

/**
 * Syarat dalam kalimat untuk pemain, misalnya "Perlu Akal 3" atau "Hanya untuk
 * Bekas Prajurit". Bagian yang tidak punya arti bagi pemain (flag, baris, babak)
 * dilewati; kalau tidak ada yang bisa disebut, hasilnya teks kosong.
 */
export function describeCondition(condition: Condition, content: ContentIndex): string {
  const parts: string[] = [];
  if (condition.minLevel !== undefined) parts.push(`Perlu level ${condition.minLevel}`);
  if (condition.maxLevel !== undefined) parts.push(`Hanya sampai level ${condition.maxLevel}`);
  for (const stat of HERO_STAT_NAMES) {
    const needed = condition.stats?.[stat];
    if (needed !== undefined) parts.push(`Perlu ${STAT_LABELS[stat]} ${needed}`);
  }
  if (condition.minCoins !== undefined) parts.push(`Perlu ${condition.minCoins} koin`);
  for (const itemId of condition.items ?? []) parts.push(`Perlu ${content.item(itemId).name}`);
  for (const itemId of condition.fits ?? []) {
    parts.push(`Perlu slot kosong untuk ${content.item(itemId).name}`);
  }
  if (condition.classId !== undefined) {
    parts.push(`Hanya untuk ${content.class(condition.classId).name}`);
  }
  if (condition.backgroundId !== undefined) {
    parts.push(`Hanya untuk ${content.background(condition.backgroundId).name}`);
  }
  return parts.join('; ');
}

/** Id dan nama yang dirujuk sebuah syarat, termasuk di dalam `any` dan `not`. Untuk pemeriksaan konten. */
export interface ConditionRefs {
  readonly items: readonly string[];
  readonly classes: readonly string[];
  readonly backgrounds: readonly string[];
  readonly flags: readonly string[];
  readonly acts: readonly string[];
}

export function conditionRefs(condition: Condition | undefined): ConditionRefs {
  const refs = {
    items: [] as string[],
    classes: [] as string[],
    backgrounds: [] as string[],
    flags: [] as string[],
    acts: [] as string[],
  };
  const visit = (one: Condition | undefined) => {
    if (one === undefined || typeof one !== 'object' || one === null) return;
    if (Array.isArray(one.items)) refs.items.push(...one.items);
    if (Array.isArray(one.fits)) refs.items.push(...one.fits);
    if (one.classId !== undefined) refs.classes.push(one.classId);
    if (one.backgroundId !== undefined) refs.backgrounds.push(one.backgroundId);
    if (typeof one.flags === 'object' && one.flags !== null) {
      refs.flags.push(...Object.keys(one.flags));
    }
    if (one.act !== undefined) refs.acts.push(one.act);
    if (Array.isArray(one.any)) for (const inner of one.any) visit(inner);
    visit(one.not);
  };
  visit(condition);
  return refs;
}
