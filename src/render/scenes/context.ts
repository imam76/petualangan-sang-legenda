import type { GameSession } from '../../core';

export type SceneId = 'loading' | 'title' | 'run' | 'battle' | 'event' | 'result';

/** Yang boleh dilakukan scene terhadap aplikasi. */
export interface SceneContext {
  goTo(id: SceneId): void;
  /** Run yang sedang berjalan atau baru saja selesai; `null` sebelum run pertama. */
  readonly session: GameSession | null;
  /** Seed dari alamat halaman (`?seed=...`), kalau ada. Run baru memakainya sebagai ganti seed acak. */
  readonly pinnedSeed: string | null;
  /**
   * Mulai run baru dan menjadikannya `session`. Tanpa `seed`, dipakai seed
   * dari alamat halaman kalau ada, atau seed acak.
   */
  startNewRun(seed?: string): GameSession;
}
