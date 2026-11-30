import fontRegularUrl from '@fontsource/alegreya/files/alegreya-latin-400-normal.woff2?url';
import fontBoldUrl from '@fontsource/alegreya/files/alegreya-latin-700-normal.woff2?url';
import type { Sound } from '@pixi/sound';
import { Assets, type AssetsManifest, type Texture } from 'pixi.js';
import { FONT_FAMILY } from './theme';

const publicUrl = (path: string) => `${import.meta.env.BASE_URL}${path}`;

/** Daftar semua aset, dikelompokkan per bundle. */
const manifest: AssetsManifest = {
  bundles: [
    {
      // Dimuat di layar loading, sebelum layar judul.
      name: 'inti',
      assets: [
        { alias: 'ui/lambang', src: publicUrl('assets/ui/lambang.svg') },
        { alias: 'latar/hutan-luar', src: publicUrl('assets/ui/hutan-luar.png') },
        { alias: 'hero/petualang-pemula', src: publicUrl('assets/ui/petualang-pemula.png') },
        {
          alias: 'font/regular',
          src: fontRegularUrl,
          data: { family: FONT_FAMILY, weights: ['400'] },
        },
        { alias: 'font/bold', src: fontBoldUrl, data: { family: FONT_FAMILY, weights: ['700'] } },
      ],
    },
    {
      // Dimuat lewat `loadAudio`, setelah interaksi pertama pemain.
      name: 'audio',
      assets: [{ alias: 'sfx/klik', src: publicUrl('assets/audio/klik.wav') }],
    },
  ],
};

export type BundleName = 'inti';

export async function initAssets(): Promise<void> {
  await Assets.init({ manifest });
}

/** Muat satu bundle; `onProgress` menerima kemajuan dari 0 sampai 1. */
export async function loadBundle(
  name: BundleName,
  onProgress?: (progress: number) => void,
): Promise<void> {
  await Assets.loadBundle(name, onProgress);
}

/** Ambil tekstur yang sudah dimuat. Melempar error kalau alias belum dimuat. */
export function texture(alias: string): Texture {
  if (!Assets.cache.has(alias)) throw new Error(`Tekstur "${alias}" belum dimuat`);
  return Assets.get<Texture>(alias);
}

let soundModule: typeof import('@pixi/sound') | null = null;
let audioLoading: Promise<void> | null = null;

/**
 * Muat pustaka audio beserta bundle `audio`. Panggil setelah interaksi pertama
 * pemain: browser tidak mengizinkan audio dimulai sebelum itu, dan menyiapkan
 * audio lebih awal memunculkan peringatan di konsol. Mengimpor `@pixi/sound`
 * sekaligus mendaftarkan pemuat file audio ke `Assets`.
 *
 * Aman dipanggil berkali-kali; pemuatan hanya terjadi sekali. Kalau gagal,
 * panggilan berikutnya mencoba lagi.
 */
export function loadAudio(): Promise<void> {
  audioLoading ??= (async () => {
    soundModule = await import('@pixi/sound');
    await Assets.loadBundle('audio');
  })().catch((error: unknown) => {
    audioLoading = null;
    throw error;
  });
  return audioLoading;
}

/** Ambil suara yang sudah dimuat. Melempar error kalau audio atau alias itu belum dimuat. */
export function sound(alias: string): Sound {
  const loaded: unknown = Assets.cache.has(alias) ? Assets.get(alias) : null;
  if (!soundModule || !(loaded instanceof soundModule.Sound)) {
    throw new Error(`Suara "${alias}" belum dimuat`);
  }
  return loaded;
}
