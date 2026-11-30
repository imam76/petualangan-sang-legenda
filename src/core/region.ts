import type { ActDef, DeckEntry, RegionDef } from './content';

/**
 * Hal-hal tentang susunan sebuah wilayah yang dipakai lebih dari satu modul:
 * babak mana yang berlaku di sebuah baris, dan entri dek mana yang boleh muncul di sana.
 */

/**
 * Babak yang berlaku di baris `row` (0 = baris pertama wilayah): babak terakhir
 * yang `fromRow`-nya tidak melewati `row`. `null` kalau wilayahnya tanpa babak.
 * Kartu penutup wilayah ikut babak terakhir.
 */
export function actAt(region: Pick<RegionDef, 'acts'>, row: number): ActDef | null {
  let current: ActDef | null = null;
  for (const act of region.acts ?? []) {
    if (act.fromRow <= row) current = act;
  }
  return current;
}

/** Apakah entri dek ini boleh muncul di baris `row`: di dalam rentang barisnya, dan di babaknya. */
export function entryAvailableAt(
  region: Pick<RegionDef, 'acts'>,
  entry: DeckEntry,
  row: number,
): boolean {
  if ((entry.fromRow ?? 0) > row) return false;
  if (entry.toRow !== undefined && entry.toRow < row) return false;
  if (entry.act !== undefined && actAt(region, row)?.id !== entry.act) return false;
  return true;
}

/**
 * Wilayah tempat run baru dimulai: wilayah terbuka yang paling akhir, menurut
 * akhir cerita yang pernah dicapai pemain di run-run sebelumnya.
 */
export function startingRegion(
  regions: readonly RegionDef[],
  reachedEndings: ReadonlySet<string>,
): RegionDef {
  const open = regions.filter(
    (region) => region.afterEnding === undefined || reachedEndings.has(region.afterEnding),
  );
  const region = open.at(-1);
  if (!region) throw new Error('Konten tidak punya wilayah yang terbuka');
  return region;
}
