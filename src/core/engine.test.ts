import { describe, expect, test } from 'bun:test';
import type { Action, ActionErrorCode, GameEvent } from './actions';
import { applyAction, createGame, legalActions } from './engine';
import type { GameState } from './state';
import { fixture, stateWith } from './test-fixtures';

const pick = (column: number): Action => ({ type: 'pickCard', column });

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

/** Terapkan action yang harus sah; gagalkan test kalau ditolak. */
function mustApply(state: GameState, action: Action) {
  const result = applyAction(state, action, fixture);
  if (!result.ok) throw new Error(`Action ditolak: ${result.error.message}`);
  return result;
}

function expectRejected(state: GameState, action: Action, code: ActionErrorCode) {
  const result = applyAction(state, action, fixture);
  expect(result.ok).toBe(false);
  if (result.ok) throw new Error('Action seharusnya ditolak');
  expect(result.error.code).toBe(code);
  return result.error;
}

const legalColumns = (state: GameState) => legalActions(state).map((action) => action.column);

type Policy = (legal: Action[], step: number) => Action | undefined;
const firstLegal: Policy = (legal) => legal[0];
const lastLegal: Policy = (legal) => legal.at(-1);
const alternating: Policy = (legal, step) => legal[step % legal.length];

/** Mainkan run sampai selesai memakai `policy` untuk memilih di antara action yang sah. */
function playToEnd(seed: string, regionId: string, policy: Policy = firstLegal) {
  let state = createGame({ seed, regionId }, fixture);
  const states: GameState[] = [state];
  const actions: Action[] = [];
  const events: GameEvent[][] = [];
  for (let step = 0; state.phase !== 'ended'; step++) {
    if (step > 1000) throw new Error('Run tidak pernah berakhir');
    const action = policy(legalActions(state), step);
    if (!action) throw new Error('Run belum berakhir tetapi tidak ada action sah');
    const result = mustApply(state, action);
    state = result.state;
    states.push(state);
    actions.push(action);
    events.push([...result.events]);
  }
  return { final: state, states, actions, events };
}

describe('state awal', () => {
  test('tiga baris terbuka, hero di kolom tengah dengan HP penuh', () => {
    const state = createGame({ seed: 'awal', regionId: 'hutan' }, fixture);
    expect(state.board.rows).toHaveLength(3);
    for (const row of state.board.rows) {
      expect(row).toHaveLength(3);
      expect(row.every((cardId) => typeof cardId === 'string')).toBe(true);
    }
    // 10 baris biasa + 1 baris boss, dikurangi 3 yang sudah terbuka.
    expect(state.board.deck).toHaveLength(8);
    expect(state.hero).toEqual({ hp: 30, maxHp: 30, shield: 0, coins: 0, column: 1 });
    expect(state.depth).toBe(0);
    expect(state.phase).toBe('exploring');
    expect(state.stats).toEqual({ cardsTaken: 0, monstersDefeated: 0 });
  });

  test('wilayah yang tidak dikenal ditolak dengan pesan yang jelas', () => {
    expect(() => createGame({ seed: 'x', regionId: 'tak_ada' }, fixture)).toThrow(
      'Konten tidak ditemukan: wilayah "tak_ada"',
    );
  });
});

describe('aturan kolom (#7)', () => {
  const row = ['koin', 'koin', 'koin'];

  test('dari kolom tengah, ketiga kolom bisa dipilih', () => {
    expect(legalColumns(stateWith({ frontRow: row, hero: { column: 1 } }))).toEqual([0, 1, 2]);
  });

  test('dari kolom kiri, hanya kolom kiri dan tengah', () => {
    const state = stateWith({ frontRow: row, hero: { column: 0 } });
    expect(legalColumns(state)).toEqual([0, 1]);
    const error = expectRejected(state, pick(2), 'out_of_reach');
    expect(error.message).toContain('Kolom 2 tidak terjangkau dari kolom 0');
  });

  test('dari kolom kanan, hanya kolom tengah dan kanan', () => {
    const state = stateWith({ frontRow: row, hero: { column: 2 } });
    expect(legalColumns(state)).toEqual([1, 2]);
    expectRejected(state, pick(0), 'out_of_reach');
  });

  test('kolom yang bukan bilangan bulat 0 sampai 2 ditolak', () => {
    const state = stateWith({ frontRow: row });
    for (const column of [-1, 3, 1.5, Number.NaN, Number.POSITIVE_INFINITY, '1', null, undefined]) {
      const error = expectRejected(state, pick(column as number), 'invalid_column');
      expect(error.message).toContain('Kolom harus bilangan bulat 0 sampai 2');
    }
  });

  test('baris boss: kolom kosong ditolak, boss terjangkau dari kolom mana pun', () => {
    const bossRow = [null, 'm_boneka', null];
    for (const column of [0, 1, 2]) {
      const state = stateWith({ rows: [bossRow], deck: [], hero: { column } });
      expect(legalColumns(state)).toEqual([1]);
    }
    const state = stateWith({ rows: [bossRow], deck: [], hero: { column: 1 } });
    expectRejected(state, pick(0), 'empty_slot');
    expectRejected(state, pick(2), 'empty_slot');
  });
});

