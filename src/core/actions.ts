import type { BoardRow, GameState, RunOutcome } from './state';

/**
 * Semua hal yang bisa dilakukan pemain. Action adalah data polos supaya bisa
 * disimpan, diulang, dan dikirim lewat jaringan.
 */
export type Action = {
  /** Pilih kartu di baris terdepan pada kolom `column` (0 = kiri). */
  readonly type: 'pickCard';
  readonly column: number;
};

/**
 * Catatan tentang apa yang terjadi selama satu action, berurutan.
 * Render memakainya untuk animasi; aturan game tidak pernah membacanya.
 */
export type GameEvent =
  | { readonly type: 'cardPicked'; readonly column: number; readonly cardId: string }
  | {
      readonly type: 'heroDamaged';
      /** Damage sebelum diserap Perisai. */
      readonly amount: number;
      /** Bagian yang diserap Perisai. */
      readonly absorbed: number;
      readonly hp: number;
      readonly shield: number;
    }
  | {
      readonly type: 'heroHealed';
      /** HP yang benar-benar pulih, setelah dibatasi HP maksimum. */
      readonly amount: number;
      readonly hp: number;
    }
  | { readonly type: 'shieldGained'; readonly amount: number; readonly shield: number }
  | { readonly type: 'coinsGained'; readonly amount: number; readonly coins: number }
  | { readonly type: 'monsterDefeated'; readonly monsterId: string }
  | { readonly type: 'heroMoved'; readonly column: number }
  | {
      /** Baris terdepan dibuang dan baris lain turun. `drawn` adalah baris baru, atau `null` kalau dek habis. */
      readonly type: 'boardAdvanced';
      readonly drawn: BoardRow | null;
    }
  | { readonly type: 'runEnded'; readonly outcome: RunOutcome };

export type ActionErrorCode =
  | 'malformed_action'
  | 'unknown_action'
  | 'run_ended'
  | 'invalid_column'
  | 'empty_slot'
  | 'out_of_reach';

export interface ActionError {
  /** Kode stabil untuk dicek program. */
  readonly code: ActionErrorCode;
  /** Penjelasan untuk manusia. */
  readonly message: string;
}

export type ActionResult =
  | { readonly ok: true; readonly state: GameState; readonly events: readonly GameEvent[] }
  | { readonly ok: false; readonly error: ActionError };
