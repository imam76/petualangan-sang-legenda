import type { DicePurpose, GameEvent } from './actions';
import {
  addCoins,
  addXp,
  applyStatusTo,
  combatantOf,
  dealDamage,
  findEnemy,
  foesOf,
  gainShield,
  gainTempShield,
  grantItem,
  HERO_REF,
  healCombatant,
  type MutableState,
  removeStatusFrom,
  resolveAmount,
  settleDefeats,
} from './combat';
import type { ContentIndex, PassiveDef } from './content';
import type { Effect, Occurrence, Rule, SourceKind } from './effects';
import { HERO_STAT_NAMES } from './effects';
import { activeItemIds, passiveAwake } from './hero';
import { EFFECT_CHAIN_LIMIT } from './rules';
import type { CombatantRef } from './state';

/** Siapa yang menjalankan efek, dan terhadap siapa efek `foe` berlaku. */
export interface EffectContext {
  /** Pemilik aturan atau pelaku skill; efek `self` mengenainya, dan stat yang dipakai adalah stat dia. */
  readonly owner: CombatantRef;
  /** Potensi status pemilik (1 untuk item dan skill). */
  readonly potency: number;
  /** Lawan terpilih untuk efek `foe`; `null` berarti efek `foe` dilewati. */
  readonly foe: CombatantRef | null;
  /** Untuk apa lemparan dadu dari efek-efek ini dicatat. */
  readonly purpose: DicePurpose;
}

/**
 * Siapa yang kena `effect`. Sasaran yang sudah tidak ada di battle (misalnya
 * musuh yang baru tumbang oleh efek sebelumnya) dilewati, supaya efek tidak
 * berputar tanpa sasaran.
 */
function targetsOf(state: MutableState, effect: Effect, context: EffectContext): CombatantRef[] {
  const target = 'target' in effect ? (effect.target ?? 'self') : 'self';
  const candidates =
    target === 'self'
      ? [context.owner]
      : target === 'foe'
        ? context.foe
          ? [context.foe]
          : []
        : foesOf(state, context.owner);
  return candidates.filter((ref) => combatantOf(state, ref) !== null);
}

/** Jalankan satu efek. Mengembalikan kejadian baru yang dipicunya, untuk diantrekan. */
function applyEffect(
  state: MutableState,
  content: ContentIndex,
  effect: Effect,
  context: EffectContext,
  events: GameEvent[],
): Occurrence[] {
  const hero = state.hero;
  const produced: Occurrence[] = [];
  const amountOf = (amount: Parameters<typeof resolveAmount>[2]) =>
    resolveAmount(
      state,
      content,
      amount,
      { owner: context.owner, potency: context.potency, purpose: context.purpose },
      events,
    );

  switch (effect.type) {
    case 'damage': {
      // Dadu dilempar sekali per efek; semua sasaran menerima angka dasar yang sama.
      const base = amountOf(effect.amount);
      for (const target of targetsOf(state, effect, context)) {
        const attacking = effect.attack === true;
        if (attacking && context.owner.side === 'hero' && target.side === 'enemy') {
          events.push({ type: 'heroAttacked', target: target.slot });
        }
        dealDamage(
          state,
          content,
          target,
          base,
          {
            attacker: context.owner,
            attack: attacking,
            pierceShield: effect.pierceShield === true,
          },
          events,
        );
        if (target.side === 'hero') produced.push({ type: 'damageTaken' });
        if (attacking && context.owner.side === 'hero' && target.side === 'enemy') {
          produced.push({ type: 'attack', target });
        }
      }
      settleDefeats(state, content, events);
      return produced;
    }
    case 'heal': {
      const amount = amountOf(effect.amount);
      for (const target of targetsOf(state, effect, context)) {
        healCombatant(state, target, amount, events);
      }
      return produced;
    }
    case 'gainShield': {
      const amount = amountOf(effect.amount);
      for (const target of targetsOf(state, effect, context)) {
        gainShield(state, target, amount, events);
      }
      return produced;
    }
    case 'gainTempShield': {
      const amount = amountOf(effect.amount);
      for (const target of targetsOf(state, effect, context)) {
        gainTempShield(state, target, amount, events);
      }
      return produced;
    }
    case 'gainCoins':
      addCoins(state, amountOf(effect.amount), events);
      return produced;
    case 'modifyStat': {
      if (effect.stat === 'maxHp') {
        const before = hero.maxHp;
        hero.maxHp = Math.max(1, before + effect.delta);
        const delta = hero.maxHp - before;
        // Menambah HP maksimum menambah HP sebesar yang sama; menguranginya memotong HP seperlunya.
        if (delta > 0) hero.hp += delta;
        hero.hp = Math.min(hero.hp, hero.maxHp);
        if (delta !== 0) {
          events.push({ type: 'statChanged', stat: effect.stat, delta, value: hero.maxHp });
        }
      } else if ((HERO_STAT_NAMES as readonly string[]).includes(effect.stat)) {
        // Stat hero tidak turun di bawah 0.
        const before = hero.stats[effect.stat];
        hero.stats[effect.stat] = Math.max(0, before + effect.delta);
        const delta = hero.stats[effect.stat] - before;
        if (delta !== 0) {
          events.push({
            type: 'statChanged',
            stat: effect.stat,
            delta,
            value: hero.stats[effect.stat],
          });
        }
      }
      return produced;
    }
    case 'applyStatus':
      for (const target of targetsOf(state, effect, context)) {
        applyStatusTo(
          state,
          content,
          target,
          effect.status,
          effect.potency ?? 1,
          effect.duration,
          events,
        );
      }
      return produced;
    case 'removeStatus':
      for (const target of targetsOf(state, effect, context)) {
        removeStatusFrom(state, target, effect.status, 'effect', events);
      }
      return produced;
    case 'giveItem':
      grantItem(state, content, effect.itemId, events);
      return produced;
    case 'gainXp':
      addXp(state, content, amountOf(effect.amount), events);
      return produced;
  }
}

