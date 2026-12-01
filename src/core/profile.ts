import { type ContentIndex, slotsOf } from './content';
import { cloneAsDraft, type Draft } from './draft';
import { carriedIds, removeCarried } from './inventory';
import { questsDone } from './quest';
import {
  CENTER_COLUMN,
  DEFAULT_HERO_NAME,
  EQUIP_SLOTS,
  HERO_BASE_MAX_HP,
  HERO_BASE_STATS,
  HERO_NAME_MAX_LENGTH,
  INVENTORY_LIMIT,
  PORTRAIT_LAYERS,
} from './rules';
import type { Equipment, GameState, HeroState, HeroStats, Portrait, ProfileHero } from './state';

/**
 * Profil: hero yang dibawa terus dari run ke run, dan kemajuan yang bertahan di
 * luar run. Profil hanya berubah di dua saat: hero baru dibuat (`newHeroProfile`),
 * atau run berakhir (`settleProfile`). Selama run berjalan, profil tetap keadaan
 * saat berangkat, jadi menutup tab di tengah run tidak mengubah hasilnya.
 */
export interface Profile {
  readonly hero: ProfileHero;
  /** Akhir cerita yang pernah dicapai, urut dari yang pertama. */
  readonly endings: readonly string[];
  /** Quest yang sudah diselesaikan hero ini, urut dari yang pertama; tidak muncul lagi (#78). */
  readonly quests: readonly string[];
  /** Gudang desa: bahan yang dibawa pulang, jumlah per id bahan (hanya yang 1 atau lebih) (#69). */
  readonly storage: { readonly materials: Readonly<Record<string, number>> };
}

/**
 * Bekal hero baru. Tanpa `classId`, hero memakai stat dasar dan tangan kosong;
 * dengan kelas, bekalnya berasal dari kelas lalu latar belakang. Isian yang
 * ditulis di sini selalu menang atas kelas, jadi test bisa menimpa seperlunya.
 */
export interface HeroStart {
  /** Nama hero; kosong atau tidak ditulis berarti `DEFAULT_HERO_NAME`. */
  readonly name?: string;
  readonly classId?: string;
  /** Bonus stat latar belakang ditambahkan ke stat awal. */
  readonly backgroundId?: string;
  /** Pilihan tiap lapis portrait; semua lapis harus ada. */
  readonly portrait?: Portrait;
  /** Stat yang berbeda dari kelas (atau dari `HERO_BASE_STATS` kalau tanpa kelas). */
  readonly stats?: Partial<HeroStats>;
  readonly maxHp?: number;
  /** Item habis pakai di inventory, paling banyak `INVENTORY_LIMIT`. */
  readonly consumables?: readonly string[];
  /** Skill dasar yang dikuasai. */
  readonly skills?: readonly string[];
  /** Equipment awal per slot. */
  readonly equipment?: { readonly [K in keyof Equipment]?: string };
}

/** Nama yang sah: dirapikan spasinya, dibatasi panjangnya, dan tidak pernah kosong. */
export function cleanHeroName(name: string | undefined): string {
  const cleaned = (name ?? '').replace(/\s+/g, ' ').trim().slice(0, HERO_NAME_MAX_LENGTH).trim();
  return cleaned === '' ? DEFAULT_HERO_NAME : cleaned;
}

function buildPortrait(portrait: Portrait | undefined, content: ContentIndex): Portrait | null {
  if (!portrait) return null;
  const result = {} as { -readonly [K in keyof Portrait]: string };
  for (const layer of PORTRAIT_LAYERS) {
    const partId = portrait[layer];
    if (typeof partId !== 'string' || content.portraitPart(partId).layer !== layer) {
      throw new Error(`Portrait: pilihan lapis "${layer}" tidak sah (${String(partId)})`);
    }
    result[layer] = partId;
  }
  return result;
}