describe('maju di papan (#7)', () => {
  test('hero pindah kolom, baris terdepan dibuang, baris lain turun, baris baru ditarik', () => {
    const state = stateWith({
      rows: [
        ['koin', 'koin', 'koin'],
        ['ramuan', 'perisai', 'koin'],
        ['m_tikus', 'koin', 'ramuan'],
      ],
      deck: [
        ['perisai', 'perisai', 'm_tikus'],
        ['koin', 'ramuan', 'koin'],
      ],
    });

    const { state: next, events } = mustApply(state, pick(2));

    expect(next.hero.column).toBe(2);
    expect(next.depth).toBe(1);
    expect(next.board.rows).toEqual([
      ['ramuan', 'perisai', 'koin'],
      ['m_tikus', 'koin', 'ramuan'],
      ['perisai', 'perisai', 'm_tikus'],
    ]);
    expect(next.board.deck).toEqual([['koin', 'ramuan', 'koin']]);
    expect(events.map((event) => event.type)).toEqual([
      'cardPicked',
      'coinsGained',
      'heroMoved',
      'boardAdvanced',
    ]);
    expect(events[0]).toEqual({ type: 'cardPicked', column: 2, cardId: 'koin' });
    expect(events[3]).toEqual({ type: 'boardAdvanced', drawn: ['perisai', 'perisai', 'm_tikus'] });
  });

  test('papan selalu terisi 3 baris sampai dek wilayah habis', () => {
    for (const policy of [firstLegal, lastLegal, alternating]) {
      const { states, final } = playToEnd('penuh', 'padang', policy);
      const totalRows = fixture.region('padang').length + 1;

      expect(states).toHaveLength(totalRows + 1);
      states.forEach((state, picks) => {
        const remaining = totalRows - picks;
        expect(state.depth).toBe(picks);
        expect(state.board.rows).toHaveLength(Math.min(3, remaining));
        expect(state.board.deck).toHaveLength(Math.max(0, remaining - 3));
      });
      expect(final.outcome).toBe('won');
    }
  });

  test('baris terakhir yang terlihat adalah baris boss, lalu papan kosong', () => {
    const { states } = playToEnd('boss', 'padang');
    const beforeBoss = states.at(-2);
    expect(beforeBoss?.board.rows).toEqual([[null, 'm_boneka', null]]);
    expect(states.at(-1)?.board.rows).toEqual([]);
  });
});