/**
 * Jalankan daftar efek berurutan. Berhenti begitu hero tumbang. Mengembalikan
 * kejadian yang dipicunya; pemanggil meneruskannya ke `runTriggers` supaya
 * aturan yang bereaksi ikut menyala.
 */
export function runEffects(
  state: MutableState,
  content: ContentIndex,
  effects: readonly Effect[],
  context: EffectContext,
  events: GameEvent[],
): Occurrence[] {
  const produced: Occurrence[] = [];
  for (const effect of effects) {
    if (state.hero.hp === 0) break;
    produced.push(...applyEffect(state, content, effect, context, events));
  }
  return produced;
}

/** Aturan yang sedang aktif beserta pemiliknya. */
interface Source {
  readonly kind: SourceKind;
  readonly id: string;
  readonly owner: CombatantRef;
  readonly rules: readonly Rule[];
}

/**
 * Pemilik aturan yang ikut sebuah kejadian, dalam urutan tetap. Untuk giliran
 * musuh hanya status musuh itu yang ikut. Selain itu hero: item aktif (jimat
 * urut didapat, lalu equipment terpasang), lalu perk (urut dipilih), lalu
 * status (urut dari yang pertama terpasang). Urutan
 * inilah yang menentukan siapa menyala lebih dulu saat beberapa aturan cocok.
 */
function activeSources(
  state: MutableState,
  content: ContentIndex,
  occurrence: Occurrence,
): Source[] {
  const actor =
    occurrence.type === 'turnStart' || occurrence.type === 'turnEnd'
      ? (occurrence.actor ?? HERO_REF)
      : HERO_REF;

  if (actor.side === 'enemy') {
    const enemy = findEnemy(state, actor.slot);
    return (enemy?.statuses ?? []).map(
      (status): Source => ({
        kind: 'status',
        id: status.id,
        owner: actor,
        rules: content.status(status.id).rules,
      }),
    );
  }
  // Item dan perk yang masih tertidur (`activeWhen` belum terpenuhi) tidak menyala.
  const rulesOf = (passive: PassiveDef) =>
    passiveAwake(state.hero, passive) ? (passive.rules ?? []) : [];
  return [
    ...activeItemIds(state.hero).map(
      (id): Source => ({ kind: 'item', id, owner: HERO_REF, rules: rulesOf(content.item(id)) }),
    ),
    ...state.hero.perks.map(
      (id): Source => ({ kind: 'perk', id, owner: HERO_REF, rules: rulesOf(content.perk(id)) }),
    ),
    ...state.hero.statuses.map(
      (status): Source => ({
        kind: 'status',
        id: status.id,
        owner: HERO_REF,
        rules: content.status(status.id).rules,
      }),
    ),
  ];
}

