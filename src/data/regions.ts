import type { RegionDef } from '../core/content';

/** Wilayah contoh. Komposisi dek sebenarnya masuk lewat #9. */
export const regions: readonly RegionDef[] = [
  {
    id: 'hutan_awal',
    name: 'Hutan Awal',
    length: 12,
    deck: [
      { cardId: 'monster_tikus_gua', weight: 4 },
      { cardId: 'monster_serigala_hutan', weight: 2 },
      { cardId: 'potion_kecil', weight: 2 },
      { cardId: 'perisai_kayu', weight: 2 },
      { cardId: 'koin_segenggam', weight: 3 },
    ],
    bossCardId: 'boss_penjaga_gerbang',
  },
];
