import { type ContentDb, indexContent } from '../core/content';
import type { StoryRunner } from '../core/story';
import { cards } from './cards';
import { backgrounds, classes, portraitParts } from './classes';
import { heroStart } from './hero';
import { items } from './items';
import { materials } from './materials';
import { monsters } from './monsters';
import { perks } from './perks';
import { progression, shop } from './progression';
import { quests } from './quests';
import { regions } from './regions';
import { skills } from './skills';
import { statuses } from './statuses';
import { endings, stories } from './stories';

/** Seluruh konten game. Untuk menambah konten, cukup tambah entri di file data yang sesuai. */
export const contentDb: ContentDb = {
  cards,
  monsters,
  items,
  materials,
  skills,
  statuses,
  regions,
  perks,
  classes,
  backgrounds,
  portraitParts,
  progression,
  shop,
  stories,
  endings,
  quests,
};

export { heroStart };

/**
 * Periksa konten dan siapkan untuk dipakai aturan game. Melempar error kalau konten tidak sah.
 *
 * Lapisan data tidak boleh memakai paket, jadi penjalan naskah datang dari luar.
 * Tanpa `storyRunner` kontennya tetap sah, tetapi kartu event tidak bisa dibuka;
 * game dan simulasi memakai `loadGameContent` di `src/story`, yang menyertakannya.
 */
export function loadContent(storyRunner: StoryRunner | null = null) {
  return indexContent(contentDb, storyRunner);
}
