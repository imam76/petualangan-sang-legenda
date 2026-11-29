import { createGame, GameSession } from './core';
import { assertValidContent } from './core/content';
import { content } from './data';
import { createGameApp } from './render/app';
import { initAssets, loadBundle } from './render/assets';
import { SceneManager } from './render/scene';
import type { SceneContext, SceneId } from './render/scenes/context';
import { createLoadingScene } from './render/scenes/loading';
import { createPlaceholderScene } from './render/scenes/placeholder';
import { createResultScene } from './render/scenes/result';
import { createRunScene } from './render/scenes/run';
import { createTitleScene } from './render/scenes/title';

const SEED_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Seed acak yang mudah dibaca dan diketik ulang. Keacakan dibuat di sini, di luar core. */
function randomSeed(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (byte) => SEED_ALPHABET[byte % SEED_ALPHABET.length]).join('');
}

async function start(): Promise<void> {
  assertValidContent(content);

  const parent = document.getElementById('app');
  if (!parent) throw new Error('Elemen #app tidak ditemukan');
  const { app, world } = await createGameApp(parent);

  let session: GameSession | null = null;
  let loadProgress = 0;

  const context: SceneContext = {
    goTo: (id) => void scenes.goTo(id),
    get session() {
      return session;
    },
    startNewRun() {
      session = new GameSession(createGame({ seed: randomSeed() }));
      return session;
    },
  };

  const scenes = new SceneManager<SceneId>(world, app.ticker, {
    loading: () => createLoadingScene(() => loadProgress),
    title: () => createTitleScene(context),
    run: () => createRunScene(context),
    battle: () => createPlaceholderScene(context, 'Battle', 0x2b1a1a),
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

start().catch((error: unknown) => {
  console.error(error);
  const message = error instanceof Error ? error.message : String(error);
  const box = document.createElement('pre');
  box.style.cssText = 'color:#f3ead7;font:16px/1.5 monospace;padding:24px;white-space:pre-wrap';
  box.textContent = `Game gagal dimulai.\n\n${message}`;
  document.body.replaceChildren(box);
});