/** Potensi pemilik aturan sekarang, atau `null` kalau ia sudah tidak aktif. Item selalu berpotensi 1. */
function currentPotency(state: MutableState, source: Source): number | null {
  if (source.kind === 'item') return activeItemIds(state.hero).includes(source.id) ? 1 : null;
  if (source.kind === 'perk') return state.hero.perks.includes(source.id) ? 1 : null;
  const statuses =
    source.owner.side === 'hero'
      ? state.hero.statuses
      : (findEnemy(state, source.owner.slot)?.statuses ?? []);
  return statuses.find((status) => status.id === source.id)?.potency ?? null;
}

function matches(rule: Rule, occurrence: Occurrence): boolean {
  if (rule.on !== occurrence.type) return false;
  if (rule.on === 'cardTaken' && occurrence.type === 'cardTaken') {
    return rule.cardKind === undefined || rule.cardKind === occurrence.cardKind;
  }
  return true;
}

interface Pending {
  readonly occurrence: Occurrence;
  /** Berapa lapis pemicu di belakangnya; kejadian dari aturan game bernomor 0. */
  readonly depth: number;
}

/**
 * Laporkan kejadian ke mesin: semua aturan yang cocok menyala, dan efeknya
 * ditulis ke `state` dan `events`.
 *
 * Urutannya selalu sama untuk state yang sama:
 * - Kejadian diproses antre (FIFO). Efek yang memicu kejadian baru tidak
 *   langsung menjalankannya; kejadian itu antre di belakang yang sudah menunggu.
 * - Untuk satu kejadian: item lebih dulu (urut dimiliki), lalu status (urut
 *   terpasang); di tiap pemilik, aturan menurut urutan di data; di tiap aturan,
 *   efek berurutan.
 * - Daftar aturan yang cocok ditetapkan saat kejadiannya diproses. Pemilik
 *   yang sudah lepas sebelum gilirannya (misalnya status dicabut efek di
 *   depannya) tidak menyala; yang baru terpasang baru ikut kejadian berikutnya.
 * - Rantai dibatasi `EFFECT_CHAIN_LIMIT` lapis; kejadian yang melewatinya
 *   dibuang dan dicatat sebagai `chainLimitReached`.
 * - Begitu HP hero 0, mesin berhenti seketika: tidak ada aturan atau efek
 *   lagi yang berjalan, dan antreannya dibuang.
 */
export function runTriggers(
  state: MutableState,
  occurrences: readonly Occurrence[],
  content: ContentIndex,
  events: GameEvent[],
): void {
  const queue: Pending[] = occurrences.map((occurrence) => ({ occurrence, depth: 0 }));

  for (let next = 0; next < queue.length; next++) {
    const pending = queue[next];
    if (!pending || state.hero.hp === 0) return;
    const { occurrence, depth } = pending;

    const due = activeSources(state, content, occurrence).flatMap((source) =>
      source.rules.filter((rule) => matches(rule, occurrence)).map((rule) => ({ source, rule })),
    );

    for (const { source, rule } of due) {
      const potency = currentPotency(state, source);
      if (potency === null) continue;
      events.push({
        type: 'ruleTriggered',
        sourceKind: source.kind,
        sourceId: source.id,
        owner: source.owner,
        trigger: occurrence.type,
      });
      const context: EffectContext = {
        owner: source.owner,
        potency,
        // Aturan musuh melawan hero; aturan hero melawan yang sedang diserang.
        foe:
          source.owner.side === 'enemy'
            ? HERO_REF
            : occurrence.type === 'attack'
              ? (occurrence.target ?? null)
              : null,
        purpose: 'effect',
      };
      for (const effect of rule.effects) {
        if (state.hero.hp === 0) return;
        for (const produced of applyEffect(state, content, effect, context, events)) {
          if (depth + 1 > EFFECT_CHAIN_LIMIT) {
            events.push({ type: 'chainLimitReached', trigger: produced.type });
          } else {
            queue.push({ occurrence: produced, depth: depth + 1 });
          }
        }
      }
    }
  }
}
