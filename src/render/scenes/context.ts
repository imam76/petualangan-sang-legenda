import type { GameSession } from '../../core';
import type { FeedbackTone } from '../board/describe';

/** Pesan singkat dari satu scene untuk scene berikutnya, misalnya hasil battle untuk catatan di papan. */
export interface SceneNote {
  readonly text: string;
  readonly tone: FeedbackTone;
}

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
  /** Titipkan pesan untuk scene berikutnya. */
  setNote(note: SceneNote | null): void;
  /** Ambil pesan titipan (sekali pakai). */
  takeNote(): SceneNote | null;
}
