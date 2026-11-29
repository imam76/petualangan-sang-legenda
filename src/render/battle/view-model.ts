import type {
  ActiveStatus,
  CombatantRef,
  ContentIndex,
  GameEvent,
  GameState,
  Intent,
  PendingEnemy,
} from '../../core';

/**
 * Bentuk state battle yang dibutuhkan tampilan, dan cara memajukannya satu
 * event demi satu event. Animasi memutar event berurutan; tiap event mengubah
 * model ini sehingga layar selalu menunjukkan keadaan di tengah giliran musuh
 * (bukan langsung hasil akhirnya). Hasil lipatan semua event dari satu action
 * selalu sama dengan `viewOf(state sesudahnya)`; itu dijaga test.
 */

/** Status di tampilan; boleh diubah karena model ini hanya salinan kerja. */
export interface ViewStatus {
  id: string;
  potency: number;
  duration: number;
}

export interface ViewHero {
  hp: number;
  maxHp: number;
  shield: number;
  tempShield: number;
  coins: number;
  xp: number;
  level: number;
  statuses: ViewStatus[];
}

export interface ViewEnemy {
  slot: number;
  monsterId: string;
  hp: number;
  maxHp: number;
  shield: number;
  statuses: ViewStatus[];
  intent: Intent;
}

export interface BattleViewModel {
  round: number;
  hero: ViewHero;
  /** Musuh yang sedang bertarung, urut menurut slot. */
  enemies: ViewEnemy[];
  /** Bala bantuan yang belum masuk. */
  reinforcements: PendingEnemy[];
  consumables: string[];
}

const copyStatuses = (statuses: readonly ActiveStatus[]): ViewStatus[] =>
  statuses.map((status) => ({ ...status }));

/** Model dari state yang sedang dalam battle; `null` di luar battle. */
export function viewOf(state: GameState): BattleViewModel | null {
  const battle = state.battle;
  if (!battle) return null;
  const hero = state.hero;
  return {
    round: battle.round,
    hero: {
      hp: hero.hp,
      maxHp: hero.maxHp,
      shield: hero.shield,
      tempShield: battle.tempShield,
      coins: hero.coins,
      xp: hero.xp,
      level: hero.level,
      statuses: copyStatuses(hero.statuses),
    },
    enemies: battle.enemies.map((enemy) => ({
      slot: enemy.slot,
      monsterId: enemy.monsterId,
      hp: enemy.hp,
      maxHp: enemy.maxHp,
      shield: enemy.shield,
      statuses: copyStatuses(enemy.statuses),
      intent: { ...enemy.intent },
    })),
    reinforcements: battle.reinforcements.map((pending) => ({ ...pending })),
    consumables: [...hero.consumables],
  };
}

export function cloneModel(model: BattleViewModel): BattleViewModel {
  return {
    round: model.round,
    hero: { ...model.hero, statuses: copyStatuses(model.hero.statuses) },
    enemies: model.enemies.map((enemy) => ({
      ...enemy,
      statuses: copyStatuses(enemy.statuses),
      intent: { ...enemy.intent },
    })),
    reinforcements: model.reinforcements.map((pending) => ({ ...pending })),
    consumables: [...model.consumables],
  };
}

function statusesOf(model: BattleViewModel, target: CombatantRef): ViewStatus[] | null {
  if (target.side === 'hero') return model.hero.statuses;
  return model.enemies.find((enemy) => enemy.slot === target.slot)?.statuses ?? null;
}

