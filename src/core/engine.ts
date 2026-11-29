import type { Action, ActionError, ActionResult, GameEvent } from './actions';
import { checkBattleAction, performBattleAction, startBattle } from './battle';
import { addCoins, gainShield, HERO_REF, healCombatant, type MutableState } from './combat';
import type { CardDef, ContentIndex } from './content';
import { generateRegionDeck } from './deck';
import { cloneAsDraft } from './draft';
import { runTriggers } from './effect-runner';
import type { Occurrence } from './effects';
import { advanceBoard, endRun } from './flow';
import { createRng } from './rng';
import {
  BOARD_COLUMNS,
  CENTER_COLUMN,
  HERO_BASE_MAX_HP,
  HERO_BASE_STATS,
  INVENTORY_LIMIT,
  VISIBLE_ROWS,
} from './rules';
import type { GameState, HeroStats } from './state';

/** Bekal awal hero. Nantinya ditentukan kelas dan latar belakang (#24, #25). */
export interface HeroStart {
  /** Stat yang berbeda dari `HERO_BASE_STATS`. */
  readonly stats?: Partial<HeroStats>;
  readonly maxHp?: number;
  /** Item habis pakai di inventory, paling banyak `INVENTORY_LIMIT`. */
  readonly consumables?: readonly string[];
  /** Skill yang dikuasai. */
  readonly skills?: readonly string[];
}

export interface GameConfig {
  /**
   * Seed run. Core tidak boleh membuat keacakan sendiri, jadi seed selalu
   * datang dari luar (layar judul, simulator, atau host co-op).
   */
  readonly seed: string;
  /** Wilayah yang dimainkan. */
  readonly regionId: string;
  /** Bekal awal hero; tanpa ini hero membawa stat dasar dan tangan kosong. */
  readonly hero?: HeroStart;
}

/** State awal sebuah run baru: dek wilayah disusun dan tiga baris pertama dibuka. */
export function createGame(config: GameConfig, content: ContentIndex): GameState {
  const region = content.region(config.regionId);
  const rng = cloneAsDraft(createRng(config.seed));
  const deck = generateRegionDeck(region, content, rng);
  const rows = deck.splice(0, VISIBLE_ROWS);

  const start = config.hero ?? {};
  const consumables = [...(start.consumables ?? [])];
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
  const skills = [...(start.skills ?? [])];
  for (const skillId of skills) content.skill(skillId);
  const maxHp = start.maxHp ?? HERO_BASE_MAX_HP;

  return {
    seed: config.seed,
    rng,
    phase: 'exploring',
    outcome: null,
    regionId: region.id,
    depth: 0,
    hero: {
      hp: maxHp,
      maxHp,
      shield: 0,
      coins: 0,
      xp: 0,
      column: CENTER_COLUMN,
      stats: { ...HERO_BASE_STATS, ...start.stats },
      items: [],
      consumables,
      skills,
      statuses: [],
    },
    board: { rows, deck },
    battle: null,
    stats: { cardsTaken: 0, monstersDefeated: 0 },
  };
}

function checkPickCard(
  state: GameState,
  action: Extract<Action, { type: 'pickCard' }>,
): ActionError | null {
  const column: unknown = action.column;
  if (
    typeof column !== 'number' ||
    !Number.isInteger(column) ||
    column < 0 ||
    column >= BOARD_COLUMNS
  ) {
    return {
      code: 'invalid_column',
      message: `Kolom harus bilangan bulat 0 sampai ${BOARD_COLUMNS - 1}, tetapi nilainya ${String(column)}.`,
    };
  }
  if (!state.board.rows[0]?.[column]) {
    return {
      code: 'empty_slot',
      message: `Tidak ada kartu di kolom ${column} pada baris terdepan.`,
    };
  }
  if (Math.abs(column - state.hero.column) > 1) {
    return {
      code: 'out_of_reach',
      message: `Kolom ${column} tidak terjangkau dari kolom ${state.hero.column}; hero hanya bisa memilih kolomnya sendiri atau kolom di sebelahnya.`,
    };
  }
  return null;
}

/** Jenis action yang sah di papan (`exploring`) dan di battle. */
const BOARD_ACTIONS: readonly Action['type'][] = ['pickCard'];
const BATTLE_ACTIONS: readonly Action['type'][] = [
  'attack',
  'defend',
  'useItem',
  'useSkill',
  'endTurn',
];

/**
 * Periksa apakah `action` sah pada `state`. Mengembalikan `null` kalau sah,
 * atau alasan penolakannya. Action bisa datang dari jaringan, jadi bentuknya
 * ikut diperiksa saat berjalan dan tidak hanya mengandalkan tipe.
 */
