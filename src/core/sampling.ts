import type { Draft } from './draft';
import { nextInt, type RngState } from './rng';

/**
 * Undi `count` anggota berbeda dari `items`, makin besar bobot makin mungkin
 * terpilih. Urutan hasil mengikuti urutan undian. Hasilnya hanya bergantung
 * pada isi `items` (menurut urutannya) dan state RNG, jadi seed yang sama
 * selalu menghasilkan undian yang sama. Bobot harus bilangan bulat positif.
 */
export function sampleWeighted<T>(
  rng: Draft<RngState>,
  items: readonly T[],
  weightOf: (item: T) => number,
  count: number,
): T[] {
  const pool = [...items];
  const picked: T[] = [];
  while (picked.length < count && pool.length > 0) {
    const total = pool.reduce((sum, item) => sum + weightOf(item), 0);
    let roll = nextInt(rng, 1, total);
    let index = 0;
    for (; index < pool.length - 1; index++) {
      roll -= weightOf(pool[index] as T);
      if (roll <= 0) break;
    }
    picked.push(...pool.splice(index, 1));
  }
  return picked;
}
