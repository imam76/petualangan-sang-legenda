import type { DicePurpose, GameEvent } from './actions';
import { type ContentIndex, slotsOf } from './content';
import { parseDice, rollDice, rollSkillCheck } from './dice';
import type { Draft } from './draft';
import type { Amount, HeroStatName } from './effects';
import { activeItemIds, heroStat, passiveAwake, weaponDiceOf } from './hero';
import { freeSlotFor } from './inventory';
import { nextInt } from './rng';
import {
  BAG_LIMIT,
  INVENTORY_LIMIT,
  MAX_STATUS_DURATION,
  MAX_STATUS_POTENCY,
  MIN_ATTACK_DAMAGE,
  RELIC_LIMIT,
  SKILL_CHECK_DICE,
  WEAPON_DICE,
} from './rules';
import type { ActiveStatus, CombatantRef, GameState, HeroState } from './state';

/**
 * Operasi dasar pada hero dan musuh: damage, pemulihan, Perisai, status, dan
 * hadiah. Semuanya hanya mengubah state dan mencatat event; menyalakan aturan
 * (trigger) adalah tugas `effect-runner.ts`.
 */

export type MutableState = Draft<GameState>;

/** Bagian yang dimiliki bersama hero dan musuh. */
type Combatant = Draft<Pick<HeroState, 'hp' | 'maxHp' | 'shield' | 'statuses'>>;

export const HERO_REF: CombatantRef = { side: 'hero' };

export function enemyRef(slot: number): CombatantRef {
  return { side: 'enemy', slot };
}

export function findEnemy(state: MutableState, slot: number) {
  return state.battle?.enemies.find((enemy) => enemy.slot === slot);
}

/** Hero atau musuh yang dirujuk; `null` kalau musuhnya sudah tidak ada di battle. */
export function combatantOf(state: MutableState, ref: CombatantRef): Combatant | null {
  return ref.side === 'hero' ? state.hero : (findEnemy(state, ref.slot) ?? null);
}

/** Lawan yang masih hidup dari `ref`: semua musuh (urut slot) untuk hero, atau hero untuk musuh. */
export function foesOf(state: MutableState, ref: CombatantRef): CombatantRef[] {
  if (ref.side === 'enemy') return [HERO_REF];
  return (state.battle?.enemies ?? [])
    .filter((enemy) => enemy.hp > 0)
    .map((enemy) => enemyRef(enemy.slot));
}

/** Nilai stat efektif hero (termasuk bonus item dan perk); musuh tidak punya stat sehingga selalu 0. */
export function statOf(
  state: MutableState,
  content: ContentIndex,
  ref: CombatantRef,
  stat: HeroStatName,
): number {
  return ref.side === 'hero' ? heroStat(state.hero, content, stat) : 0;
}

// Banyaknya efek

export interface AmountContext {
  /** Pemilik aturan atau pelaku; stat yang dipakai adalah stat dia. */
  readonly owner: CombatantRef;
  /** Potensi status pemilik, untuk `perPotency`. */
  readonly potency: number;
  /** Untuk apa lemparan dadu (kalau ada) dicatat. */
  readonly purpose: DicePurpose;
}

/**
 * Hitung banyaknya sebuah efek. Dadu dilempar lewat RNG state dan dicatat
 * sebagai event `diceRolled`. Hasilnya tidak pernah negatif.
 */
export function resolveAmount(
  state: MutableState,
  content: ContentIndex,
  amount: Amount,
  context: AmountContext,
  events: GameEvent[],
): number {
  if (typeof amount === 'number') return amount;
  if ('perPotency' in amount) return amount.perPotency * context.potency;
  if ('flat' in amount) {
    return Math.max(0, amount.flat + statOf(state, content, context.owner, amount.stat));
  }

  const notation = amount.dice === WEAPON_DICE ? weaponDiceOf(state.hero, content) : amount.dice;
  const spec = parseDice(notation);
  const roll = rollDice(state.rng, spec);
  const bonus = amount.stat ? statOf(state, content, context.owner, amount.stat) : 0;
  const total = roll.total + bonus;
  events.push({
    type: 'diceRolled',
    purpose: context.purpose,
    dice: `${spec.count}d${spec.sides}`,
    rolls: roll.rolls,
    modifier: roll.modifier + bonus,
    total,
  });
  return Math.max(0, total);
}

