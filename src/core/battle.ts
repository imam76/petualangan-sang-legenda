import type { Action, ActionError, GameEvent } from './actions';
import {
  applyStatusTo,
  attackDamage,
  clearStatuses,
  dealDamage,
  enemyRef,
  findEnemy,
  gainShield,
  grantRewards,
  HERO_REF,
  type MutableState,
  skipsTurn,
  tickStatuses,
} from './combat';
import type { ContentIndex } from './content';
import { runEffects, runTriggers } from './effect-runner';
import type { Effect } from './effects';
import { advanceBoard, endRun } from './flow';
import { heroSkills } from './hero';
import { chooseIntent, freeSlot } from './intent';
import { consumeCarried } from './inventory';
import {
  DEFEND_BASE_SHIELD,
  HERO_ACTIONS_PER_TURN,
  REINFORCEMENT_ROUND,
  WEAPON_DICE,
} from './rules';
import type { BattleState, GameState, PendingEnemy } from './state';

/**
 * Battle turn-based. Pemain memilih kartu monster di papan (atau sebuah pilihan
 * di kartu event); battle berjalan sebagai bagian dari `GameState`
 * (`state.battle`) sampai hero menang (papan maju, atau naskah event berlanjut)
 * atau kalah (run berakhir).
 *
 * Satu ronde: giliran hero (2 aksi), lalu giliran tiap musuh menurut slot,
 * lalu cek menang atau kalah. Semua giliran musuh dijalankan seketika oleh
 * action hero yang mengakhiri gilirannya, jadi di antara dua action state
 * selalu menunggu hero.
 */

/** Serang: dadu senjata ditambah Kekuatan, mengenai satu musuh. */
const ATTACK_EFFECTS: readonly Effect[] = [
  {
    type: 'damage',
    target: 'foe',
    amount: { dice: WEAPON_DICE, stat: 'strength' },
    attack: true,
  },
];

/** Bertahan: Perisai sementara sebesar nilai dasar ditambah Kelincahan. */
const DEFEND_EFFECTS: readonly Effect[] = [
  { type: 'gainTempShield', amount: { flat: DEFEND_BASE_SHIELD, stat: 'agility' } },
];

/** Jaring pengaman: satu panggilan tidak mungkin melewati ronde sebanyak ini tanpa menunggu hero. */
const MAX_ROUNDS_PER_CALL = 100;

export interface BattlePreview {
  /** Musuh yang dipilih; langsung bertarung di ronde 1. */
  readonly main: PendingEnemy;
  /** Monster tetangga di baris yang sama; menyusul di ronde ke-2. */
  readonly reinforcements: readonly PendingEnemy[];
}

/**
 * Siapa saja yang akan ada di battle kalau kartu monster di `column` dipilih,
 * atau `null` kalau kolom itu bukan kartu monster di baris terdepan. Dipakai
 * pratinjau sebelum konfirmasi dan juga untuk memulai battle yang sebenarnya,
 * jadi keduanya selalu sama.
 */
export function previewBattle(
  state: Pick<GameState, 'board'>,
  content: ContentIndex,
  column: number,
): BattlePreview | null {
  const row = state.board.rows[0];
  const monsterAt = (at: number): PendingEnemy | null => {
    const cardId = row?.[at];
    if (!cardId) return null;
    const card = content.card(cardId);
    return card.kind === 'monster' ? { slot: at, monsterId: card.monsterId } : null;
  };

  const main = monsterAt(column);
  if (!main) return null;
  const reinforcements = [monsterAt(column - 1), monsterAt(column + 1)]
    .filter((enemy): enemy is PendingEnemy => enemy !== null)
    .sort((a, b) => a.slot - b.slot);
  return { main, reinforcements };
}

/**
 * Apakah kartu monster di `column` dilewati cepat (#21): hero menang tanpa battle.
 * Hanya monster biasa tanpa bala bantuan, dan hanya kalau level hero cukup jauh
 * di atas level monster. Elite dan boss tidak pernah dilewati. Tampilan memakai
 * fungsi ini juga untuk menandai kartunya di papan.
 */
