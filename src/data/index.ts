import { type ContentDb, indexContent } from '../core/content';
import { cards } from './cards';
import { items } from './items';
import { monsters } from './monsters';
import { regions } from './regions';
import { skills } from './skills';

/** Seluruh konten game. Untuk menambah konten, cukup tambah entri di file data yang sesuai. */
export const contentDb: ContentDb = { cards, monsters, items, skills, regions };

/** Periksa konten dan siapkan untuk dipakai aturan game. Melempar error kalau konten tidak sah. */
export function loadContent() {
  return indexContent(contentDb);
}
