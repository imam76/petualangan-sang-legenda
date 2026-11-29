import { describe, expect, test } from 'bun:test';
import type { Action } from './actions';
import { createGame } from './engine';
import { GameSession } from './session';

const ADVANCE: Action = { type: 'advance' };

describe('GameSession', () => {
  test('dispatch memperbarui state dan memberi tahu pendengar beserta event-nya', () => {
    const initial = createGame({ seed: 'sesi' });
    const session = new GameSession(initial);
    const calls: { depth: number; eventTypes: string[]; action: Action }[] = [];
    session.subscribe((state, events, action) => {
      calls.push({ depth: state.depth, eventTypes: events.map((e) => e.type), action });
    });

    const result = session.dispatch(ADVANCE);

    expect(result.ok).toBe(true);
    expect(session.state).not.toBe(initial);
    expect(session.state.depth).toBe(1);
    expect(calls).toEqual([
      { depth: 1, eventTypes: ['diceRolled', 'heroDamaged', 'advanced'], action: ADVANCE },
    ]);
  });

  test('action yang ditolak tidak mengubah state dan tidak memanggil pendengar', () => {
    const session = new GameSession(createGame({ seed: 'tolak' }));
    while (session.state.phase !== 'ended') session.dispatch(ADVANCE);
    const ended = session.state;

    let notified = 0;
    session.subscribe(() => {
      notified += 1;
    });
    const result = session.dispatch(ADVANCE);

    expect(result.ok).toBe(false);
    expect(session.state).toBe(ended);
    expect(notified).toBe(0);
    expect(session.legalActions()).toEqual([]);
  });

  test('pendengar berhenti dipanggil setelah berhenti berlangganan', () => {
    const session = new GameSession(createGame({ seed: 'lepas' }));
    let notified = 0;
    const unsubscribe = session.subscribe(() => {
      notified += 1;
    });

    session.dispatch(ADVANCE);
    unsubscribe();
    session.dispatch(ADVANCE);

    expect(notified).toBe(1);
  });
});
