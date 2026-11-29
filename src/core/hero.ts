import type { ContentIndex, PassiveDef } from './content';
import { HERO_STAT_NAMES, type HeroStatName } from './effects';
import { EQUIP_SLOTS, HERO_WEAPON_DICE } from './rules';
import type { HeroState, HeroStats } from './state';

/**
 * Hal-hal yang diturunkan dari isi tas hero: item yang aktif, stat efektif,
 * dadu senjata, dan skill. Semuanya dihitung saat dibutuhkan dari `HeroState`,
 * jadi melepas item atau kehilangan perk mengembalikan angka persis seperti
 * semula, tanpa catatan tambahan yang bisa meleset.
 */

/** Bagian `HeroState` yang dibaca di sini. Versi `Draft` juga memenuhinya. */
export type HeroGear = Pick<HeroState, 'items' | 'equipment' | 'perks' | 'stats' | 'skills'>;

/** Id equipment yang sedang terpasang, urut: senjata, zirah, aksesori. */
export function equippedIds(hero: Pick<HeroState, 'equipment'>): string[] {
  return EQUIP_SLOTS.flatMap((slot) => {
    const id = hero.equipment[slot];
    return id === null ? [] : [id];
  });
}

/**
 * Item yang aturannya sedang berlaku: jimat dulu (urut didapat), lalu equipment
 * terpasang (senjata, zirah, aksesori). Urutan ini menentukan siapa menyala
 * lebih dulu di mesin efek.
 */
export function activeItemIds(hero: Pick<HeroState, 'items' | 'equipment'>): string[] {
  return [...hero.items, ...equippedIds(hero)];
}

/** Semua pemilik kemampuan pasif yang sedang berlaku: item aktif, lalu perk. */
function activePassives(hero: HeroGear, content: ContentIndex): PassiveDef[] {
  return [
    ...activeItemIds(hero).map((id) => content.item(id)),
    ...hero.perks.map((id) => content.perk(id)),
  ];
}

/** Tambahan `stat` dari semua item aktif dan perk. Boleh negatif. */
export function statBonus(hero: HeroGear, content: ContentIndex, stat: HeroStatName): number {
  return activePassives(hero, content).reduce(
    (sum, passive) => sum + (passive.bonuses?.[stat] ?? 0),
    0,
  );
}

/** Nilai stat yang dipakai aturan: stat dasar ditambah bonus, tidak pernah di bawah 0. */
export function heroStat(hero: HeroGear, content: ContentIndex, stat: HeroStatName): number {
  return Math.max(0, hero.stats[stat] + statBonus(hero, content, stat));
}

/** Keempat stat efektif sekaligus. */
export function heroStats(hero: HeroGear, content: ContentIndex): HeroStats {
  const result = {} as { -readonly [K in HeroStatName]: number };
  for (const stat of HERO_STAT_NAMES) result[stat] = heroStat(hero, content, stat);
  return result;
}

/** Dadu serang hero: senjata yang terpasang, atau dadu dasar kalau tidak ada. */
export function weaponDiceOf(hero: Pick<HeroState, 'equipment'>, content: ContentIndex): string {
  const weaponId = hero.equipment.weapon;
  if (weaponId === null) return HERO_WEAPON_DICE;
  return content.item(weaponId).weaponDice ?? HERO_WEAPON_DICE;
}

/** Skill yang bisa dipakai: skill dasar, lalu tambahan dari item aktif dan perk. Tanpa duplikat. */
export function heroSkills(hero: HeroGear, content: ContentIndex): string[] {
  const skills = [...hero.skills];
  for (const passive of activePassives(hero, content)) {
    for (const skillId of passive.grantsSkills ?? []) {
      if (!skills.includes(skillId)) skills.push(skillId);
    }
  }
  return skills;
}
