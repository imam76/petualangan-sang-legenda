import { type ContentDb, indexContent } from '../core/content';
import { cards } from './cards';
import { backgrounds, classes, portraitParts } from './classes';
import { heroStart } from './hero';
import { items } from './items';
import { monsters } from './monsters';
import { perks } from './perks';
import { progression, shop } from './progression';
import { regions } from './regions';
import { skills } from './skills';
import { statuses } from './statuses';

/** Seluruh konten game. Untuk menambah konten, cukup tambah entri di file data yang sesuai. */
export const contentDb: ContentDb = {
  cards,
  monsters,
  items,
  skills,
  statuses,
  regions,
  perks,
  classes,
  backgrounds,
  portraitParts,
  progression,
  shop,
};

export { heroStart };

/** Periksa konten dan siapkan untuk dipakai aturan game. Melempar error kalau konten tidak sah. */
export function loadContent() {
  return indexContent(contentDb);
}
