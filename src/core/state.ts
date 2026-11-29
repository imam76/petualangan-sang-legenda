import type { RngState } from './rng';

export type GamePhase = 'exploring' | 'ended';
export type RunOutcome = 'won' | 'lost';

export interface HeroState {
  readonly hp: number;
  readonly maxHp: number;
}

/**
 * Seluruh keadaan satu run. Aturannya:
 * - hanya data polos yang aman untuk JSON (tanpa class, Map, Set, Date, atau undefined);
 * - tidak pernah diubah langsung; semua perubahan lewat `applyAction`.
 */
export interface GameState {
  /** Seed run, disimpan supaya bisa ditampilkan dan run bisa diulang. */
  readonly seed: string;
  readonly rng: RngState;
  readonly phase: GamePhase;
  /** Terisi saat `phase` sudah `ended`. */
  readonly outcome: RunOutcome | null;
  /** Jumlah langkah maju di wilayah saat ini. */
  readonly depth: number;
  readonly hero: HeroState;
}

/**
 * Angka sementara untuk aturan kerangka di `engine.ts`.
 * Diganti data wilayah dan kelas saat papan (#7) dan konten (#8, #9) masuk.
 */
export const PLACEHOLDER_RULES = {
  heroMaxHp: 30,
  regionLength: 8,
  hazardDieSides: 6,
} as const;
