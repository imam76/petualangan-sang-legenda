import type { HeroStart, SaveStore } from '../core';

/**
 * Penyimpanan untuk browser: `localStorage`. Antarmuka `SaveStore` sengaja
 * async supaya Electron dan Android (M9) bisa memakai penyimpanan aslinya
 * tanpa mengubah pemakai. Penyimpanan yang tidak tersedia (mode privat, kuota
 * penuh) melempar error dari `write`; `AutoSaver` melaporkannya dan permainan
 * tetap berjalan.
 */
export class LocalStorageSaveStore implements SaveStore {
  readonly #key: string;

  constructor(key = 'petualangan-sang-legenda:run') {
    this.#key = key;
  }

  async read(): Promise<string | null> {
    try {
      return window.localStorage.getItem(this.#key);
    } catch {
      return null;
    }
  }

  async write(data: string): Promise<void> {
    window.localStorage.setItem(this.#key, data);
  }

  async clear(): Promise<void> {
    window.localStorage.removeItem(this.#key);
  }
}

const HERO_DRAFT_KEY = 'petualangan-sang-legenda:hero';

/** Hero terakhir yang dibuat pemain, supaya layar buat hero tidak mulai dari nol tiap kali. */
export function loadHeroDraft(): HeroStart | null {
  try {
    const raw = window.localStorage.getItem(HERO_DRAFT_KEY);
    return raw ? (JSON.parse(raw) as HeroStart) : null;
  } catch {
    return null;
  }
}

export function storeHeroDraft(hero: HeroStart): void {
  try {
    window.localStorage.setItem(HERO_DRAFT_KEY, JSON.stringify(hero));
  } catch {
    // Tidak tersimpan; layar buat hero akan mulai dari bawaan.
  }
}

const ENDINGS_KEY = 'petualangan-sang-legenda:akhir';

/** Akhir cerita yang pernah dicapai, lintas run. Menentukan wilayah tempat run baru dimulai. */
export function loadReachedEndings(): Set<string> {
  try {
    const raw = window.localStorage.getItem(ENDINGS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : []);
  } catch {
    return new Set();
  }
}

export function storeReachedEndings(endings: ReadonlySet<string>): void {
  try {
    window.localStorage.setItem(ENDINGS_KEY, JSON.stringify([...endings]));
  } catch {
    // Tidak tersimpan; run berikutnya dimulai lagi dari wilayah yang sudah terbuka sebelumnya.
  }
}