/** Majukan `model` sebesar satu event. Event yang tidak memengaruhi tampilan diabaikan. */
export function applyEvent(model: BattleViewModel, event: GameEvent, content: ContentIndex): void {
  const enemy = (slot: number) => model.enemies.find((candidate) => candidate.slot === slot);

  switch (event.type) {
    case 'heroDamaged':
      model.hero.hp = event.hp;
      model.hero.shield = event.shield;
      model.hero.tempShield = event.tempShield;
      return;
    case 'heroHealed':
      model.hero.hp = event.hp;
      return;
    case 'shieldGained':
      model.hero.shield = event.shield;
      return;
    case 'tempShieldGained':
      model.hero.tempShield = event.tempShield;
      return;
    case 'tempShieldExpired':
      model.hero.tempShield = 0;
      return;
    case 'coinsGained':
      model.hero.coins = event.coins;
      return;
    case 'xpGained':
      model.hero.xp = event.xp;
      return;
    case 'levelUp':
      model.hero.level = event.level;
      model.hero.maxHp = event.maxHp;
      model.hero.hp = event.hp;
      return;
    case 'statChanged':
      if (event.stat === 'maxHp') {
        // Menambah HP maksimum menambah HP sebesar yang sama; menguranginya memotong HP.
        if (event.delta > 0) model.hero.hp += event.delta;
        model.hero.maxHp = event.value;
        model.hero.hp = Math.min(model.hero.hp, model.hero.maxHp);
      }
      return;
    case 'itemGained':
      if (content.item(event.itemId).kind === 'consumable') model.consumables.push(event.itemId);
      return;
    case 'itemUsed': {
      const index = model.consumables.indexOf(event.itemId);
      if (index >= 0) model.consumables.splice(index, 1);
      return;
    }
    case 'statusApplied': {
      const statuses = statusesOf(model, event.target);
      const existing = statuses?.find((status) => status.id === event.status);
      if (existing) {
        existing.potency = event.potency;
        existing.duration = event.duration;
      } else {
        statuses?.push({ id: event.status, potency: event.potency, duration: event.duration });
      }
      return;
    }
    case 'statusRemoved': {
      const statuses = statusesOf(model, event.target);
      const index = statuses?.findIndex((status) => status.id === event.status) ?? -1;
      if (statuses && index >= 0) statuses.splice(index, 1);
      return;
    }
    case 'statusTicked': {
      const status = statusesOf(model, event.target)?.find((s) => s.id === event.status);
      if (status) status.duration = event.duration;
      return;
    }
    case 'roundStarted':
      model.round = event.round;
      return;
    case 'enemyDamaged': {
      const target = enemy(event.slot);
      if (target) {
        target.hp = event.hp;
        target.shield = event.shield;
      }
      return;
    }
    case 'enemyHealed': {
      const target = enemy(event.slot);
      if (target) target.hp = event.hp;
      return;
    }
    case 'enemyShieldGained': {
      const target = enemy(event.slot);
      if (target) target.shield = event.shield;
      return;
    }
    case 'enemyShieldExpired': {
      const target = enemy(event.slot);
      if (target) target.shield = 0;
      return;
    }
    case 'intentChosen': {
      const target = enemy(event.slot);
      if (target) target.intent = { ...event.intent };
      return;
    }
    case 'enemyJoined': {
      model.reinforcements = model.reinforcements.filter((pending) => pending.slot !== event.slot);
      const monster = content.monster(event.monsterId);
      model.enemies.push({
        slot: event.slot,
        monsterId: event.monsterId,
        hp: monster.maxHp,
        maxHp: monster.maxHp,
        shield: 0,
        statuses: [],
        // Diganti `intentChosen` yang menyusul seketika.
        intent: { kind: 'attack', damage: monster.attack },
      });
      model.enemies.sort((a, b) => a.slot - b.slot);
      return;
    }
    case 'enemyDefeated':
      model.enemies = model.enemies.filter((candidate) => candidate.slot !== event.slot);
      return;
    default:
      return;
  }
}

/** Lipat `events` ke salinan `model`. */
export function foldEvents(
  model: BattleViewModel,
  events: readonly GameEvent[],
  content: ContentIndex,
): BattleViewModel {
  const next = cloneModel(model);
  for (const event of events) applyEvent(next, event, content);
  return next;
}
