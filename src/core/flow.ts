import type { GameEvent } from './actions';
import type { MutableState } from './combat';
import type { RunOutcome } from './state';

/** Akhiri run. Battle yang masih berjalan ikut berakhir. */
export function endRun(state: MutableState, outcome: RunOutcome, events: GameEvent[]): void {
  state.phase = 'ended';
  state.outcome = outcome;
  state.battle = null;
  events.push({ type: 'runEnded', outcome });
}

/**
 * Selesaikan satu langkah di papan: hero pindah ke `column`, baris terdepan
 * dibuang seluruhnya, baris lain turun, dan satu baris baru ditarik dari dek.
 * Papan yang kosong berarti boss, kartu terakhir wilayah, sudah dilewati.
 */
export function advanceBoard(state: MutableState, column: number, events: GameEvent[]): void {
  state.hero.column = column;
  events.push({ type: 'heroMoved', column });

  state.board.rows.shift();
  state.depth += 1;
  const drawn = state.board.deck.shift() ?? null;
  if (drawn) state.board.rows.push(drawn);
  events.push({ type: 'boardAdvanced', drawn });

  if (state.board.rows.length === 0) endRun(state, 'won', events);
}