/**
 * Skill check hero: `1d20 + stat` melawan `dc`. Lemparannya tercatat sebagai
 * `diceRolled` dan hasilnya sebagai `skillCheckResolved`. Dipakai kartu event (#29).
 */
export function performSkillCheck(
  state: MutableState,
  content: ContentIndex,
  stat: HeroStatName,
  dc: number,
  events: GameEvent[],
): boolean {
  const modifier = statOf(state, content, HERO_REF, stat);
  const result = rollSkillCheck(state.rng, modifier, dc);
  const spec = parseDice(SKILL_CHECK_DICE);
  events.push({
    type: 'diceRolled',
    purpose: 'skillCheck',
    dice: `${spec.count}d${spec.sides}`,
    rolls: [result.roll],
    modifier,
    total: result.total,
  });
  events.push({
    type: 'skillCheckResolved',
    stat,
    dc,
    total: result.total,
    success: result.success,
  });
  return result.success;
}

// Damage

/** Ubah `amount` sebesar pecahan `fraction` (bernilai negatif untuk mengurangi); perubahannya dibulatkan ke atas. */
function adjust(amount: number, fraction: number): number {
  // Pengurang 1e-9 menangkap galat pecahan desimal, misalnya 10 * 0.3 yang menghasilkan 3.0000000000000004.
  const change = Math.ceil(amount * Math.abs(fraction) - 1e-9);
  return fraction < 0 ? amount - change : amount + change;
}

/**
 * Damage serangan setelah dipengaruhi status: sifat `outgoingDamage` milik
 * penyerang (Lemah), lalu `incomingDamage` milik sasaran (Rentan). Tidak
 * pernah di bawah `MIN_ATTACK_DAMAGE`: tidak ada serangan yang meleset total.
 * Murni, jadi tampilan memakai fungsi yang sama untuk menunjukkan niat musuh.
 */
export function attackDamage(
  content: ContentIndex,
  attackerStatuses: readonly ActiveStatus[],
  targetStatuses: readonly ActiveStatus[],
  base: number,
): number {
  let amount = base;
  for (const status of attackerStatuses) {
    const fraction = content.status(status.id).outgoingDamage;
    if (fraction !== undefined) amount = adjust(amount, fraction);
  }
  for (const status of targetStatuses) {
    const fraction = content.status(status.id).incomingDamage;
    if (fraction !== undefined) amount = adjust(amount, fraction);
  }
  return Math.max(MIN_ATTACK_DAMAGE, amount);
}

export interface DamageOptions {
  /** Pelaku; wajib kalau `attack`. */
  readonly attacker?: CombatantRef;
  /** `true` untuk damage serangan: dipengaruhi Lemah dan Rentan, minimal 1. */
  readonly attack?: boolean;
  /** `true` membuat damage menembus semua Perisai. */
  readonly pierceShield?: boolean;
}

export interface DamageResult {
  /** Damage akhir sebelum diserap Perisai. */
  readonly amount: number;
  readonly absorbed: number;
}

/**
 * Damage ke `target`. Penyerapan: Perisai sementara dulu, lalu Perisai, lalu
 * HP (kecuali `pierceShield`). Musuh hanya punya satu Perisai.
 */
export function dealDamage(
  state: MutableState,
  content: ContentIndex,
  target: CombatantRef,
  base: number,
  options: DamageOptions,
  events: GameEvent[],
): DamageResult {
  const victim = combatantOf(state, target);
  if (!victim) return { amount: 0, absorbed: 0 };
  const amount =
    options.attack && options.attacker
      ? attackDamage(
          content,
          combatantOf(state, options.attacker)?.statuses ?? [],
          victim.statuses,
          base,
        )
      : Math.max(0, base);

  let remaining = amount;
  let absorbed = 0;
  const absorb = (pool: number): number => {
    const taken = options.pierceShield ? 0 : Math.min(pool, remaining);
    remaining -= taken;
    absorbed += taken;
    return taken;
  };

  const battle = state.battle;
  if (target.side === 'hero' && battle) battle.tempShield -= absorb(battle.tempShield);
  victim.shield -= absorb(victim.shield);
  victim.hp = Math.max(0, victim.hp - remaining);

  if (target.side === 'hero') {
    events.push({
      type: 'heroDamaged',
      amount,
      absorbed,
      hp: victim.hp,
      shield: victim.shield,
      tempShield: battle?.tempShield ?? 0,
    });
  } else {
    events.push({
      type: 'enemyDamaged',
      slot: target.slot,
      amount,
      absorbed,
      hp: victim.hp,
      shield: victim.shield,
    });
  }
  return { amount, absorbed };
}

