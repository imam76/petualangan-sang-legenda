import fontRegularUrl from '@fontsource/alegreya/files/alegreya-latin-400-normal.woff2?url';
import fontBoldUrl from '@fontsource/alegreya/files/alegreya-latin-700-normal.woff2?url';
import { Sound } from '@pixi/sound';
import { Assets, type AssetsManifest, type Texture } from 'pixi.js';
import { FONT_FAMILY } from './theme';

const publicUrl = (path: string) => `${import.meta.env.BASE_URL}${path}`;

/**
 * Daftar semua aset, dikelompokkan per bundle. Mengimpor `@pixi/sound`
 * mendaftarkan pemuat audio ke `Assets`, jadi file audio cukup didaftar di sini.
 */
const manifest: AssetsManifest = {
  bundles: [
    {
      name: 'inti',
      assets: [
        { alias: 'ui/lambang', src: publicUrl('assets/ui/lambang.svg') },
        {
          alias: 'font/regular',
          src: fontRegularUrl,
          data: { family: FONT_FAMILY, weights: ['400'] },
        },
        { alias: 'font/bold', src: fontBoldUrl, data: { family: FONT_FAMILY, weights: ['700'] } },
        { alias: 'sfx/klik', src: publicUrl('assets/audio/klik.wav') },
      ],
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
  const loaded = Assets.get<Texture | undefined>(alias);
  if (!loaded) throw new Error(`Tekstur "${alias}" belum dimuat`);
  return loaded;
}

/** Ambil suara yang sudah dimuat. Melempar error kalau alias belum dimuat. */
export function sound(alias: string): Sound {
  const loaded = Assets.get<unknown>(alias);
  if (!(loaded instanceof Sound)) throw new Error(`Suara "${alias}" belum dimuat`);
  return loaded;
}
