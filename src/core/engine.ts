import type { Action, ActionError, ActionResult, GameEvent } from './actions';
import { cloneAsDraft, type Draft } from './draft';
import { createRng, nextInt } from './rng';
import { type GameState, PLACEHOLDER_RULES } from './state';

export interface GameConfig {
  /**
   * Seed run. Core tidak boleh membuat keacakan sendiri, jadi seed selalu
   * datang dari luar (layar judul, simulator, atau host co-op).
   */
  readonly seed: string;
}

/** State awal sebuah run baru. */
export function createGame(config: GameConfig): GameState {
  return {
    seed: config.seed,
    rng: createRng(config.seed),
    phase: 'exploring',
    outcome: null,
    depth: 0,
    hero: { hp: PLACEHOLDER_RULES.heroMaxHp, maxHp: PLACEHOLDER_RULES.heroMaxHp },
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
    case 'advance':
      if (state.phase === 'ended') {
        return {
          code: 'run_ended',
          message: 'Run sudah berakhir; tidak ada langkah lagi yang bisa diambil.',
        };
      }
      return null;
    default:
      return {
        code: 'unknown_action',
        message: `Jenis action tidak dikenal: "${(raw as { type: string }).type}".`,
      };
  }
}

/** Semua action yang sah saat ini. Kosong kalau run sudah berakhir. */
export function legalActions(state: GameState): Action[] {
  const candidates: Action[] = [{ type: 'advance' }];
  return candidates.filter((action) => checkAction(state, action) === null);
}

/**
 * Satu-satunya jalan untuk mengubah state. `state` masukan tidak disentuh;
 * hasilnya state baru beserta daftar event, atau penolakan dengan alasannya.
 */
export function applyAction(state: GameState, action: Action): ActionResult {
  const error = checkAction(state, action);
  if (error) return { ok: false, error };

  const draft = cloneAsDraft(state);
  const events: GameEvent[] = [];
  reduce(draft, action, events);
  return { ok: true, state: draft, events };
}

function reduce(state: Draft<GameState>, action: Action, events: GameEvent[]): void {
  switch (action.type) {
    case 'advance':
      advance(state, events);
      return;
  }
}

/** Aturan kerangka: maju satu langkah dan kena damage sebesar lemparan dadu. */
function advance(state: Draft<GameState>, events: GameEvent[]): void {
  const sides = PLACEHOLDER_RULES.hazardDieSides;
  const roll = nextInt(state.rng, 1, sides);
  events.push({ type: 'diceRolled', sides, value: roll });

  state.hero.hp = Math.max(0, state.hero.hp - roll);
  events.push({ type: 'heroDamaged', amount: roll, hp: state.hero.hp });

  if (state.hero.hp === 0) {
    endRun(state, 'lost', events);
    return;
  }

  state.depth += 1;
  events.push({ type: 'advanced', depth: state.depth });

  if (state.depth >= PLACEHOLDER_RULES.regionLength) {
    endRun(state, 'won', events);
  }
}

function endRun(
  state: Draft<GameState>,
  outcome: NonNullable<GameState['outcome']>,
  events: GameEvent[],
): void {
  state.phase = 'ended';
  state.outcome = outcome;
  events.push({ type: 'runEnded', outcome });
}