/** Pulihkan HP sampai paling tinggi HP maksimum. Event memuat HP yang benar-benar pulih. */
export function healCombatant(
  state: MutableState,
  target: CombatantRef,
  amount: number,
  events: GameEvent[],
): void {
  const who = combatantOf(state, target);
  if (!who) return;
  const healed = Math.min(amount, who.maxHp - who.hp);
  who.hp += healed;
  if (target.side === 'hero') events.push({ type: 'heroHealed', amount: healed, hp: who.hp });
  else events.push({ type: 'enemyHealed', slot: target.slot, amount: healed, hp: who.hp });
}

/** Tambah Perisai. Pada musuh, Perisai ini sementara (hilang di awal gilirannya berikutnya). */
export function gainShield(
  state: MutableState,
  target: CombatantRef,
  amount: number,
  events: GameEvent[],
): void {
  const who = combatantOf(state, target);
  if (!who) return;
  who.shield += amount;
  if (target.side === 'hero') {
    events.push({ type: 'shieldGained', amount, shield: who.shield });
  } else {
    events.push({ type: 'enemyShieldGained', slot: target.slot, amount, shield: who.shield });
  }
}

/**
 * Tambah Perisai sementara hero (hilang di awal gilirannya berikutnya). Di luar
 * battle tidak ada giliran yang bisa mengakhirinya, jadi diperlakukan sebagai
 * Perisai biasa. Pada musuh sama dengan `gainShield`.
 */
export function gainTempShield(
  state: MutableState,
  target: CombatantRef,
  amount: number,
  events: GameEvent[],
): void {
  if (target.side === 'hero' && state.battle) {
    state.battle.tempShield += amount;
    events.push({ type: 'tempShieldGained', amount, tempShield: state.battle.tempShield });
    return;
  }
  gainShield(state, target, amount, events);
}

export function addCoins(state: MutableState, amount: number, events: GameEvent[]): void {
  state.hero.coins += amount;
  events.push({ type: 'coinsGained', amount, coins: state.hero.coins });
}

/** Tambah bahan yang dibawa hero di run ini. */
export function addMaterial(
  state: MutableState,
  materialId: string,
  amount: number,
  events: GameEvent[],
): void {
  const total = (state.hero.materials[materialId] ?? 0) + amount;
  state.hero.materials[materialId] = total;
  events.push({ type: 'materialGained', materialId, amount, total });
}

/**
 * Kurangi koin hero. Pemanggil sudah memastikan koinnya cukup. Koin yang
 * dibelanjakan dicatat, karena kalah tidak mengembalikannya.
 */
export function spendCoins(state: MutableState, amount: number, events: GameEvent[]): void {
  const spent = Math.min(state.hero.coins, amount);
  state.departure.coinsSpent += spent;
  state.hero.coins -= spent;
  events.push({ type: 'coinsSpent', amount, coins: state.hero.coins });
}

/**
 * Tambah XP. Tiap ambang `ProgressionDef.xpToLevel` yang terlewati menaikkan
 * level satu kali: HP maksimum dan HP bertambah, dan satu poin perk menunggu
 * dipilih (ditawarkan begitu hero kembali ke papan).
 */
export function addXp(
  state: MutableState,
  content: ContentIndex,
  amount: number,
  events: GameEvent[],
): void {
  const hero = state.hero;
  hero.xp += amount;
  events.push({ type: 'xpGained', amount, xp: hero.xp });

  const { xpToLevel, hpPerLevel } = content.db.progression;
  const maxLevel = xpToLevel.length + 1;
  while (
    hero.level < maxLevel &&
    hero.xp >= (xpToLevel[hero.level - 1] ?? Number.POSITIVE_INFINITY)
  ) {
    hero.level += 1;
    hero.maxHp += hpPerLevel;
    // Hero yang sudah tumbang tidak boleh hidup lagi karena naik level.
    if (hero.hp > 0) hero.hp += hpPerLevel;
    hero.perkPoints += 1;
    events.push({ type: 'levelUp', level: hero.level, maxHp: hero.maxHp, hp: hero.hp });
  }
}

