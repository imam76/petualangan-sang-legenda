import type { RngState } from './rng';

export type GamePhase = 'exploring' | 'ended';
export type RunOutcome = 'won' | 'lost';

/**
 * Satu baris papan: id kartu per kolom, dari kiri ke kanan. `null` berarti
 * kolom itu kosong (baris boss hanya terisi di kolom tengah).
 */
export type BoardRow = readonly (string | null)[];

export interface BoardState {
  /** Baris yang terlihat. Indeks 0 adalah baris terdepan, yang bisa dipilih hero. */
  readonly rows: readonly BoardRow[];
  /** Baris yang belum terlihat, urut dari yang akan ditarik berikutnya. */
  readonly deck: readonly BoardRow[];
}

export interface HeroState {
  readonly hp: number;
  readonly maxHp: number;
  /** Poin yang menyerap damage sebelum HP. */
  readonly shield: number;
  readonly coins: number;
  /** Kolom papan yang ditempati hero. */
  readonly column: number;
}

/** Catatan untuk ringkasan di layar hasil. */
export interface RunStats {
  readonly cardsTaken: number;
  readonly monstersDefeated: number;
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
  /** Id wilayah yang sedang dijelajahi. */
  readonly regionId: string;
  /** Jumlah baris yang sudah dilewati di wilayah ini. */
  readonly depth: number;
  readonly hero: HeroState;
  readonly board: BoardState;
  readonly stats: RunStats;
}
