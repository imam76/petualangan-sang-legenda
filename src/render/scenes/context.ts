import type { GameSession } from '../../core';

export type SceneId = 'loading' | 'title' | 'run' | 'battle' | 'event' | 'result';

/** Yang boleh dilakukan scene terhadap aplikasi. */
export interface SceneContext {
  goTo(id: SceneId): void;
  /** Run yang sedang berjalan atau baru saja selesai; `null` sebelum run pertama. */
  readonly session: GameSession | null;
  /** Mulai run baru dengan seed acak dan menjadikannya `session`. */
  startNewRun(): GameSession;
}