describe('kartu dasar (#8)', () => {
  test('monster: HP berkurang sebesar attack-nya dan monster tercatat kalah', () => {
    const state = stateWith({ frontRow: ['koin', 'm_serigala', 'koin'], hero: { hp: 20 } });
    const { state: next, events } = mustApply(state, pick(1));
    expect(next.hero.hp).toBe(16);
    expect(next.stats).toEqual({ cardsTaken: 1, monstersDefeated: 1 });
    expect(events.slice(1, 3)).toEqual([
      { type: 'heroDamaged', amount: 4, absorbed: 0, hp: 16, shield: 0 },
      { type: 'monsterDefeated', monsterId: 'serigala' },
    ]);
  });

  test('monster: Perisai menyerap damage sebelum HP', () => {
    const front = ['koin', 'm_serigala', 'koin'];

    const partial = mustApply(stateWith({ frontRow: front, hero: { hp: 20, shield: 1 } }), pick(1));
    expect(partial.state.hero).toMatchObject({ hp: 17, shield: 0 });
    expect(partial.events[1]).toEqual({
      type: 'heroDamaged',
      amount: 4,
      absorbed: 1,
      hp: 17,
      shield: 0,
    });

    const full = mustApply(stateWith({ frontRow: front, hero: { hp: 20, shield: 6 } }), pick(1));
    expect(full.state.hero).toMatchObject({ hp: 20, shield: 2 });
    expect(full.events[1]).toEqual({
      type: 'heroDamaged',
      amount: 4,
      absorbed: 4,
      hp: 20,
      shield: 2,
    });
  });

  test('monster: hero kalah saat HP mencapai 0, dan papan tidak bergerak', () => {
    for (const hp of [4, 1]) {
      const state = stateWith({
        frontRow: ['koin', 'm_serigala', 'koin'],
        hero: { hp, column: 0 },
      });
      const { state: next, events } = mustApply(state, pick(1));

      expect(next.hero.hp).toBe(0);
      expect(next.phase).toBe('ended');
      expect(next.outcome).toBe('lost');
      expect(next.hero.column).toBe(0);
      expect(next.depth).toBe(0);
      expect(next.board).toEqual(state.board);
      expect(next.stats).toEqual({ cardsTaken: 1, monstersDefeated: 0 });
      expect(events.map((event) => event.type)).toEqual(['cardPicked', 'heroDamaged', 'runEnded']);
      expect(events.at(-1)).toEqual({ type: 'runEnded', outcome: 'lost' });
    }
  });

  test('monster: Perisai bisa menyelamatkan hero dari damage yang mematikan', () => {
    const state = stateWith({
      frontRow: ['koin', 'm_serigala', 'koin'],
      hero: { hp: 1, shield: 4 },
    });
    const { state: next } = mustApply(state, pick(1));
    expect(next.hero).toMatchObject({ hp: 1, shield: 0 });
    expect(next.phase).toBe('exploring');
  });

  test('potion: memulihkan HP tanpa melebihi HP maksimum', () => {
    const front = ['koin', 'ramuan', 'koin'];

    const hurt = mustApply(stateWith({ frontRow: front, hero: { hp: 10 } }), pick(1));
    expect(hurt.state.hero.hp).toBe(15);
    expect(hurt.events[1]).toEqual({ type: 'heroHealed', amount: 5, hp: 15 });

    const nearlyFull = mustApply(stateWith({ frontRow: front, hero: { hp: 28 } }), pick(1));
    expect(nearlyFull.state.hero.hp).toBe(30);
    expect(nearlyFull.events[1]).toEqual({ type: 'heroHealed', amount: 2, hp: 30 });

    const full = mustApply(stateWith({ frontRow: front, hero: { hp: 30 } }), pick(1));
    expect(full.state.hero.hp).toBe(30);
    expect(full.events[1]).toEqual({ type: 'heroHealed', amount: 0, hp: 30 });
  });

  test('perisai: menambah Perisai dan menumpuk dengan yang sudah ada', () => {
    const state = stateWith({ frontRow: ['koin', 'perisai', 'koin'], hero: { shield: 2 } });
    const { state: next, events } = mustApply(state, pick(1));
    expect(next.hero.shield).toBe(5);
    expect(next.hero.hp).toBe(30);
    expect(events[1]).toEqual({ type: 'shieldGained', amount: 3, shield: 5 });
  });

  test('koin: menambah koin', () => {
    const state = stateWith({ frontRow: ['koin', 'koin', 'koin'], hero: { coins: 7 } });
    const { state: next, events } = mustApply(state, pick(0));
    expect(next.hero.coins).toBe(11);
    expect(events[1]).toEqual({ type: 'coinsGained', amount: 4, coins: 11 });
    expect(next.stats).toEqual({ cardsTaken: 1, monstersDefeated: 0 });
  });

  test('boss: bertahan dari boss memenangkan run', () => {
    const state = stateWith({ rows: [[null, 'm_raja', null]], deck: [], hero: { hp: 10 } });
    const { state: next, events } = mustApply(state, pick(1));
    expect(next.hero.hp).toBe(1);
    expect(next.phase).toBe('ended');
    expect(next.outcome).toBe('won');
    expect(next.board.rows).toEqual([]);
    expect(events.map((event) => event.type)).toEqual([
      'cardPicked',
      'heroDamaged',
      'monsterDefeated',
      'heroMoved',
      'boardAdvanced',
      'runEnded',
    ]);
    expect(events.at(-2)).toEqual({ type: 'boardAdvanced', drawn: null });
  });

  test('boss: kalah dari boss mengakhiri run sebagai kekalahan', () => {
    const state = stateWith({ rows: [[null, 'm_raja', null]], deck: [], hero: { hp: 9 } });
    const { state: next } = mustApply(state, pick(1));
    expect(next.outcome).toBe('lost');
    expect(next.board.rows).toEqual([[null, 'm_raja', null]]);
  });
});