export function isQuickWin(
  state: Pick<GameState, 'board' | 'hero'>,
  content: ContentIndex,
  column: number,
): boolean {
  const preview = previewBattle(state, content, column);
  if (!preview || preview.reinforcements.length > 0) return false;
  return outclassed(state.hero, content, preview.main.monsterId);
}

/** Monster biasa yang levelnya cukup jauh di bawah hero: dilewati cepat, dan tidak menyerang saat dilewati. */
function outclassed(
  hero: Pick<GameState['hero'], 'level'>,
  content: ContentIndex,
  monsterId: string,
): boolean {
  const monster = content.monster(monsterId);
  if (monster.tier !== 'normal') return false;
  return hero.level - monster.level >= content.db.progression.quickWinLevelGap;
}

/** Satu monster yang menyerang hero saat hero melangkah melewatinya. */
export interface PassingAttack {
  /** Kolom kartu monster di baris terdepan. */
  readonly column: number;
  readonly monsterId: string;
  /** Damage sebelum diserap Perisai, sesudah dipengaruhi status hero. */
  readonly damage: number;
}

/**
 * Monster yang menyerang sekali kalau hero memilih kartu di `column`: monster di
 * baris terdepan yang bersebelahan langsung dengan kartu itu, karena hero melangkah
 * ke dalam jangkauannya, kecuali yang terlalu lemah untuk melawan (selisih level
 * lewati cepat). Besarnya Serang monster itu. Papan memakai fungsi ini untuk
 * peringatan sebelum memilih, dan `pickCard` untuk serangan yang sebenarnya, jadi
 * keduanya selalu sama.
 */
export function passingAttacks(
  state: Pick<GameState, 'board' | 'hero'>,
  content: ContentIndex,
  column: number,
): PassingAttack[] {
  const row = state.board.rows[0];
  const chosen = row?.[column];
  // Memilih monster: tetangganya ikut battle sebagai bala bantuan, bukan menyerang saat lewat.
  if (!row || !chosen || content.card(chosen).kind === 'monster') return [];
  const attacks: PassingAttack[] = [];
  for (const at of [column - 1, column + 1]) {
    const cardId = row[at];
    if (!cardId) continue;
    const card = content.card(cardId);
    if (card.kind !== 'monster' || outclassed(state.hero, content, card.monsterId)) continue;
    const { attack } = content.monster(card.monsterId);
    attacks.push({
      column: at,
      monsterId: card.monsterId,
      damage: attackDamage(content, [], state.hero.statuses, attack),
    });
  }
  return attacks;
}

/**
 * Selesaikan kartu monster di `column` tanpa battle: hadiah dengan XP yang
 * dikurangi, lalu papan maju. Pemanggil sudah memastikan `isQuickWin`.
 */
export function resolveQuickWin(
  state: MutableState,
  content: ContentIndex,
  column: number,
  events: GameEvent[],
): void {
  const preview = previewBattle(state, content, column);
  if (!preview) throw new Error(`resolveQuickWin: kolom ${column} bukan kartu monster`);
  events.push({ type: 'battleSkipped', column, monsterId: preview.main.monsterId });
  state.stats.monstersDefeated += 1;
  grantRewards(
    state,
    content,
    preview.main.monsterId,
    content.db.progression.quickWinXpPercent,
    events,
  );
  advanceBoard(state, content, column, events);
}

/** Tambahkan musuh ke battle di `slot`, urut menurut slot, dengan HP penuh dan niat pertamanya. */
function addEnemy(
  state: MutableState,
  content: ContentIndex,
  slot: number,
  monsterId: string,
  /** Ronde tempat musuh ini pertama kali bergerak. */
  round: number,
  events: GameEvent[],
): void {
  const battle = state.battle;
  if (!battle) throw new Error('addEnemy dipanggil di luar battle');
  const monster = content.monster(monsterId);
  const enemy = {
    slot,
    monsterId,
    hp: monster.maxHp,
    maxHp: monster.maxHp,
    shield: 0,
    statuses: [],
    // Diganti `chooseIntent` seketika; patternIndex -1 memastikan pola dimulai dari awal.
    intent: { kind: 'attack' as const, damage: monster.attack },
    patternIndex: -1,
    step: 0,
  };
  const index = battle.enemies.findIndex((other) => other.slot > slot);
  battle.enemies.splice(index === -1 ? battle.enemies.length : index, 0, enemy);
  const added = findEnemy(state, slot);
  if (added) chooseIntent(state, content, added, events, { round });
}

