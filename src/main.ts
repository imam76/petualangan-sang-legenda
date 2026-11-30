import {
  AutoSaver,
  createGame,
  GameSession,
  type GameState,
  type HeroStart,
  parseSave,
  startingRegion,
} from './core';
import { heroStart } from './data';
import {
  LocalStorageSaveStore,
  loadHeroDraft,
  loadReachedEndings,
  storeHeroDraft,
  storeReachedEndings,
} from './platform/save-store';
import { createGameApp } from './render/app';
import { initAssets, loadAudio, loadBundle } from './render/assets';
import { SceneManager } from './render/scene';
import { createBattleScene } from './render/scenes/battle';
import type { SceneContext, SceneId, SceneNote } from './render/scenes/context';
import { createCreateScene } from './render/scenes/create';
import { createLoadingScene } from './render/scenes/loading';
import { createPlaceholderScene } from './render/scenes/placeholder';
import { createResultScene } from './render/scenes/result';
import { createRunScene } from './render/scenes/run';
import { createTitleScene } from './render/scenes/title';
import { loadGameContent } from './story';

const SEED_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_SEED_LENGTH = 32;

/** Seed acak yang mudah dibaca dan diketik ulang. Keacakan dibuat di sini, di luar core. */
function randomSeed(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (byte) => SEED_ALPHABET[byte % SEED_ALPHABET.length]).join('');
}

/** Seed dari alamat halaman, misalnya `?seed=K7Q2M9XB`, supaya sebuah run bisa dibagikan dan diulang. */
function seedFromUrl(): string | null {
  const seed = new URLSearchParams(window.location.search).get('seed')?.trim();
  return seed ? seed.slice(0, MAX_SEED_LENGTH) : null;
}

/** Ganti seluruh halaman dengan pesan kesalahan, supaya kegagalan tidak berakhir sebagai layar kosong. */
function showFatalError(error: unknown): void {
  console.error(error);
  const message = error instanceof Error ? error.message : String(error);
  const box = document.createElement('pre');
  box.style.cssText = 'color:#f3ead7;font:16px/1.5 monospace;padding:24px;white-space:pre-wrap';
  box.textContent = `Game berhenti karena kesalahan.\n\n${message}`;
  document.body.replaceChildren(box);
}

async function start(): Promise<void> {
  // Melempar error berisi daftar masalah kalau data konten tidak sah.
  const content = loadGameContent();

  const parent = document.getElementById('app');
  if (!parent) throw new Error('Elemen #app tidak ditemukan');
  const { app, world } = await createGameApp(parent);

  // Audio baru dimuat setelah interaksi pertama pemain; lihat `loadAudio`.
  const startAudio = () => {
    loadAudio().catch((error: unknown) => console.error('Audio gagal dimuat:', error));
  };
  window.addEventListener('pointerdown', startAudio, { once: true });
  window.addEventListener('keydown', startAudio, { once: true });

  let session: GameSession | null = null;
  let note: SceneNote | null = null;
  let loadProgress = 0;
  const pinnedSeed = seedFromUrl();

  // Simpan otomatis tiap action. Penyimpanan yang gagal hanya dicatat; permainan tetap berjalan.
  const store = new LocalStorageSaveStore();
  const saver = new AutoSaver(store, (error) => console.warn('Save gagal ditulis:', error));
  let hasSave = (await store.read()) !== null;
  let heroDraft: HeroStart | null = loadHeroDraft();
  // Akhir cerita yang pernah dicapai membuka wilayah berikutnya (misi Nenek membuka Hutan Dalam).
  const reachedEndings = loadReachedEndings();
  let detachSaver: (() => void) | null = null;

  /** Jadikan `next` run yang berjalan: simpan statusnya, dan simpan tiap langkah berikutnya. */
  const adopt = (next: GameSession) => {
    detachSaver?.();
    session = next;
    detachSaver = saver.attach(next);
    next.subscribe((state) => {
      hasSave = state.phase !== 'ended';
      if (state.ending !== null && !reachedEndings.has(state.ending)) {
        reachedEndings.add(state.ending);
        storeReachedEndings(reachedEndings);
      }
    });
  };

  const context: SceneContext = {
    goTo: (id) => {
      scenes.goTo(id).catch(showFatalError);
    },
    content,
    get session() {
      return session;
    },
    pinnedSeed,
    startNewRun(seed, hero, regionId) {
      const seedToUse = seed ?? pinnedSeed ?? randomSeed();
      const regionToUse = regionId ?? startingRegion(content.db.regions, reachedEndings).id;
      const build = (start: HeroStart) =>
        createGame({ seed: seedToUse, regionId: regionToUse, hero: start }, content);
      let state: GameState;
      try {
        state = build(hero ?? heroDraft ?? heroStart);
      } catch (error) {
        // Hero tersimpan yang tidak cocok lagi dengan konten (misalnya sesudah pembaruan): pakai bawaan.
        console.warn('Hero tersimpan tidak bisa dipakai, memakai hero bawaan:', error);
        state = build(heroStart);
      }
      const next = new GameSession(content, state);
      adopt(next);
      // Run baru langsung menggantikan save lama, jadi "Lanjutkan" selalu menuju run terbaru.
      saver.save(state);
      hasSave = true;
      return next;
    },
    get hasSave() {
      return hasSave;
    },
    async continueRun() {
      const result = parseSave(await store.read(), content);
      if (!result.ok) {
        // Hanya save yang benar-benar rusak yang dibuang. Save dari versi game lain dibiarkan,
        // karena mungkin masih bisa dibuka oleh versi yang cocok.
        if (result.problem === 'corrupt' || result.problem === 'empty') {
          saver.clear();
          hasSave = false;
        }
        return { ok: false, message: result.message };
      }
      adopt(new GameSession(content, result.state));
      return { ok: true };
    },
    get heroDraft() {
      return heroDraft;
    },
    rememberHero(hero) {
      heroDraft = hero;
      storeHeroDraft(hero);
    },
    setNote(next) {
      note = next;
    },
    takeNote() {
      const taken = note;
      note = null;
      return taken;
    },
  };

  if (import.meta.env.DEV) {
    // Untuk memeriksa state dari konsol browser saat pengembangan: __GAME__.session.state
    (globalThis as { __GAME__?: SceneContext }).__GAME__ = context;
    // Memulai run dari state buatan, untuk memeriksa tampilan pada keadaan tertentu (naik level, toko, tas).
    (globalThis as { __GAME_LOAD__?: (state: GameState) => void }).__GAME_LOAD__ = (state) => {
      adopt(new GameSession(content, state));
      saver.save(state);
      hasSave = true;
    };
  }

  const scenes = new SceneManager<SceneId>(world, app.ticker, {
    loading: () => createLoadingScene(() => loadProgress),
    title: () => createTitleScene(context),
    create: () => createCreateScene(context),
    run: () => createRunScene(context),
    battle: () => createBattleScene(context),
    event: () => createPlaceholderScene(context, 'Event', 0x1d1a2e),
    result: () => createResultScene(context),
  });

  await scenes.goTo('loading');
  await initAssets();
  await loadBundle('inti', (progress) => {
    loadProgress = progress;
  });
  await scenes.goTo('title');
}

start().catch(showFatalError);
