import type { ContentIndex, GameSession, HeroStart } from '../../core';
import type { FeedbackTone } from '../board/describe';

/** Pesan singkat dari satu scene untuk scene berikutnya, misalnya hasil battle untuk catatan di papan. */
export interface SceneNote {
  readonly text: string;
  readonly tone: FeedbackTone;
}

export type SceneId = 'loading' | 'title' | 'create' | 'run' | 'battle' | 'event' | 'result';

/** Hasil mencoba melanjutkan run dari save. */
export type ContinueResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly message: string };

/** Yang boleh dilakukan scene terhadap aplikasi. */
export interface SceneContext {
  goTo(id: SceneId): void;
  /** Konten game, tersedia sebelum ada run (layar buat hero membutuhkannya). */
  readonly content: ContentIndex;
  /** Run yang sedang berjalan atau baru saja selesai; `null` sebelum run pertama. */
  readonly session: GameSession | null;
  /** Seed dari alamat halaman (`?seed=...`), kalau ada. Run baru memakainya sebagai ganti seed acak. */
  readonly pinnedSeed: string | null;
  /**
   * Mulai run baru dan menjadikannya `session`. Tanpa `seed`, dipakai seed
   * dari alamat halaman kalau ada, atau seed acak. Tanpa `hero`, dipakai hero
   * terakhir yang dibuat pemain, atau hero bawaan. Tanpa `regionId`, dipakai
   * wilayah terbuka yang paling akhir menurut akhir cerita yang pernah dicapai.
   */
  startNewRun(seed?: string, hero?: HeroStart, regionId?: string): GameSession;
  /** Ada save yang bisa dilanjutkan. */
  readonly hasSave: boolean;
  /** Muat save dan jadikan `session`. Save yang rusak dibuang dan dilaporkan, tanpa crash. */
  continueRun(): Promise<ContinueResult>;
  /** Hero terakhir yang dibuat pemain, atau `null` kalau belum pernah. */
  readonly heroDraft: HeroStart | null;
  /** Ingat hero ini untuk run berikutnya. */
  rememberHero(hero: HeroStart): void;
  /** Titipkan pesan untuk scene berikutnya. */
  setNote(note: SceneNote | null): void;
  /** Ambil pesan titipan (sekali pakai). */
  takeNote(): SceneNote | null;
}
