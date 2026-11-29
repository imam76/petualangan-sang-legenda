import { describe, expect, test } from 'bun:test';
import type { Action, GameEvent } from './actions';
import { applyAction, createGame, legalActions } from './engine';
import type { GameState } from './state';

const ADVANCE: Action = { type: 'advance' };

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

/** Terapkan action yang harus sah; gagalkan test kalau ditolak. */
function mustApply(state: GameState, action: Action) {
  const result = applyAction(state, action);
  if (!result.ok) throw new Error(`Action ditolak: ${result.error.message}`);
  return result;
}

/** Mainkan run sampai selesai dengan selalu mengambil action sah pertama. */
function playToEnd(seed: string) {
  let state = createGame({ seed });
  const states: GameState[] = [state];
  const events: GameEvent[][] = [];
  for (let step = 0; state.phase !== 'ended'; step++) {
    if (step > 1000) throw new Error('Run tidak pernah berakhir');
    const [action] = legalActions(state);
    if (!action) throw new Error('Run belum berakhir tetapi tidak ada action sah');
    const result = mustApply(state, action);
    state = result.state;
    states.push(state);
    events.push([...result.events]);
  }
  return { final: state, states, events };
}

function findSeed(outcome: 'won' | 'lost'): string {
  for (let i = 0; i < 500; i++) {
    const seed = `cari-${i}`;
    if (playToEnd(seed).final.outcome === outcome) return seed;
  }
  throw new Error(`Tidak ada seed dengan hasil ${outcome}`);
}

describe('determinisme', () => {
  test('seed dan urutan action yang sama menghasilkan state akhir yang identik', () => {
    for (const seed of ['a', 'b', 'legenda', '12345']) {
      const first = playToEnd(seed);
      const second = playToEnd(seed);
      expect(second.final).toStrictEqual(first.final);
      expect(second.states).toStrictEqual(first.states);
      expect(second.events).toStrictEqual(first.events);
    }
  });

  test('seed yang berbeda menghasilkan run yang berbeda', () => {
    const finals = new Set(
      Array.from({ length: 20 }, (_, i) => {
        const { final } = playToEnd(`beda-${i}`);
        return JSON.stringify({ ...final, seed: '' });
      }),
    );
    expect(finals.size).toBeGreaterThan(1);
  });

  test('aturan kerangka bisa berakhir menang maupun kalah', () => {
    expect(playToEnd(findSeed('won')).final.outcome).toBe('won');
    expect(playToEnd(findSeed('lost')).final.hero.hp).toBe(0);
  });
});

describe('serialisasi', () => {
  test('state di tiap langkah sama persis dengan bentuk JSON-nya', () => {
    for (const state of playToEnd('json').states) {
      expect(JSON.parse(JSON.stringify(state))).toStrictEqual(state);
    }
  });

  test('state yang melewati JSON di tengah run berlanjut tanpa beda hasil', () => {
    for (const seed of [findSeed('won'), findSeed('lost')]) {
      const reference = playToEnd(seed);
      const totalSteps = reference.states.length - 1;

      for (let saveAt = 0; saveAt < totalSteps; saveAt++) {
        let state: GameState = JSON.parse(JSON.stringify(reference.states[saveAt]));
        for (let step = saveAt; step < totalSteps; step++) {
          const result = mustApply(state, ADVANCE);
          expect(result.events).toStrictEqual(reference.events[step] ?? []);
          state = result.state;
          expect(state).toStrictEqual(reference.states[step + 1] as GameState);
        }
      }
    }
  });
});

describe('applyAction', () => {
  test('tidak mengubah state masukan', () => {
    const state = deepFreeze(createGame({ seed: 'beku' }));
    const before = JSON.stringify(state);
    const result = mustApply(state, ADVANCE);
    expect(JSON.stringify(state)).toBe(before);
    expect(result.state).not.toBe(state);
    expect(result.state.rng).not.toStrictEqual(state.rng);
  });

  test('mencatat event sesuai urutan kejadian', () => {
    const state = createGame({ seed: 'event' });
    const { state: next, events } = mustApply(state, ADVANCE);
    expect(events.map((event) => event.type)).toEqual(['diceRolled', 'heroDamaged', 'advanced']);

    const [rolled, damaged] = events;
    if (rolled?.type !== 'diceRolled' || damaged?.type !== 'heroDamaged') {
      throw new Error('Urutan event tidak sesuai');
    }
    expect(damaged.amount).toBe(rolled.value);
    expect(next.hero.hp).toBe(state.hero.hp - rolled.value);
    expect(damaged.hp).toBe(next.hero.hp);
    expect(next.depth).toBe(1);
  });

  test('hero kalah saat HP mencapai 0 dan HP tidak pernah negatif', () => {
    const base = createGame({ seed: 'sekarat' });
    const dying: GameState = { ...base, hero: { ...base.hero, hp: 1 } };
    const { state, events } = mustApply(dying, ADVANCE);
    expect(state.hero.hp).toBe(0);
    expect(state.phase).toBe('ended');
    expect(state.outcome).toBe('lost');
    expect(state.depth).toBe(dying.depth);
    expect(events.at(-1)).toEqual({ type: 'runEnded', outcome: 'lost' });
  });
});

describe('action yang tidak sah', () => {
  test('ditolak dengan alasan yang jelas setelah run berakhir', () => {
    const { final } = playToEnd('habis');
    const result = applyAction(final, ADVANCE);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe('run_ended');
    expect(result.error.message).toContain('Run sudah berakhir');
  });

  test('jenis action yang tidak dikenal ditolak dan disebut di pesannya', () => {
    const state = createGame({ seed: 'asing' });
    const result = applyAction(state, { type: 'terbang' } as unknown as Action);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe('unknown_action');
    expect(result.error.message).toContain('terbang');
  });

  test('masukan yang bukan action ditolak tanpa melempar error', () => {
    const state = createGame({ seed: 'rusak' });
    for (const bad of [null, undefined, 'advance', 42, {}, { type: 7 }]) {
      const result = applyAction(state, bad as unknown as Action);
      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.error.code).toBe('malformed_action');
    }
  });
});

describe('legalActions', () => {
  test('setiap action yang didaftar diterima applyAction, di tiap langkah run', () => {
    for (const state of playToEnd('sah').states) {
      for (const action of legalActions(state)) {
        expect(applyAction(state, action).ok).toBe(true);
      }
    }
  });

  test('kosong setelah run berakhir', () => {
    expect(legalActions(playToEnd('selesai').final)).toEqual([]);
  });
});