/**
 * Mulai battle melawan kartu monster di `column`. Hero lalu langsung
 * mendapat giliran pertamanya.
 */
export function startBattle(
  state: MutableState,
  content: ContentIndex,
  column: number,
  events: GameEvent[],
): void {
  const preview = previewBattle(state, content, column);
  if (!preview) throw new Error(`startBattle: kolom ${column} bukan kartu monster`);
  beginBattle(state, content, { origin: 'board', column, ...preview }, events);
}

/** Siapa yang bertarung dan dari mana battle-nya datang. */
export interface BattleSetup extends BattlePreview {
  readonly origin: BattleState['origin'];
  /** Kolom kartu yang memulai battle; hero pindah ke sini sesudahnya. */
  readonly column: number;
}

/**
 * Mulai battle dengan susunan musuh `setup`. Dipakai kartu monster di papan
 * (`startBattle`) dan pilihan di kartu event (`story.ts`). Battle yang datang
 * dari event tidak memajukan papan saat menang; naskahnya yang dilanjutkan.
 */
export function beginBattle(
  state: MutableState,
  content: ContentIndex,
  setup: BattleSetup,
  events: GameEvent[],
): void {
  const { column } = setup;
  const preview = { main: setup.main, reinforcements: setup.reinforcements };
  state.phase = 'battle';
  state.battle = {
    origin: setup.origin,
    column,
    round: 1,
    actionsLeft: HERO_ACTIONS_PER_TURN,
    tempShield: 0,
    cooldowns: {},
    enemies: [],
    reinforcements: preview.reinforcements.map((pending) => ({ ...pending })),
  };
  events.push({
    type: 'battleStarted',
    column,
    enemies: [{ ...preview.main }],
    reinforcements: preview.reinforcements.map((pending) => ({ ...pending })),
  });
  events.push({ type: 'roundStarted', round: 1 });
  addEnemy(state, content, preview.main.slot, preview.main.monsterId, 1, events);

  runTriggers(state, [{ type: 'battleStart' }], content, events);
  if (checkOutcome(state, content, events)) return;
  continueBattle(state, content, events, 'heroTurnStart');
}

// Menang dan kalah

function isWon(state: MutableState): boolean {
  const battle = state.battle;
  return battle !== null && battle.enemies.length === 0 && battle.reinforcements.length === 0;
}

/**
 * Periksa apakah battle sudah selesai dan, kalau ya, selesaikan: hero 0 HP
 * berarti kalah (run berakhir), semua musuh habis berarti menang. Mengembalikan
 * `true` kalau battle sudah berakhir.
 */
function checkOutcome(state: MutableState, content: ContentIndex, events: GameEvent[]): boolean {
  const battle = state.battle;
  if (state.phase !== 'battle' || !battle) return true;

  if (state.hero.hp <= 0) {
    events.push({ type: 'battleEnded', outcome: 'lost' });
    endRun(state, 'lost', events);
    return true;
  }
  if (!isWon(state)) return false;

  runTriggers(state, [{ type: 'battleEnd' }], content, events);
  if (state.hero.hp <= 0) {
    events.push({ type: 'battleEnded', outcome: 'lost' });
    endRun(state, 'lost', events);
    return true;
  }
  // Perisai sementara hilang bersama battle; status ikut dicabut.
  clearStatuses(state, HERO_REF, 'battleEnd', events);
  const { column, origin } = battle;
  state.battle = null;
  events.push({ type: 'battleEnded', outcome: 'won' });
  if (origin === 'event') {
    // Battle dari kartu event: papan belum maju. `engine.ts` melanjutkan naskahnya.
    state.phase = 'event';
    return true;
  }
  state.phase = 'exploring';
  advanceBoard(state, content, column, events);
  return true;
}

// Giliran

type Step = 'heroTurnStart' | 'heroTurnEnd';

