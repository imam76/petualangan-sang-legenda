import { describe, expect, test } from 'bun:test';
import type { Action } from './actions';
import { createGame } from './engine';
import { GameSession } from './session';
import { fixture, stateWith } from './test-fixtures';

const pick = (column: number): Action => ({ type: 'pickCard', column });

describe('GameSession', () => {
  test('dispatch memperbarui state dan memberi tahu pendengar beserta event-nya', () => {
    const initial = stateWith({ frontRow: ['koin', 'koin', 'koin'] });
    const session = new GameSession(fixture, initial);
    const calls: { depth: number; eventTypes: string[]; action: Action }[] = [];
    session.subscribe((state, events, action) => {
      calls.push({ depth: state.depth, eventTypes: events.map((e) => e.type), action });
    });

    const result = session.dispatch(pick(0));

    expect(result.ok).toBe(true);
    expect(session.state).not.toBe(initial);
    expect(session.state.hero).toMatchObject({ coins: 4, column: 0 });
    expect(calls).toEqual([
      {
        depth: 1,
        eventTypes: ['cardPicked', 'coinsGained', 'heroMoved', 'boardAdvanced'],
        action: pick(0),
      },
    ]);
  });

  test('action yang ditolak tidak mengubah state dan tidak memanggil pendengar', () => {
    const initial = stateWith({ frontRow: ['koin', 'koin', 'koin'], hero: { column: 0 } });
    const session = new GameSession(fixture, initial);
    let notified = 0;
    session.subscribe(() => {
      notified += 1;
    });

    const result = session.dispatch(pick(2));

    expect(result.ok).toBe(false);
    expect(session.state).toBe(initial);
    expect(notified).toBe(0);
    expect(session.legalActions()).toEqual([pick(0), pick(1)]);
  });

  test('pendengar berhenti dipanggil setelah berhenti berlangganan', () => {
    const session = new GameSession(
      fixture,
      createGame({ seed: 'lepas', regionId: 'padang' }, fixture),
    );
    let notified = 0;
    const unsubscribe = session.subscribe(() => {
      notified += 1;
    });

    session.dispatch(pick(1));
    unsubscribe();
    session.dispatch(pick(1));

    expect(notified).toBe(1);
    expect(session.state.depth).toBe(2);
  });
});