/**
 * Beri hero sebuah item. Item habis pakai masuk inventory; jimat masuk daftar
 * jimat; perlengkapan langsung dipasang kalau ada slot kosong yang tidak terhalang
 * (senjata dua tangan dan tameng saling menghalangi), kalau tidak masuk
 * tas. Kalau tempatnya penuh, item terbuang, kecuali benda cerita yang selalu muat.
 */
export function grantItem(
  state: MutableState,
  content: ContentIndex,
  itemId: string,
  events: GameEvent[],
): void {
  const hero = state.hero;
  const item = content.item(itemId);
  const slot = freeSlotFor(hero, content, itemId);

  if (item.kind === 'consumable') {
    if (hero.consumables.length >= INVENTORY_LIMIT) {
      events.push({ type: 'itemDiscarded', itemId });
      return;
    }
    hero.consumables.push(itemId);
    events.push({ type: 'itemGained', itemId });
  } else if (slotsOf(item.kind).length > 0) {
    if (slot !== null) {
      hero.equipment[slot] = itemId;
      events.push({ type: 'itemGained', itemId });
      events.push({ type: 'itemEquipped', itemId, slot });
    } else if (hero.bag.length < BAG_LIMIT) {
      hero.bag.push(itemId);
      events.push({ type: 'itemGained', itemId });
    } else {
      events.push({ type: 'itemDiscarded', itemId });
    }
  } else if (hero.items.length < RELIC_LIMIT) {
    hero.items.push(itemId);
    events.push({ type: 'itemGained', itemId });
  } else {
    events.push({ type: 'itemDiscarded', itemId });
  }
}

// Status

/**
 * Pasang status. Kalau pemiliknya sudah punya, potensi dan durasi ditumpuk
 * sesuai `StatusDef.stacking`. Gagal diam-diam (dengan event) kalau pemiliknya
 * sedang kebal terhadap status itu.
 */
export function applyStatusTo(
  state: MutableState,
  content: ContentIndex,
  target: CombatantRef,
  statusId: string,
  potency: number,
  duration: number | undefined,
  events: GameEvent[],
): void {
  const who = combatantOf(state, target);
  if (!who) return;
  const def = content.status(statusId);

  // Kebal karena status lain (Tegar), atau karena item aktif hero yang sedang bangun (helm).
  const immune =
    who.statuses.some((status) => content.status(status.id).immuneTo?.includes(statusId)) ||
    (target.side === 'hero' &&
      activeItemIds(state.hero).some((id) => {
        const item = content.item(id);
        return item.immuneTo?.includes(statusId) === true && passiveAwake(state.hero, item);
      }));
  if (immune) {
    events.push({ type: 'statusResisted', target, status: statusId });
    return;
  }

  const added = duration ?? def.defaultDuration;
  const existing = who.statuses.find((status) => status.id === statusId);
  let current = existing;
  if (existing) {
    if (def.stacking.potency === 'add') {
      existing.potency = Math.min(MAX_STATUS_POTENCY, existing.potency + potency);
    }
    if (def.stacking.duration === 'add') {
      existing.duration = Math.min(MAX_STATUS_DURATION, existing.duration + added);
    } else if (def.stacking.duration === 'max') {
      existing.duration = Math.max(existing.duration, added);
    }
  } else {
    current = {
      id: statusId,
      potency: Math.min(MAX_STATUS_POTENCY, potency),
      duration: Math.min(MAX_STATUS_DURATION, added),
    };
    who.statuses.push(current);
  }
  if (current) {
    events.push({
      type: 'statusApplied',
      target,
      status: statusId,
      potency: current.potency,
      duration: current.duration,
    });
  }
}

