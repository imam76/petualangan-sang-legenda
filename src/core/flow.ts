import type { GameEvent } from './actions';
import { placeStoryRow } from './beats';
import type { MutableState } from './combat';
import type { ContentIndex } from './content';
import { VISIBLE_ROWS } from './rules';
import type { RunOutcome } from './state';

/** Akhiri run. Battle dan event yang masih berjalan ikut berakhir. */
export function endRun(state: MutableState, outcome: RunOutcome, events: GameEvent[]): void {
  state.phase = 'ended';
  state.outcome = outcome;
  state.battle = null;
  state.event = null;
  events.push({ type: 'runEnded', outcome });
}

/**
 * Selesaikan satu langkah di papan: hero pindah ke `column`, baris terdepan
 * dibuang seluruhnya, baris lain turun, dan satu baris baru ditarik dari dek.
 * Papan yang kosong berarti kartu penutup wilayah sudah dilewati.
 *
 * Baris cerita wajib (`board.storyRow`) adalah sisipan: melewatinya tidak
 * menambah `depth`. Sesudah papan maju, alur cerita wilayah diperiksa: beat yang
 * syaratnya terpenuhi menjadi baris terdepan berikutnya.
 */
export function advanceBoard(
  state: MutableState,
  content: ContentIndex,
  column: number,
  events: GameEvent[],
): void {
  const { board } = state;
  state.hero.column = column;
  events.push({ type: 'heroMoved', column });

  const wasStoryRow = board.storyRow !== null;
  board.rows.shift();
  board.storyRow = null;
  if (!wasStoryRow) state.depth += 1;

  let drawn: (string | null)[] | null = null;
  if (board.rows.length < VISIBLE_ROWS) {
    drawn = board.deck.shift() ?? null;
    if (drawn) board.rows.push(drawn);
  }
  events.push({ type: 'boardAdvanced', drawn: drawn ? [...drawn] : null });

  if (board.rows.length === 0) {
    endRun(state, 'won', events);
    return;
  }
  placeStoryRow(state, content, events);
}
