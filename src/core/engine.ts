import type { Action, ActionError, ActionResult, GameEvent } from './actions';
import type { CardDef, ContentIndex } from './content';
import { generateRegionDeck } from './deck';
import { cloneAsDraft, type Draft } from './draft';
import { createRng } from './rng';
import { BOARD_COLUMNS, CENTER_COLUMN, HERO_BASE_MAX_HP, VISIBLE_ROWS } from './rules';
import type { GameState, RunOutcome } from './state';

export interface GameConfig {
  /**
   * Seed run. Core tidak boleh membuat keacakan sendiri, jadi seed selalu
   * datang dari luar (layar judul, simulator, atau host co-op).
   */
  readonly seed: string;
  /** Wilayah yang dimainkan. */
  readonly regionId: string;
}

/** State awal sebuah run baru: dek wilayah disusun dan tiga baris pertama dibuka. */
export function createGame(config: GameConfig, content: ContentIndex): GameState {
  const region = content.region(config.regionId);
  const rng = cloneAsDraft(createRng(config.seed));
  const deck = generateRegionDeck(region, content, rng);
  const rows = deck.splice(0, VISIBLE_ROWS);

  return {
    seed: config.seed,
    rng,
    phase: 'exploring',
    outcome: null,
    regionId: region.id,
    depth: 0,
    hero: {
      hp: HERO_BASE_MAX_HP,
      maxHp: HERO_BASE_MAX_HP,
      shield: 0,
      coins: 0,
      column: CENTER_COLUMN,
    },
    board: { rows, deck },
    stats: { cardsTaken: 0, monstersDefeated: 0 },
  };
}

/**
 * Periksa apakah `action` sah pada `state`. Mengembalikan `null` kalau sah,
 * atau alasan penolakannya. Action bisa datang dari jaringan, jadi bentuknya
 * ikut diperiksa saat berjalan dan tidak hanya mengandalkan tipe.
 */
export function checkAction(state: GameState, action: Action): ActionError | null {
  const raw: unknown = action;
  if (typeof raw !== 'object' || raw === null || typeof (raw as Action).type !== 'string') {
    return {
      code: 'malformed_action',
      message: 'Action harus berupa objek dengan `type` bertipe string.',
    };
  }

  switch (action.type) {
    case 'pickCard': {
      if (state.phase === 'ended') {
        return {
          code: 'run_ended',
          message: 'Run sudah berakhir; tidak ada kartu lagi yang bisa dipilih.',
        };
      }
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
    default:
      return {
        code: 'unknown_action',
        message: `Jenis action tidak dikenal: "${(raw as { type: string }).type}".`,
      };
  }
}

/** Semua action yang sah saat ini. Kosong kalau run sudah berakhir. */
export function legalActions(state: GameState): Action[] {
  const candidates: Action[] = Array.from({ length: BOARD_COLUMNS }, (_, column) => ({
    type: 'pickCard',
    column,
  }));
  return candidates.filter((action) => checkAction(state, action) === null);
}

/**
 * Satu-satunya jalan untuk mengubah state. `state` masukan tidak disentuh;
 * hasilnya state baru beserta daftar event, atau penolakan dengan alasannya.
 */
export function applyAction(state: GameState, action: Action, content: ContentIndex): ActionResult {
  const error = checkAction(state, action);
  if (error) return { ok: false, error };

  const draft = cloneAsDraft(state);
  const events: GameEvent[] = [];
  reduce(draft, action, content, events);
  return { ok: true, state: draft, events };
}

function reduce(
  state: Draft<GameState>,
  action: Action,
  content: ContentIndex,
  events: GameEvent[],
): void {
  switch (action.type) {
    case 'pickCard':
      pickCard(state, action.column, content, events);
      return;
  }
}

function pickCard(
  state: Draft<GameState>,
  column: number,
  content: ContentIndex,
  events: GameEvent[],
): void {
  const cardId = state.board.rows[0]?.[column];
  if (!cardId) throw new Error(`pickCard: kolom ${column} kosong padahal sudah lolos pemeriksaan`);
  const card = content.card(cardId);

  events.push({ type: 'cardPicked', column, cardId });
  state.stats.cardsTaken += 1;

  resolveCard(state, card, content, events);
  if (state.hero.hp === 0) {
    endRun(state, 'lost', events);
    return;
  }

  state.hero.column = column;
  events.push({ type: 'heroMoved', column });

  // Baris terdepan dibuang seluruhnya, baris lain turun, dan satu baris baru ditarik.
  state.board.rows.shift();
  state.depth += 1;
  const drawn = state.board.deck.shift() ?? null;
  if (drawn) state.board.rows.push(drawn);
  events.push({ type: 'boardAdvanced', drawn });

  // Papan kosong berarti boss, kartu terakhir wilayah, sudah dilewati.
  if (state.board.rows.length === 0) {
    endRun(state, 'won', events);
  }
}

function resolveCard(
  state: Draft<GameState>,
  card: CardDef,
  content: ContentIndex,
  events: GameEvent[],
): void {
  const hero = state.hero;
  switch (card.kind) {
    case 'monster': {
      // Sementara battle (#14) belum ada, monster diselesaikan seketika:
      // hero kena damage sebesar `attack`, lalu monster dianggap kalah.
      const monster = content.monster(card.monsterId);
      damageHero(state, monster.attack, events);
      if (hero.hp > 0) {
        state.stats.monstersDefeated += 1;
        events.push({ type: 'monsterDefeated', monsterId: monster.id });
      }
      return;
    }
    case 'potion': {
      const amount = Math.min(card.heal, hero.maxHp - hero.hp);
      hero.hp += amount;
      events.push({ type: 'heroHealed', amount, hp: hero.hp });
      return;
    }
    case 'shield':
      hero.shield += card.shield;
      events.push({ type: 'shieldGained', amount: card.shield, shield: hero.shield });
      return;
    case 'coin':
      hero.coins += card.coins;
      events.push({ type: 'coinsGained', amount: card.coins, coins: hero.coins });
      return;
  }
}

/** Damage ke hero: Perisai menyerap lebih dulu, sisanya mengurangi HP sampai paling rendah 0. */
function damageHero(state: Draft<GameState>, amount: number, events: GameEvent[]): void {
  const hero = state.hero;
  const absorbed = Math.min(hero.shield, amount);
  hero.shield -= absorbed;
  hero.hp = Math.max(0, hero.hp - (amount - absorbed));
  events.push({ type: 'heroDamaged', amount, absorbed, hp: hero.hp, shield: hero.shield });
}

function endRun(state: Draft<GameState>, outcome: RunOutcome, events: GameEvent[]): void {
  state.phase = 'ended';
  state.outcome = outcome;
  events.push({ type: 'runEnded', outcome });
}
