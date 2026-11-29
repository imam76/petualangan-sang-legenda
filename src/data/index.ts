import type { ContentDb } from '../core/content';
import { cards } from './cards';
import { items } from './items';
import { monsters } from './monsters';
import { regions } from './regions';
import { skills } from './skills';

/** Seluruh konten game. Untuk menambah konten, cukup tambah entri di file data yang sesuai. */
export const content: ContentDb = { cards, monsters, items, skills, regions };
