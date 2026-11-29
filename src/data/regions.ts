import type { RegionDef } from '../core/content';

/** Wilayah contoh. Komposisi sebenarnya ditetapkan saat konten wilayah 1 dikerjakan (#32, #34). */
export const regions: readonly RegionDef[] = [
  {
    id: 'hutan_awal',
    name: 'Hutan Awal',
    length: 14,
    deck: [
      { cardId: 'monster_tikus_gua', weight: 9 },
      { cardId: 'monster_serigala_hutan', weight: 9, fromRow: 2 },
      { cardId: 'monster_beruang_buas', weight: 6, fromRow: 6 },
      { cardId: 'potion_kecil', weight: 2 },
      { cardId: 'perisai_kayu', weight: 1 },
      { cardId: 'koin_segenggam', weight: 2 },
      { cardId: 'pedagang_keliling', weight: 1, fromRow: 3 },
      { cardId: 'peti_kayu', weight: 1 },
      { cardId: 'peti_besi', weight: 1, fromRow: 4 },
      { cardId: 'peti_gelap', weight: 1, fromRow: 5 },
    ],
    bossCardId: 'boss_penjaga_gerbang',
  },
];