describe('determinisme', () => {
  test('seed dan urutan action yang sama menghasilkan state akhir yang identik', () => {
    for (const seed of ['a', 'b', 'legenda', '12345']) {
      for (const policy of [firstLegal, lastLegal, alternating]) {
        const first = playToEnd(seed, 'hutan', policy);
        const second = playToEnd(seed, 'hutan', policy);
        expect(second.states).toStrictEqual(first.states);
        expect(second.events).toStrictEqual(first.events);
      }
    }
  });

  test('seed yang berbeda menghasilkan papan yang berbeda', () => {
    const boards = new Set(
      Array.from({ length: 20 }, (_, i) =>
        JSON.stringify(createGame({ seed: `beda-${i}`, regionId: 'hutan' }, fixture).board),
      ),
    );
    expect(boards.size).toBeGreaterThan(15);
  });

  test('wilayah contoh bisa berakhir menang maupun kalah', () => {
    const outcomes = new Set<string | null>();
    for (let i = 0; i < 200 && outcomes.size < 2; i++) {
      outcomes.add(playToEnd(`hasil-${i}`, 'hutan', alternating).final.outcome);
      outcomes.add(playToEnd(`hasil-${i}`, 'hutan', firstLegal).final.outcome);
    }
    expect([...outcomes].sort()).toEqual(['lost', 'won']);
  });
});

describe('serialisasi', () => {
  test('state di tiap langkah sama persis dengan bentuk JSON-nya', () => {
    for (const state of playToEnd('json', 'hutan', alternating).states) {
      expect(JSON.parse(JSON.stringify(state))).toStrictEqual(state);
    }
  });

  test('state yang melewati JSON di tengah run berlanjut tanpa beda hasil', () => {
    for (const [seed, regionId] of [
      ['simpan', 'hutan'],
      ['simpan', 'padang'],
    ] as const) {
      const reference = playToEnd(seed, regionId, alternating);
      const totalSteps = reference.actions.length;

      for (let saveAt = 0; saveAt < totalSteps; saveAt++) {
        let state: GameState = JSON.parse(JSON.stringify(reference.states[saveAt]));
        for (let step = saveAt; step < totalSteps; step++) {
          const result = mustApply(state, reference.actions[step] as Action);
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
    const state = deepFreeze(createGame({ seed: 'beku', regionId: 'hutan' }, fixture));
    const before = JSON.stringify(state);
    const result = mustApply(state, pick(1));
    expect(JSON.stringify(state)).toBe(before);
    expect(result.state).not.toBe(state);
  });

  test('ditolak dengan alasan yang jelas setelah run berakhir', () => {
    const { final } = playToEnd('habis', 'padang');
    const error = expectRejected(final, pick(1), 'run_ended');
    expect(error.message).toContain('Run sudah berakhir');
  });

  test('jenis action yang tidak dikenal ditolak dan disebut di pesannya', () => {
    const state = createGame({ seed: 'asing', regionId: 'hutan' }, fixture);
    const error = expectRejected(state, { type: 'terbang' } as unknown as Action, 'unknown_action');
    expect(error.message).toContain('terbang');
  });

  test('masukan yang bukan action ditolak tanpa melempar error', () => {
    const state = createGame({ seed: 'rusak', regionId: 'hutan' }, fixture);
    for (const bad of [null, undefined, 'pickCard', 42, {}, { type: 7 }]) {
      expectRejected(state, bad as unknown as Action, 'malformed_action');
    }
  });
});

describe('legalActions', () => {
  test('setiap action yang didaftar diterima applyAction, di tiap langkah run', () => {
    for (const state of playToEnd('sah', 'hutan', alternating).states) {
      for (const action of legalActions(state)) {
        expect(applyAction(state, action, fixture).ok).toBe(true);
      }
    }
  });

  test('selalu ada minimal satu pilihan selama run berjalan, dan kosong setelah berakhir', () => {
    const { states, final } = playToEnd('pilihan', 'hutan', lastLegal);
    for (const state of states.slice(0, -1)) {
      expect(legalActions(state).length).toBeGreaterThanOrEqual(1);
    }
    expect(legalActions(final)).toEqual([]);
  });
});
