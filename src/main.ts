import { createGame, GameSession } from './core';
import { heroStart, loadContent } from './data';
import { createGameApp } from './render/app';
import { initAssets, loadAudio, loadBundle } from './render/assets';
import { SceneManager } from './render/scene';
import { createBattleScene } from './render/scenes/battle';
import type { SceneContext, SceneId, SceneNote } from './render/scenes/context';
import { createLoadingScene } from './render/scenes/loading';
import { createPlaceholderScene } from './render/scenes/placeholder';
import { createResultScene } from './render/scenes/result';
import { createRunScene } from './render/scenes/run';
import { createTitleScene } from './render/scenes/title';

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
  const content = loadContent();
  const firstRegion = content.db.regions[0];
  if (!firstRegion) throw new Error('Konten tidak punya wilayah');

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

  const context: SceneContext = {
    goTo: (id) => {
      scenes.goTo(id).catch(showFatalError);
    },
    get session() {
      return session;
    },
    pinnedSeed,
    startNewRun(seed) {
      const config = {
        seed: seed ?? pinnedSeed ?? randomSeed(),
        regionId: firstRegion.id,
        hero: heroStart,
      };
      session = new GameSession(content, createGame(config, content));
      return session;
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
  }

  const scenes = new SceneManager<SceneId>(world, app.ticker, {
    loading: () => createLoadingScene(() => loadProgress),
    title: () => createTitleScene(context),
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