/** Cabut status; tidak berbuat apa-apa kalau tidak menempel. */
export function removeStatusFrom(
  state: MutableState,
  target: CombatantRef,
  statusId: string,
  reason: 'effect' | 'battleEnd',
  events: GameEvent[],
): void {
  const who = combatantOf(state, target);
  const index = who?.statuses.findIndex((status) => status.id === statusId) ?? -1;
  if (who && index >= 0) {
    who.statuses.splice(index, 1);
    events.push({ type: 'statusRemoved', target, status: statusId, reason });
  }
}

/** Cabut semua status, misalnya saat battle selesai. */
export function clearStatuses(
  state: MutableState,
  target: CombatantRef,
  reason: 'effect' | 'battleEnd',
  events: GameEvent[],
): void {
  const who = combatantOf(state, target);
  if (!who) return;
  for (const status of [...who.statuses]) {
    removeStatusFrom(state, target, status.id, reason, events);
  }
}

/**
 * Akhir giliran `owner`: durasi semua statusnya berkurang 1, dan yang habis
 * lepas. Status penerus (`followedBy`) dipasang sesudahnya, jadi tidak ikut
 * berkurang di giliran yang sama.
 */
export function tickStatuses(
  state: MutableState,
  content: ContentIndex,
  owner: CombatantRef,
  events: GameEvent[],
): void {
  const who = combatantOf(state, owner);
  if (!who) return;
  const expired = who.statuses.filter((status) => {
    status.duration -= 1;
    return status.duration <= 0;
  });
  for (const status of who.statuses) {
    if (status.duration > 0) {
      events.push({
        type: 'statusTicked',
        target: owner,
        status: status.id,
        duration: status.duration,
      });
    }
  }
  for (const status of expired) {
    who.statuses.splice(who.statuses.indexOf(status), 1);
    events.push({ type: 'statusRemoved', target: owner, status: status.id, reason: 'expired' });
  }
  for (const status of expired) {
    const next = content.status(status.id).followedBy;
    if (next) applyStatusTo(state, content, owner, next.status, 1, next.duration, events);
  }
}

/** Apakah `owner` sedang melewatkan gilirannya (misalnya karena Pingsan). */
export function skipsTurn(
  state: MutableState,
  content: ContentIndex,
  owner: CombatantRef,
): boolean {
  return (combatantOf(state, owner)?.statuses ?? []).some(
    (status) => content.status(status.id).skipsTurn === true,
  );
}

// Hadiah

/**
 * Beri hadiah sebuah monster yang kalah: koin, XP (dikalikan `xpPercent`), dan
 * drop yang diundi satu per satu. Kemenangan penuh memakai 100 persen;
 * kemenangan instan (#21) lebih kecil, tetapi tetap memberi minimal 1 XP kalau
 * monsternya memberi XP.
 */
export function grantRewards(
  state: MutableState,
  content: ContentIndex,
  monsterId: string,
  xpPercent: number,
  events: GameEvent[],
): void {
  const monster = content.monster(monsterId);
  if (monster.coins > 0) addCoins(state, monster.coins, events);
  const xp =
    xpPercent >= 100 || monster.xp === 0
      ? monster.xp
      : Math.max(1, Math.floor((monster.xp * xpPercent) / 100));
  if (xp > 0) addXp(state, content, xp, events);
  for (const drop of monster.drops ?? []) {
    if (nextInt(state.rng, 1, 100) <= drop.chance) grantItem(state, content, drop.itemId, events);
  }
}

/**
 * Selesaikan musuh yang HP-nya 0: catat kekalahannya, beri hadiah, lalu
 * keluarkan dari battle. Berjalan dalam urutan slot supaya undian drop selalu
 * sama untuk state yang sama. Bala bantuan yang kalah memberi hadiah yang sama
 * dengan musuh utama.
 */
export function settleDefeats(
  state: MutableState,
  content: ContentIndex,
  events: GameEvent[],
): void {
  const battle = state.battle;
  if (!battle) return;
  const fallen = battle.enemies.filter((enemy) => enemy.hp <= 0);
  for (const enemy of fallen) {
    battle.enemies.splice(battle.enemies.indexOf(enemy), 1);
    events.push({ type: 'enemyDefeated', slot: enemy.slot, monsterId: enemy.monsterId });
    state.stats.monstersDefeated += 1;
    grantRewards(state, content, enemy.monsterId, 100, events);
  }
}