/**
 * Jalankan battle dari `from` sampai menunggu pilihan hero atau sampai battle
 * berakhir. `heroTurnEnd`: giliran hero baru selesai, lanjut ke giliran musuh.
 * `heroTurnStart`: giliran hero baru akan dimulai.
 */
function continueBattle(
  state: MutableState,
  content: ContentIndex,
  events: GameEvent[],
  from: Step,
): void {
  let step = from;
  for (let guard = 0; guard < MAX_ROUNDS_PER_CALL; guard++) {
    if (state.phase !== 'battle') return;

    if (step === 'heroTurnEnd') {
      endHeroTurn(state, content, events);
      if (checkOutcome(state, content, events)) return;
      enemyPhase(state, content, events);
      if (checkOutcome(state, content, events)) return;
      startNextRound(state, content, events);
    }

    const outcome = beginHeroTurn(state, content, events);
    if (outcome === 'over' || outcome === 'ready') return;
    // Giliran hero dilewati (Pingsan); langsung ke akhir gilirannya.
    step = 'heroTurnEnd';
  }
  throw new Error(
    'Battle tidak pernah menunggu hero; ada status yang membuat hero selalu melewatkan giliran',
  );
}

function startNextRound(state: MutableState, content: ContentIndex, events: GameEvent[]): void {
  const battle = state.battle;
  if (!battle) return;
  battle.round += 1;
  events.push({ type: 'roundStarted', round: battle.round });

  if (battle.round === REINFORCEMENT_ROUND) {
    for (const pending of [...battle.reinforcements]) {
      events.push({
        type: 'enemyJoined',
        slot: pending.slot,
        monsterId: pending.monsterId,
        cause: 'reinforcement',
      });
      addEnemy(state, content, pending.slot, pending.monsterId, battle.round, events);
    }
    battle.reinforcements = [];
  }
}

/** Awal giliran hero. `skipped` kalau hero melewatkan gilirannya, `over` kalau battle berakhir. */
function beginHeroTurn(
  state: MutableState,
  content: ContentIndex,
  events: GameEvent[],
): 'ready' | 'skipped' | 'over' {
  const battle = state.battle;
  if (!battle) return 'over';

  battle.actionsLeft = HERO_ACTIONS_PER_TURN;
  if (battle.tempShield > 0) {
    events.push({ type: 'tempShieldExpired', amount: battle.tempShield });
    battle.tempShield = 0;
  }
  for (const [skillId, left] of Object.entries(battle.cooldowns)) {
    if (left <= 1) delete battle.cooldowns[skillId];
    else battle.cooldowns[skillId] = left - 1;
  }

  events.push({ type: 'turnStarted', actor: HERO_REF });
  runTriggers(state, [{ type: 'turnStart' }], content, events);
  if (checkOutcome(state, content, events)) return 'over';

  if (skipsTurn(state, content, HERO_REF)) {
    events.push({ type: 'turnSkipped', actor: HERO_REF });
    return 'skipped';
  }
  return 'ready';
}

/** Akhir giliran hero: aturan akhir giliran (racun), lalu durasi status berkurang. */
function endHeroTurn(state: MutableState, content: ContentIndex, events: GameEvent[]): void {
  runTriggers(state, [{ type: 'turnEnd' }], content, events);
  if (state.hero.hp <= 0) return;
  tickStatuses(state, content, HERO_REF, events);
  events.push({ type: 'turnEnded', actor: HERO_REF });
}

/** Giliran semua musuh, menurut slot. Musuh yang dipanggil di tengah jalan baru bergerak di ronde berikutnya. */
function enemyPhase(state: MutableState, content: ContentIndex, events: GameEvent[]): void {
  const slots = state.battle?.enemies.map((enemy) => enemy.slot) ?? [];
  for (const slot of slots) {
    if (state.phase !== 'battle') return;
    if (findEnemy(state, slot)) enemyTurn(state, content, slot, events);
    if (state.hero.hp <= 0) return;
  }
}

