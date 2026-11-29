export type Easing = (progress: number) => number;

export const linear: Easing = (t) => t;
export const easeOutCubic: Easing = (t) => 1 - (1 - t) ** 3;
export const easeInCubic: Easing = (t) => t ** 3;
export const easeInOutCubic: Easing = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

interface Tween {
  elapsed: number;
  readonly durationMs: number;
  readonly easing: Easing;
  readonly apply: (progress: number) => void;
  readonly resolve: () => void;
}

/**
 * Menjalankan animasi berbasis waktu. Pemiliknya (sebuah scene) memanggil
 * `update` tiap frame. Tiap animasi mengembalikan promise yang selesai saat
 * animasinya mencapai akhir, jadi urutan animasi bisa ditulis dengan `await`.
 */
export class Animator {
  readonly #tweens = new Set<Tween>();

  /** `true` selama masih ada animasi yang berjalan. */
  get busy(): boolean {
    return this.#tweens.size > 0;
  }

  /** Panggil `apply` dengan kemajuan 0 sampai 1 (sudah dilewatkan ke `easing`) selama `durationMs`. */
  run(
    durationMs: number,
    apply: (progress: number) => void,
    easing: Easing = easeOutCubic,
  ): Promise<void> {
    if (!(durationMs > 0)) {
      apply(easing(1));
      return Promise.resolve();
    }
    apply(easing(0));
    return new Promise((resolve) => {
      this.#tweens.add({ elapsed: 0, durationMs, easing, apply, resolve });
    });
  }

  /** Gerakkan properti angka `target` dari nilainya sekarang ke nilai di `to`. */
  to<T extends object>(
    target: T,
    to: { readonly [K in keyof T]?: number },
    durationMs: number,
    easing: Easing = easeOutCubic,
  ): Promise<void> {
    const keys = Object.keys(to) as (keyof T & string)[];
    const from = new Map(keys.map((key) => [key, Number(target[key])]));
    return this.run(
      durationMs,
      (progress) => {
        for (const key of keys) {
          const start = from.get(key) ?? 0;
          const end = to[key] ?? start;
          (target as Record<string, number>)[key] = start + (end - start) * progress;
        }
      },
      easing,
    );
  }

  /** Tunggu `durationMs` tanpa mengubah apa pun. */
  wait(durationMs: number): Promise<void> {
    return this.run(durationMs, () => {}, linear);
  }

  /** Majukan semua animasi sebesar `deltaMs`. */
  update(deltaMs: number): void {
    for (const tween of [...this.#tweens]) {
      tween.elapsed += deltaMs;
      const progress = Math.min(1, tween.elapsed / tween.durationMs);
      tween.apply(tween.easing(progress));
      if (progress >= 1) {
        this.#tweens.delete(tween);
        tween.resolve();
      }
    }
  }

  /**
   * Buang semua animasi tanpa menyelesaikannya. Dipakai saat pemiliknya
   * dihancurkan; promise yang masih menunggu tidak akan pernah lanjut.
   */
  clear(): void {
    this.#tweens.clear();
  }
}
