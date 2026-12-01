import type { MaterialDef } from '../core/content';

/**
 * Bahan dari Hutan Luar (docs/gdd.md, Hutan Luar). Kelangkaan *(awal, usulan)*:
 * empat bahan pertama Biasa, tiga terakhir Langka. Ikonnya dipetakan per id di
 * lapisan tampilan (`MATERIAL_ICONS` di `src/render/theme.ts`).
 */
export const materials: readonly MaterialDef[] = [
  { id: 'ranting', name: 'Ranting', rarity: 'common' },
  { id: 'rumput', name: 'Rumput', rarity: 'common' },
  { id: 'kayu', name: 'Kayu', rarity: 'common' },
  { id: 'jamur', name: 'Jamur', rarity: 'common' },
  { id: 'batu', name: 'Batu', rarity: 'rare' },
  { id: 'tanaman_obat', name: 'Tanaman Obat', rarity: 'rare' },
  { id: 'telur', name: 'Telur', rarity: 'rare' },
];