function enemyTurn(
  state: MutableState,
  content: ContentIndex,
  slot: number,
  events: GameEvent[],
): void {
  const ref = enemyRef(slot);
  const start = findEnemy(state, slot);
  if (!start) return;

  events.push({ type: 'turnStarted', actor: ref });
  if (start.shield > 0) {
    events.push({ type: 'enemyShieldExpired', slot, amount: start.shield });
    start.shield = 0;
  }
  runTriggers(state, [{ type: 'turnStart', actor: ref }], content, events);
  if (state.hero.hp <= 0 || !findEnemy(state, slot)) return;

  // Niat yang dibatalkan (musuh pingsan) hilang; musuh memilih niat baru di akhir gilirannya.
  let afterWindup = false;
  if (skipsTurn(state, content, ref)) {
    events.push({ type: 'turnSkipped', actor: ref });
  } else {
    const acting = findEnemy(state, slot);
    if (!acting) return;
    afterWindup = acting.intent.kind === 'windup';
    executeIntent(state, content, slot, events);
    if (state.hero.hp <= 0) return;
  }

  runTriggers(state, [{ type: 'turnEnd', actor: ref }], content, events);
  if (state.hero.hp <= 0) return;
  const finished = findEnemy(state, slot);
  // Musuh bisa kalah oleh efek di akhir gilirannya (racun).
  if (!finished) return;
  tickStatuses(state, content, ref, events);
  events.push({ type: 'turnEnded', actor: ref });
  chooseIntent(state, content, finished, events, {
    round: (state.battle?.round ?? 1) + 1,
    afterWindup,
  });
}

/** Jalankan niat musuh seperti yang tertulis di state. */
function executeIntent(
  state: MutableState,
  content: ContentIndex,
  slot: number,
  events: GameEvent[],
): void {
  const ref = enemyRef(slot);
  const enemy = findEnemy(state, slot);
  if (!enemy) return;
  const intent = { ...enemy.intent };
  events.push({ type: 'enemyActed', slot, intent });

  switch (intent.kind) {
    case 'attack':
    case 'heavyAttack':
      dealDamage(state, content, HERO_REF, intent.damage, { attacker: ref, attack: true }, events);
      runTriggers(state, [{ type: 'damageTaken' }], content, events);
      return;
    case 'windup':
      // Hanya mengumpulkan tenaga; serangnya di giliran berikutnya.
      return;
    case 'defend':
      gainShield(state, ref, intent.shield, events);
      return;
    case 'applyStatus':
      applyStatusTo(
        state,
        content,
        HERO_REF,
        intent.status,
        intent.potency,
        intent.duration,
        events,
      );
      return;
    case 'summon': {
      const free = freeSlot(state);
      // Kolom yang tadinya kosong bisa direbut musuh lain di giliran yang sama; panggilannya gagal.
      if (free === null) return;
      events.push({
        type: 'enemyJoined',
        slot: free,
        monsterId: intent.monsterId,
        cause: 'summon',
      });
      // Musuh yang dipanggil baru bergerak di ronde berikutnya.
      addEnemy(state, content, free, intent.monsterId, (state.battle?.round ?? 1) + 1, events);
      return;
    }
  }
}

// Aksi hero

/** Alasan `action` battle tidak sah sekarang, atau `null`. Hanya dipanggil saat `phase` adalah `battle`. */
export function checkBattleAction(
  state: GameState,
  action: Action,
  content: ContentIndex,
): ActionError | null {
  const battle = state.battle;
  if (!battle) {
    return { code: 'not_in_battle', message: 'Tidak sedang dalam battle.' };
  }
  const presentSlots = battle.enemies.filter((enemy) => enemy.hp > 0).map((enemy) => enemy.slot);
  const invalidTarget = (target: unknown): ActionError => ({
    code: 'invalid_target',
    message: `Target ${String(target)} bukan musuh yang sedang bertarung (yang ada: ${presentSlots.join(', ') || 'tidak ada'}).`,
  });

  switch (action.type) {
    case 'pickCard':
      return {
        code: 'in_battle',
        message: 'Battle sedang berlangsung; selesaikan dulu sebelum memilih kartu.',
      };
    case 'attack':
      return presentSlots.includes(action.target) ? null : invalidTarget(action.target);
    case 'defend':
    case 'endTurn':
      return null;
    case 'useItem':
      return typeof action.itemId === 'string' && state.hero.consumables.includes(action.itemId)
        ? null
        : {
            code: 'item_not_owned',
            message: `Hero tidak membawa item habis pakai ${JSON.stringify(action.itemId)}.`,
          };
    case 'useSkill': {
      if (
        typeof action.skillId !== 'string' ||
        !heroSkills(state.hero, content).includes(action.skillId)
      ) {
        return {
          code: 'unknown_skill',
          message: `Hero tidak menguasai skill ${JSON.stringify(action.skillId)}.`,
        };
      }
      const skill = content.skill(action.skillId);
      const cooldown = battle.cooldowns[skill.id] ?? 0;
      if (cooldown > 0) {
        return {
          code: 'skill_on_cooldown',
          message: `${skill.name} masih cooldown ${cooldown} giliran lagi.`,
        };
      }
      if (skill.actionCost > battle.actionsLeft) {
        return {
          code: 'not_enough_actions',
          message: `${skill.name} butuh ${skill.actionCost} aksi, sisa ${battle.actionsLeft}.`,
        };
      }
      if (skill.target === 'enemy' && !presentSlots.includes(action.target as number)) {
        return invalidTarget(action.target);
      }
      return null;
    }
    default:
      return null;
  }
}

