import type { RegionDef } from '../core/content';

/** Wilayah contoh. Komposisi sebenarnya ditetapkan saat konten wilayah 1 dikerjakan (#32, #34). */
export const regions: readonly RegionDef[] = [
  {
    id: 'hutan_awal',
    name: 'Hutan Awal',
    length: 12,
    deck: [
      { cardId: 'monster_tikus_gua', weight: 7 },
      { cardId: 'monster_serigala_hutan', weight: 7, fromRow: 2 },
      { cardId: 'monster_beruang_buas', weight: 3, fromRow: 5 },
      { cardId: 'potion_kecil', weight: 2 },
      { cardId: 'perisai_kayu', weight: 1 },
      { cardId: 'koin_segenggam', weight: 2 },
    ],
    bossCardId: 'boss_penjaga_gerbang',
  },
];