/** Hero level 1 dari layar buat hero (atau test): bekal kelas, bonus latar belakang, tanpa koin. */
export function newHeroProfile(start: HeroStart, content: ContentIndex): ProfileHero {
  const cls = start.classId === undefined ? null : content.class(start.classId);
  const background =
    start.backgroundId === undefined ? null : content.background(start.backgroundId);

  const consumables = [...(start.consumables ?? cls?.consumables ?? [])];
  if (consumables.length > INVENTORY_LIMIT) {
    throw new Error(
      `Hero tidak boleh membawa lebih dari ${INVENTORY_LIMIT} item habis pakai, tetapi bekalnya ${consumables.length}`,
    );
  }
  for (const itemId of consumables) {
    if (content.item(itemId).kind !== 'consumable') {
      throw new Error(`Bekal awal "${itemId}" bukan item habis pakai`);
    }
  }
  const skills = [...(start.skills ?? cls?.skills ?? [])];
  for (const skillId of skills) content.skill(skillId);

  const equipment = Object.fromEntries(EQUIP_SLOTS.map((slot) => [slot, null])) as {
    -readonly [K in keyof Equipment]: string | null;
  };
  const wanted = { ...cls?.equipment, ...start.equipment };
  for (const slot of EQUIP_SLOTS) {
    const itemId = wanted[slot];
    if (itemId === undefined) continue;
    if (!slotsOf(content.item(itemId).kind).includes(slot)) {
      throw new Error(`Equipment awal "${itemId}" bukan item ${slot}`);
    }
    equipment[slot] = itemId;
  }

  // Stat awal: dasar (atau kelas), ditimpa bekal, lalu bonus latar belakang.
  const stats: { -readonly [K in keyof HeroStats]: number } = {
    ...(cls ? { strength: 0, agility: 0, wit: 0, charisma: 0, ...cls.stats } : HERO_BASE_STATS),
    ...start.stats,
  };
  for (const [stat, bonus] of Object.entries(background?.bonuses ?? {})) {
    const key = stat as keyof HeroStats;
    stats[key] = Math.max(0, stats[key] + bonus);
  }

  return {
    name: cleanHeroName(start.name),
    classId: cls?.id ?? null,
    backgroundId: background?.id ?? null,
    portrait: buildPortrait(start.portrait, content),
    maxHp: start.maxHp ?? cls?.maxHp ?? HERO_BASE_MAX_HP,
    coins: 0,
    xp: 0,
    level: 1,
    perkPoints: 0,
    perks: [],
    stats,
    items: [],
    equipment,
    bag: [],
    consumables,
    skills,
  };
}

/** Hero yang berangkat dari profil: HP penuh, Perisai 0, tanpa status dan bahan, di kolom tengah. */
export function heroFromProfile(hero: ProfileHero): Draft<HeroState> {
  return {
    ...cloneAsDraft(hero),
    hp: hero.maxHp,
    shield: 0,
    column: CENTER_COLUMN,
    statuses: [],
    materials: {},
  };
}

/** Bagian hero yang dibawa pulang: semuanya kecuali HP, Perisai, kolom, status, dan bahan (bahan masuk gudang). */
export function toProfileHero(hero: HeroState): ProfileHero {
  const {
    hp: _hp,
    shield: _shield,
    column: _column,
    statuses: _statuses,
    materials: _materials,
    ...kept
  } = hero;
  return cloneAsDraft(kept);
}

/**
 * Hero di profil sesudah run berakhir.
 * - Pulang (menang): hero apa adanya di akhir run.
 * - Kalah: hero kembali seperti saat berangkat. Barang bawaan yang sudah terpakai
 *   tetap hilang, barang yang didapat di run ini ikut hilang, dan koin menjadi koin
 *   saat berangkat dikurangi koin yang dibelanjakan, paling sedikit 0.
 */
export function heroAfterRun(state: GameState): ProfileHero {
  if (state.outcome === 'won') return toProfileHero(state.hero);
  const { hero: before, coinsSpent, used } = state.departure;
  const kept = cloneAsDraft(before);
  for (const [itemId, count] of Object.entries(used)) {
    for (let i = 0; i < count; i++) removeCarried(kept, itemId);
  }
  kept.coins = Math.max(0, before.coins - coinsSpent);
  return kept;
}

/**
 * Profil sesudah run `state` berakhir: hero sesuai `heroAfterRun`, akhir cerita
 * yang baru dicapai, quest yang selesai, dan gudang. Quest dan bahan hanya
 * tercatat kalau hero pulang: bahan run masuk gudang, dan kalah membuang
 * keduanya (quest itu belum selesai).
 */
export function settleProfile(
  profile: Pick<Profile, 'endings' | 'quests' | 'storage'> | null,
  state: GameState,
): Profile {
  const endings = [...(profile?.endings ?? [])];
  if (state.ending !== null && !endings.includes(state.ending)) endings.push(state.ending);
  const quests = [...(profile?.quests ?? [])];
  const materials = { ...profile?.storage.materials };
  if (state.outcome === 'won') {
    for (const id of questsDone(state)) if (!quests.includes(id)) quests.push(id);
    for (const [id, count] of Object.entries(state.hero.materials)) {
      materials[id] = (materials[id] ?? 0) + count;
    }
  }
  return { hero: heroAfterRun(state), endings, quests, storage: { materials } };
}

/** Barang yang bertambah dan berkurang dari `before` ke `after`, dihitung per salinan. */
export function itemChanges(
  before: ProfileHero,
  after: ProfileHero,
): { readonly gained: string[]; readonly lost: string[] } {
  const remaining = carriedIds(before);
  const gained: string[] = [];
  for (const itemId of carriedIds(after)) {
    const index = remaining.indexOf(itemId);
    if (index >= 0) remaining.splice(index, 1);
    else gained.push(itemId);
  }
  return { gained, lost: remaining };
}
