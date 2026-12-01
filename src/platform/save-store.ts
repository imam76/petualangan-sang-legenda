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

const LEGACY_ENDINGS_KEY = 'petualangan-sang-legenda:akhir';

/**
 * Akhir cerita yang pernah dicapai, dari sebelum ada profil (#67). Sekarang akhir
 * cerita disimpan di profil; ini hanya dibaca selama profil belum ada.
 */
export function loadLegacyEndings(): string[] {
  try {
    const raw = window.localStorage.getItem(LEGACY_ENDINGS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}