export function checkAction(
  state: GameState,
  action: Action,
  content: ContentIndex,
): ActionError | null {
  const raw: unknown = action;
  if (typeof raw !== 'object' || raw === null || typeof (raw as Action).type !== 'string') {
    return {
      code: 'malformed_action',
      message: 'Action harus berupa objek dengan `type` bertipe string.',
    };
  }
  if (![...BOARD_ACTIONS, ...BATTLE_ACTIONS].includes(action.type)) {
    return {
      code: 'unknown_action',
      message: `Jenis action tidak dikenal: "${(raw as { type: string }).type}".`,
    };
  }

  if (state.phase === 'ended') {
    return {
      code: 'run_ended',
      message: 'Run sudah berakhir; tidak ada action yang bisa dilakukan lagi.',
    };
  }
  if (state.phase === 'battle') return checkBattleAction(state, action, content);

  if (action.type === 'pickCard') return checkPickCard(state, action);
  return {
    code: 'not_in_battle',
    message: `Action "${action.type}" hanya bisa dipakai saat battle; sekarang hero sedang menjelajah.`,
  };
}

/** Semua action yang sah saat ini. Kosong kalau run sudah berakhir. */
export function legalActions(state: GameState, content: ContentIndex): Action[] {
  const candidates: Action[] = [];
  if (state.phase === 'exploring') {
    for (let column = 0; column < BOARD_COLUMNS; column++) {
      candidates.push({ type: 'pickCard', column });
    }
  } else if (state.phase === 'battle' && state.battle) {
    const slots = state.battle.enemies.filter((enemy) => enemy.hp > 0).map((enemy) => enemy.slot);
    for (const target of slots) candidates.push({ type: 'attack', target });
    candidates.push({ type: 'defend' });
    for (const itemId of new Set(state.hero.consumables)) {
      candidates.push({ type: 'useItem', itemId });
    }
    for (const skillId of state.hero.skills) {
      if (content.skill(skillId).target === 'enemy') {
        for (const target of slots) candidates.push({ type: 'useSkill', skillId, target });
      } else {
        candidates.push({ type: 'useSkill', skillId });
      }
    }
    candidates.push({ type: 'endTurn' });
  }
  return candidates.filter((action) => checkAction(state, action, content) === null);
}

/**
 * Satu-satunya jalan untuk mengubah state. `state` masukan tidak disentuh;
 * hasilnya state baru beserta daftar event, atau penolakan dengan alasannya.
 */
export function applyAction(state: GameState, action: Action, content: ContentIndex): ActionResult {
  const error = checkAction(state, action, content);
  if (error) return { ok: false, error };

  const draft = cloneAsDraft(state);
  const events: GameEvent[] = [];
  if (action.type === 'pickCard') pickCard(draft, action.column, content, events);
  else performBattleAction(draft, content, action, events);
  return { ok: true, state: draft, events };
}

function pickCard(
  state: MutableState,
  column: number,
  content: ContentIndex,
  events: GameEvent[],
): void {
  const cardId = state.board.rows[0]?.[column];
  if (!cardId) throw new Error(`pickCard: kolom ${column} kosong padahal sudah lolos pemeriksaan`);
  const card = content.card(cardId);

  events.push({ type: 'cardPicked', column, cardId });
  state.stats.cardsTaken += 1;

  // Kartunya selesai lebih dulu; aturan item dan status baru menyala sesudahnya.
  const occurrences = resolveCard(state, card, events);
  occurrences.push({ type: 'cardTaken', cardKind: card.kind });
  runTriggers(state, occurrences, content, events);
  if (state.hero.hp === 0) {
    endRun(state, 'lost', events);
    return;
  }

  // Kartu monster membuka battle; papan baru maju setelah hero menang.
  if (card.kind === 'monster') {
    startBattle(state, content, column, events);
    return;
  }
  advanceBoard(state, column, events);
}

/** Selesaikan kartu non-monster. Mengembalikan kejadian yang dipicunya, untuk dilaporkan ke mesin efek. */
function resolveCard(state: MutableState, card: CardDef, events: GameEvent[]): Occurrence[] {
  switch (card.kind) {
    case 'monster':
      // Monster diselesaikan lewat battle (`startBattle`), bukan di sini.
      return [];
    case 'potion':
      healCombatant(state, HERO_REF, card.heal, events);
      return [];
    case 'shield':
      gainShield(state, HERO_REF, card.shield, events);
      return [];
    case 'coin':
      addCoins(state, card.coins, events);
      return [];
  }
}
