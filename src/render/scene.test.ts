import { describe, expect, test } from 'bun:test';
import { Container } from 'pixi.js';
import { type FrameClock, type Scene, SceneManager } from './scene';

type SceneId = 'a' | 'b' | 'c';

class FakeClock implements FrameClock {
  readonly #callbacks = new Set<(clock: { deltaMS: number }) => void>();

  add(callback: (clock: { deltaMS: number }) => void) {
    this.#callbacks.add(callback);
  }

  remove(callback: (clock: { deltaMS: number }) => void) {
    this.#callbacks.delete(callback);
  }

  /** Jalankan satu frame, lalu beri kesempatan promise yang menunggu untuk lanjut. */
  async tick(deltaMS: number) {
    for (const callback of [...this.#callbacks]) callback({ deltaMS });
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

function setup(fadeMs = 100) {
  const root = new Container();
  const clock = new FakeClock();
  const log: string[] = [];
  const make = (id: SceneId) => (): Scene => {
    log.push(`buat:${id}`);
    return {
      view: new Container(),
      update: (deltaMs) => log.push(`update:${id}:${deltaMs}`),
      destroy: () => log.push(`hancur:${id}`),
    };
  };
  const scenes = new SceneManager<SceneId>(
    root,
    clock,
    { a: make('a'), b: make('b'), c: make('c') },
    fadeMs,
  );
  return { root, clock, log, scenes };
}

describe('SceneManager', () => {
  test('scene pertama muncul dengan memudar masuk', async () => {
    const { root, clock, scenes } = setup(100);

    const done = scenes.goTo('a');
    expect(scenes.currentId).toBe('a');
    expect(root.children).toHaveLength(1);
    expect(root.children[0]?.alpha).toBe(0);

    await clock.tick(50);
    expect(root.children[0]?.alpha).toBeCloseTo(0.5);

    await clock.tick(50);
    await done;
    expect(root.children[0]?.alpha).toBe(1);
  });

  test('pindah scene: yang lama memudar keluar lalu dihancurkan, yang baru memudar masuk', async () => {
    const { root, clock, log, scenes } = setup(100);
    const first = scenes.goTo('a');
    await clock.tick(100);
    await first;
    const viewA = root.children[0];
    log.length = 0;

    const second = scenes.goTo('b');
    await clock.tick(40);
    expect(scenes.currentId).toBe('a');
    expect(viewA?.alpha).toBeCloseTo(0.6);

    await clock.tick(60);
    expect(scenes.currentId).toBe('b');
    expect(viewA?.destroyed).toBe(true);
    expect(root.children).toHaveLength(1);
    expect(root.children[0]).not.toBe(viewA);

    await clock.tick(100);
    await second;
    expect(root.children[0]?.alpha).toBe(1);
    expect(log.filter((entry) => !entry.startsWith('update'))).toEqual(['hancur:a', 'buat:b']);
  });

  test('input dimatikan selama transisi dan menyala lagi sesudahnya', async () => {
    const { root, clock, scenes } = setup(100);

    const done = scenes.goTo('a');
    expect(root.interactiveChildren).toBe(false);
    await clock.tick(100);
    await done;
    expect(root.interactiveChildren).toBe(true);
  });

  test('permintaan saat transisi berjalan diantrekan; yang terakhir yang dipakai', async () => {
    const { root, clock, log, scenes } = setup(100);

    const first = scenes.goTo('a');
    void scenes.goTo('b');
    void scenes.goTo('c');
    expect(scenes.currentId).toBe('a');

    for (let i = 0; i < 4; i++) await clock.tick(100);
    await first;

    expect(scenes.currentId).toBe('c');
    expect(root.children).toHaveLength(1);
    expect(root.interactiveChildren).toBe(true);
    expect(log.filter((entry) => !entry.startsWith('update'))).toEqual([
      'buat:a',
      'hancur:a',
      'buat:c',
    ]);
  });

  test('memasuki scene yang sama lagi membuat scene baru', async () => {
    const { clock, log, scenes } = setup(0);

    await scenes.goTo('a');
    await scenes.goTo('a');
    await clock.tick(0);

    expect(log.filter((entry) => !entry.startsWith('update'))).toEqual([
      'buat:a',
      'hancur:a',
      'buat:a',
    ]);
  });

  test('update hanya dipanggil untuk scene yang aktif', async () => {
    const { clock, log, scenes } = setup(0);
    await scenes.goTo('a');
    await scenes.goTo('b');
    log.length = 0;

    await clock.tick(16);

    expect(log).toEqual(['update:b:16']);
  });
});
