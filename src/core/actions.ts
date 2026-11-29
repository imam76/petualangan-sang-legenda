import type { GameState, RunOutcome } from './state';

/**
 * Semua hal yang bisa dilakukan pemain. Action adalah data polos supaya bisa
 * disimpan, diulang, dan dikirim lewat jaringan.
 *
 * `advance` adalah action kerangka: maju satu langkah dan menghadapi bahaya acak.
 * Diganti action memilih kartu saat papan (#7) masuk.
 */
export type Action = { readonly type: 'advance' };

/**
 * Catatan tentang apa yang terjadi selama satu action, berurutan.
 * Render memakainya untuk animasi; aturan game tidak pernah membacanya.
 */
export type GameEvent =
  | { readonly type: 'diceRolled'; readonly sides: number; readonly value: number }
  | { readonly type: 'heroDamaged'; readonly amount: number; readonly hp: number }
  | { readonly type: 'advanced'; readonly depth: number }
  | { readonly type: 'runEnded'; readonly outcome: RunOutcome };

export type ActionErrorCode = 'malformed_action' | 'unknown_action' | 'run_ended';

export interface ActionError {
  /** Kode stabil untuk dicek program. */
  readonly code: ActionErrorCode;
  /** Penjelasan untuk manusia. */
  readonly message: string;
}

export type ActionResult =
  | { readonly ok: true; readonly state: GameState; readonly events: readonly GameEvent[] }
  | { readonly ok: false; readonly error: ActionError };