/** Setelah sebuah aksi hero: cek menang atau kalah; kalau aksinya habis, giliran hero berakhir. */
function afterHeroAction(state: MutableState, content: ContentIndex, events: GameEvent[]): void {
  if (checkOutcome(state, content, events)) return;
  if ((state.battle?.actionsLeft ?? 0) <= 0) continueBattle(state, content, events, 'heroTurnEnd');
}

/** Jalankan action battle yang sudah lolos `checkBattleAction`. */
export function performBattleAction(
  state: MutableState,
  content: ContentIndex,
  action: Action,
  events: GameEvent[],
): void {
  const battle = state.battle;
  if (!battle) throw new Error('performBattleAction dipanggil di luar battle');

  switch (action.type) {
    case 'attack': {
      battle.actionsLeft -= 1;
      const produced = runEffects(
        state,
        content,
        ATTACK_EFFECTS,
        { owner: HERO_REF, potency: 1, foe: enemyRef(action.target), purpose: 'attack' },
        events,
      );
      runTriggers(state, produced, content, events);
      afterHeroAction(state, content, events);
      return;
    }
    case 'defend': {
      battle.actionsLeft -= 1;
      events.push({ type: 'defended' });
      const produced = runEffects(
        state,
        content,
        DEFEND_EFFECTS,
        { owner: HERO_REF, potency: 1, foe: null, purpose: 'effect' },
        events,
      );
      // Aturan "saat Bertahan" (misalnya tameng) menyala sesudah Perisai dasar Bertahan.
      runTriggers(state, [...produced, { type: 'defend' }], content, events);
      afterHeroAction(state, content, events);
      return;
    }
    case 'useItem': {
      battle.actionsLeft -= 1;
      consumeCarried(state, action.itemId);
      events.push({ type: 'itemUsed', itemId: action.itemId });
      const produced = runEffects(
        state,
        content,
        content.item(action.itemId).use ?? [],
        { owner: HERO_REF, potency: 1, foe: null, purpose: 'effect' },
        events,
      );
      runTriggers(state, produced, content, events);
      afterHeroAction(state, content, events);
      return;
    }
    case 'useSkill': {
      const skill = content.skill(action.skillId);
      battle.actionsLeft -= skill.actionCost;
      if (skill.cooldown > 0) battle.cooldowns[skill.id] = skill.cooldown;
      const target = skill.target === 'enemy' ? (action.target ?? null) : null;
      events.push({
        type: 'skillUsed',
        skillId: skill.id,
        target,
        cooldown: skill.cooldown,
      });
      const produced = runEffects(
        state,
        content,
        skill.effects,
        {
          owner: HERO_REF,
          potency: 1,
          foe: target === null ? null : enemyRef(target),
          purpose: 'skill',
        },
        events,
      );
      runTriggers(state, produced, content, events);
      afterHeroAction(state, content, events);
      return;
    }
    case 'endTurn':
      battle.actionsLeft = 0;
      continueBattle(state, content, events, 'heroTurnEnd');
      return;
    case 'pickCard':
      throw new Error('performBattleAction: pickCard bukan action battle');
  }
}
