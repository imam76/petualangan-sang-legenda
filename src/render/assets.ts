import fontItalicUrl from '@fontsource/alegreya/files/alegreya-latin-400-italic.woff2?url';
import fontRegularUrl from '@fontsource/alegreya/files/alegreya-latin-400-normal.woff2?url';
import fontBoldUrl from '@fontsource/alegreya/files/alegreya-latin-700-normal.woff2?url';
import sansRegularUrl from '@fontsource/alegreya-sans/files/alegreya-sans-latin-400-normal.woff2?url';
import sansBoldUrl from '@fontsource/alegreya-sans/files/alegreya-sans-latin-700-normal.woff2?url';
import type { Sound } from '@pixi/sound';
import { Assets, type AssetsManifest, type Texture } from 'pixi.js';
import {
  FONT_FAMILY,
  ITEM_ICONS,
  MATERIAL_ICONS,
  OBJECT_ICON_DIR,
  PREMIUM_SPRITE_DIR,
  TEXT_FONT_FAMILY,
} from './theme';

const publicUrl = (path: string) => `${import.meta.env.BASE_URL}${encodeURI(path)}`;
/**
 * Aset milik proyek: aliasnya sama dengan path berkasnya di `public/assets/`
 * tanpa ekstensi, misalnya `latar/hutan-luar-siang` untuk
 * `assets/latar/hutan-luar-siang.png`. Aturan namanya di docs/lisensi-aset.md.
 */
const own = (alias: string, extension = 'png') => ({
  alias,
  src: publicUrl(`assets/${alias}.${extension}`),
});
/** Gambar dari paket UI "Cozy Free" (ZSSGameLab); lihat docs/lisensi-aset.md. */
const cozy = (path: string) => publicUrl(`assets/ui/Cozy Free/png/${path}`);
const cozyButton = (name: string) => cozy(`ui_components/buttons/cozy_button_${name}.png`);
/** Ikon benda dari paket "Cozy World UI Premium Pack"; lihat docs/lisensi-aset.md. */
const objectIcon = (file: string) => publicUrl(`${OBJECT_ICON_DIR}/${file}.png`);

/** Gambar lain dari paket yang sama (ikon item, lampu, dan sejenisnya). */
const premiumSprite = (file: string) => publicUrl(`${PREMIUM_SPRITE_DIR}/${file}.png`);

/** Alias tekstur ikon bahan `materialId` (#69). */
export const materialIconAlias = (materialId: string) => `bahan/${materialId}`;
/** Alias tekstur ikon item `itemId`; hanya ada untuk item di `ITEM_ICONS`. */
export const itemIconAlias = (itemId: string) => `item/${itemId}`;

/** Daftar semua aset, dikelompokkan per bundle. */
const manifest: AssetsManifest = {
  bundles: [
    {
      // Dimuat di layar loading, sebelum layar judul.
      name: 'inti',
      assets: [
        own('ui/lambang', 'svg'),
        own('ui/bingkai-potret-dialog', 'svg'),
        own('ui/bingkai-dialog-box', 'svg'),
        own('ui/bingkai-dialog-box-tanpa-plakat', 'svg'),
        // Bingkai kartu papan berlatar transparan, hasil scripts/hapus-latar.ts dari aset-mentah/ui/.
        own('ui/bingkai-kartu-v2'),
        own('ui/bingkai-kartu-monster-v2'),
        own('ui/bingkai-kartu-hero'),
        own('latar/hutan-luar-siang'),
        own('latar/hutan-luar-senja'),
        own('latar/hutan-luar-malam'),
        own('latar/rumah-nenek-gia-malam'),
        // Tokoh berlatar transparan, hasil scripts/hapus-latar.ts dari aset-mentah/tokoh/.
        own('tokoh/petualang-pemula'),
        own('tokoh/nenek-gia'),
        own('ikon/koin'),
        {
          alias: 'ikon/obrolan',
          src: premiumSprite('Icons system/a system brown/icon_system_chat_brown'),
        },
        {
          alias: 'ikon/main',
          src: premiumSprite('Icons system/b system beige/icon_system_play_beige'),
        },
        { alias: 'ikon/pedang', src: objectIcon('c/icon_sword_iron') },
        { alias: 'ikon/herba', src: cozy('icons/cozy_icon_herb_bundle__97x107.png') },
        ...Object.entries(MATERIAL_ICONS).map(([materialId, file]) => ({
          alias: materialIconAlias(materialId),
          src: objectIcon(file),
        })),
        ...Object.entries(ITEM_ICONS).map(([itemId, file]) => ({
          alias: itemIconAlias(itemId),
          src: premiumSprite(file),
        })),
        { alias: 'slot/isi', src: premiumSprite('Inv slots/a normal/inventory_slot_normal_01') },
        {
          alias: 'slot/isi-sorot',
          src: premiumSprite('Inv slots/b highlighted/inventory_slot_hover_01'),
        },
        { alias: 'slot/kosong', src: premiumSprite('Inv slots/a normal/inventory_slot_normal_03') },
        { alias: 'ikon/tas', src: objectIcon('c/icon_backpack') },
        { alias: 'ikon/hati', src: objectIcon('d/icon_heart') },
        { alias: 'tombol/utama', src: cozyButton('primary_normal__353x76') },
        { alias: 'tombol/utama-sorot', src: cozyButton('primary_hover__353x76') },
        { alias: 'tombol/utama-tekan', src: cozyButton('primary_pressed__353x76') },
        { alias: 'tombol/utama-mati', src: cozyButton('primary_disabled__353x76') },
        { alias: 'tombol/kedua', src: cozyButton('secondary_normal__356x77') },
        { alias: 'tombol/kedua-sorot', src: cozyButton('secondary_hover__356x77') },
        { alias: 'tombol/kedua-tekan', src: cozyButton('secondary_pressed__356x77') },
        { alias: 'tombol/kedua-mati', src: cozyButton('secondary_disabled__356x77') },
        {
          alias: 'tombol/panah-kiri',
          src: cozy('ui_components/other_controls/cozy_arrow_left__143x112.png'),
        },
        {
          alias: 'tombol/panah-kanan',
          src: cozy('ui_components/other_controls/cozy_arrow_right__143x112.png'),
        },
        {
          alias: 'ui/bingkai-bar',
          src: cozy('ui_components/bars/cozy_bar_frame_parchment__721x80.png'),
        },
        {
          alias: 'ui/bingkai-bulat',
          src: cozy('ui_components/slots_frames/cozy_slot_item_round__134x133.png'),
        },
        {
          alias: 'font/regular',
          src: fontRegularUrl,
          data: { family: FONT_FAMILY, weights: ['400'] },
        },
        { alias: 'font/bold', src: fontBoldUrl, data: { family: FONT_FAMILY, weights: ['700'] } },
        {
          alias: 'font/italic',
          src: fontItalicUrl,
          data: { family: FONT_FAMILY, weights: ['400'], style: 'italic' },
        },
        {
          alias: 'font/sans',
          src: sansRegularUrl,
          data: { family: TEXT_FONT_FAMILY, weights: ['400'] },
        },
        {
          alias: 'font/sans-bold',
          src: sansBoldUrl,
          data: { family: TEXT_FONT_FAMILY, weights: ['700'] },
        },
      ],
    },
    {
      // Dimuat lewat `loadAudio`, setelah interaksi pertama pemain.
      name: 'audio',
      assets: [own('audio/klik', 'wav')],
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
