import type { CardDef } from '../core/content';

/** Kartu papan contoh. Nama dan angka masih sementara sampai kartu dasar (#8) dikerjakan. */
export const cards: readonly CardDef[] = [
  { id: 'monster_tikus_gua', name: 'Tikus Gua', kind: 'monster', monsterId: 'tikus_gua' },
  {
    id: 'monster_serigala_hutan',
    name: 'Serigala Hutan',
    kind: 'monster',
    monsterId: 'serigala_hutan',
  },
  {
    id: 'boss_penjaga_gerbang',
    name: 'Penjaga Gerbang',
    kind: 'monster',
    monsterId: 'penjaga_gerbang',
  },
  { id: 'potion_kecil', name: 'Ramuan Kecil', kind: 'potion', heal: 5 },
  { id: 'perisai_kayu', name: 'Perisai Kayu', kind: 'shield', shield: 3 },
  { id: 'koin_segenggam', name: 'Segenggam Koin', kind: 'coin', coins: 5 },
];
