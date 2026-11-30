import { describe, expect, test } from 'bun:test';
import {
  type Action,
  applyAction,
  createGame,
  type GameEvent,
  type GameState,
  legalActions,
} from '../../core';
import { heroStart } from '../../data';
import { loadGameContent } from '../../story';
import { applyEvent, foldEvents, viewOf } from './view-model';

const content = loadGameContent();
const [region] = content.db.regions;

function step(state: GameState, action: Action) {
  const result = applyAction(state, action, content);
  if (!result.ok) throw new Error(result.error.message);
  return result;
}

describe('viewOf', () => {
  test('di luar battle tidak ada model', () => {
    const state = createGame({ seed: 'x', regionId: region?.id ?? '', hero: heroStart }, content);
    expect(viewOf(state)).toBeNull();
  });

  test('menyalin isi battle tanpa berbagi objek dengan state', () => {
    let state = createGame({ seed: 'model', regionId: region?.id ?? '', hero: heroStart }, content);
    state = {
      ...state,
      board: {
        ...state.board,
        rows: [
          ['monster_tikus_gua', 'monster_tikus_gua', 'monster_tikus_gua'],
          ...state.board.rows.slice(1),
        ],
      },
    };
    const fighting = step(state, { type: 'pickCard', column: 1 }).state;
    const model = viewOf(fighting);
    expect(model?.enemies.map((enemy) => enemy.slot)).toEqual([1]);
    expect(model?.reinforcements.map((pending) => pending.slot)).toEqual([0, 2]);
    model?.enemies[0]?.statuses.push({ id: 'racun', potency: 1, duration: 1 });
    expect(fighting.battle?.enemies[0]?.statuses).toEqual([]);
  });
});

describe('melipat event menghasilkan state yang sama dengan state sesudahnya', () => {
  /** Bot yang beragam: menyerang, bertahan, memakai skill dan item bergantian menurut `salt`. */
  function choose(state: GameState, salt: number): Action {
    const legal = legalActions(state, content);
    const useful = legal.filter((action) => action.type !== 'endTurn' || salt % 7 === 0);
    return (useful[salt % useful.length] ?? legal[0]) as Action;
  }

  test('di ratusan run nyata, setelah tiap action battle', () => {
    let compared = 0;
    for (let i = 0; i < 300; i++) {
      let state = createGame(
        { seed: `lipat-${i}`, regionId: region?.id ?? '', hero: heroStart },
        content,
      );
      for (let n = 0; state.phase !== 'ended' && n < 400; n++) {
        const action = choose(state, i * 31 + n);
        const before = viewOf(state);
        const result = step(state, action);
        const after = viewOf(result.state);
        if (before && after) {
          expect(foldEvents(before, result.events, content)).toEqual(after);
          compared += 1;
        }
        state = result.state;
      }
    }
    expect(compared).toBeGreaterThan(2000);
  });

  test('event satu per satu tidak mengubah model sumbernya kalau memakai foldEvents', () => {
    let state = createGame({ seed: 'murni', regionId: region?.id ?? '', hero: heroStart }, content);
    state = {
      ...state,
      board: {
        ...state.board,
        rows: [
          ['monster_tikus_gua', 'monster_serigala_hutan', 'monster_tikus_gua'],
          ...state.board.rows.slice(1),
        ],
      },
    };
    const fighting = step(state, { type: 'pickCard', column: 1 }).state;
    const before = viewOf(fighting);
    if (!before) throw new Error('seharusnya sedang battle');
    const snapshot = JSON.stringify(before);
    const { events } = step(fighting, { type: 'endTurn' });
    foldEvents(before, events, content);
    expect(JSON.stringify(before)).toBe(snapshot);
  });

  test('damage dan hp bergerak bertahap mengikuti event, bukan langsung ke hasil akhir', () => {
    const state = createGame(
      { seed: 'bertahap', regionId: region?.id ?? '', hero: heroStart },
      content,
    );
    const rigged: GameState = {
      ...state,
      board: {
        ...state.board,
        rows: [
          // Serigala selalu membuka dengan serangan (urutan tetap), jadi tidak bergantung pada undian niat.
          ['monster_serigala_hutan', 'monster_serigala_hutan', 'monster_serigala_hutan'],
          ...state.board.rows.slice(1),
        ],
      },
    };
    let current = step(rigged, { type: 'pickCard', column: 1 }).state;
    current = step(current, { type: 'endTurn' }).state;
    const model = viewOf(current);
    if (!model) throw new Error('seharusnya sedang battle');
    const { events } = step(current, { type: 'endTurn' });
    const hpAfterEach: number[] = [];
    for (const event of events as readonly GameEvent[]) {
      applyEvent(model, event, content);
      if (event.type === 'heroDamaged') hpAfterEach.push(model.hero.hp);
    }
    // Tiga serigala memukul satu per satu, jadi HP turun bertahap.
    expect(hpAfterEach.length).toBeGreaterThanOrEqual(2);
    expect(new Set(hpAfterEach).size).toBeGreaterThan(1);
  });
});
