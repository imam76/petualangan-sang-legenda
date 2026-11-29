import type { Container } from 'pixi.js';
import { destroyView } from './destroy';

export interface Scene {
  /** Akar tampilan scene, digambar pada bidang desain. */
  readonly view: Container;
  /** Dipanggil tiap frame selama scene aktif. */
  update?(deltaMs: number): void;
  /** Dipanggil sekali sebelum tampilan dihancurkan; tempat melepas pendengar. */
  destroy?(): void;
}

type FrameCallback = (clock: { deltaMS: number }) => void;

/** Bagian dari Ticker Pixi yang dipakai di sini; bisa diganti tiruan di test. */
export interface FrameClock {
  add(callback: FrameCallback): unknown;
  remove(callback: FrameCallback): unknown;
}

/**
 * Mengatur scene mana yang tampil dan transisi pudar di antaranya.
 * Hanya satu scene aktif pada satu waktu; scene dibuat baru tiap kali dimasuki.
 */
export class SceneManager<Id extends string> {
  readonly #root: Container;
  readonly #clock: FrameClock;
  readonly #factories: Record<Id, () => Scene>;
  readonly #fadeMs: number;
  #current: { id: Id; scene: Scene } | null = null;
  #busy = false;
  #queued: Id | null = null;

  constructor(
    root: Container,
    clock: FrameClock,
    factories: Record<Id, () => Scene>,
    fadeMs = 200,
  ) {
    this.#root = root;
    this.#clock = clock;
    this.#factories = factories;
    this.#fadeMs = fadeMs;
    this.#clock.add((clock) => this.#current?.scene.update?.(clock.deltaMS));
  }

  get currentId(): Id | null {
    return this.#current?.id ?? null;
  }

  /**
   * Pindah ke scene `id`. Kalau dipanggil saat transisi masih berjalan,
   * permintaan terakhir dijalankan setelah transisi itu selesai.
   */
  async goTo(id: Id): Promise<void> {
    if (this.#busy) {
      this.#queued = id;
      return;
    }

    this.#busy = true;
    this.#root.interactiveChildren = false;
    try {
      const previous = this.#current;
      if (previous) {
        await this.#fade(previous.scene.view, 1, 0);
        this.#root.removeChild(previous.scene.view);
        previous.scene.destroy?.();
        destroyView(previous.scene.view);
        this.#current = null;
      }

      const scene = this.#factories[id]();
      scene.view.alpha = 0;
      this.#root.addChild(scene.view);
      this.#current = { id, scene };
      await this.#fade(scene.view, 0, 1);
    } finally {
      this.#root.interactiveChildren = true;
      this.#busy = false;
    }

    const queued = this.#queued;
    this.#queued = null;
    if (queued !== null && queued !== id) {
      await this.goTo(queued);
    }
  }

  #fade(view: Container, from: number, to: number): Promise<void> {
    view.alpha = from;
    if (this.#fadeMs <= 0) {
      view.alpha = to;
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      let elapsed = 0;
      const step: FrameCallback = (clock) => {
        elapsed += clock.deltaMS;
        const progress = Math.min(1, elapsed / this.#fadeMs);
        view.alpha = from + (to - from) * progress;
        if (progress >= 1) {
          this.#clock.remove(step);
          resolve();
        }
      };
      this.#clock.add(step);
    });
  }
}
