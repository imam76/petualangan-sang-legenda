import type { ContentIndex, GameSession, HeroStart, Profile } from '../../core';
import type { FeedbackTone } from '../board/describe';

/** Pesan singkat dari satu scene untuk scene berikutnya, misalnya hasil battle untuk catatan di papan. */
export interface SceneNote {
  readonly text: string;
  readonly tone: FeedbackTone;
}

export type SceneId =
  | 'loading'
  | 'title'
  | 'create'
  | 'village'
  | 'run'
  | 'battle'
  | 'event'
  | 'result';

/** Hasil Lanjutkan: scene yang dituju (run tersimpan, atau desa), atau alasan gagal. */
export type ContinueResult =
  | { readonly ok: true; readonly scene: 'run' | 'village' }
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
   * Berangkat ke wilayah `regionId` dengan hero dari profil, dan jadikan run itu
   * `session`. Tanpa `seed`, dipakai seed dari alamat halaman kalau ada, atau
   * seed acak. Melempar error kalau belum ada profil.
   */
  startNewRun(regionId: string, seed?: string): GameSession;
  /**
   * Buat hero baru dan jadikan profil, menggantikan hero lama beserta run-nya
   * yang belum selesai. Pilihan di layar buat hero diingat untuk lain kali.
   */
  startNewHero(hero: HeroStart): void;
  /** Ada run tersimpan yang belum selesai. */
  readonly hasSave: boolean;
  /** Hero yang dibawa terus, atau `null` kalau belum pernah dibuat. */
  readonly profile: Profile | null;
  /**
   * Lanjutkan run tersimpan, atau kalau tidak ada, kembali ke desa dengan hero
   * dari profil. Save yang rusak dibuang dan dilaporkan, tanpa crash.
   */
  continueRun(): Promise<ContinueResult>;
  /** Masalah saat membaca profil di awal permainan, untuk ditampilkan di layar judul. */
  readonly profileProblem: string | null;
  /** Hero terakhir yang dibuat pemain, atau `null` kalau belum pernah. */
  readonly heroDraft: HeroStart | null;
  /** Titipkan pesan untuk scene berikutnya. */
  setNote(note: SceneNote | null): void;
  /** Ambil pesan titipan (sekali pakai). */
  takeNote(): SceneNote | null;
}
