import type { GameEvent } from './actions';
import type { MutableState } from './combat';
import { meets, scopeOf } from './condition';
import type { ContentIndex } from './content';
import { BOARD_COLUMNS, CENTER_COLUMN } from './rules';

/**
 * Alur cerita di papan. Tiap wilayah menulis daftar beat (`RegionDef.beats`):
 * kartu cerita dan syarat munculnya. Begitu syarat sebuah beat terpenuhi, kartunya
 * menjadi baris terdepan, sendirian di kolom tengah (terjangkau dari kolom mana
 * pun), jadi cerita mengikuti level, flag, dan kedalaman tanpa kode per cerita.
 *
 * Beat diperiksa menurut urutan di data, di awal run dan tiap kali papan maju.
 * Tiap beat muncul sekali (dicatat di `state.beats`), dan paling banyak satu
 * baris cerita sekaligus. Baris biasa di belakangnya tidak hilang; mereka hanya
 * mundur satu langkah.
 */
export function placeStoryRow(
  state: MutableState,
  content: ContentIndex,
  events: GameEvent[],
): void {
  const { board } = state;
  if (state.phase === 'ended' || board.storyRow !== null || board.rows.length === 0) return;
  const scope = scopeOf(state, content);
  const beat = (content.region(state.regionId).beats ?? []).find(
    (one) => !state.beats.includes(one.id) && meets(one.when, scope, content),
  );
  if (!beat) return;

  const row: (string | null)[] = new Array(BOARD_COLUMNS).fill(null);
  row[CENTER_COLUMN] = beat.cardId;
  board.rows.unshift(row);
  board.storyRow = beat.id;
  state.beats.push(beat.id);
  events.push({ type: 'storyRowPlaced', beatId: beat.id, cardId: beat.cardId });
}
