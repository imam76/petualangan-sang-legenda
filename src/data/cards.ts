import type { CardDef } from '../core/content';

/** Kartu papan contoh. Nama dan angka masih sementara sampai konten wilayah 1 (#34). */
export const cards: readonly CardDef[] = [
  { id: 'monster_tikus_gua', name: 'Tikus Gua', kind: 'monster', monsterId: 'tikus_gua' },
  {
    id: 'monster_serigala_hutan',
    name: 'Serigala Hutan',
    kind: 'monster',
    monsterId: 'serigala_hutan',
  },
  { id: 'monster_beruang_buas', name: 'Beruang Buas', kind: 'monster', monsterId: 'beruang_buas' },
  {
    id: 'boss_penjaga_gerbang',
    name: 'Penjaga Gerbang',
    kind: 'monster',
    monsterId: 'penjaga_gerbang',
  },
  { id: 'potion_kecil', name: 'Ramuan Kecil', kind: 'potion', heal: 5 },
  { id: 'perisai_kayu', name: 'Perisai Kayu', kind: 'shield', shield: 3 },
  { id: 'koin_segenggam', name: 'Segenggam Koin', kind: 'coin', coins: 5 },
  { id: 'pedagang_keliling', name: 'Pedagang Keliling', kind: 'merchant' },
  {
    id: 'peti_kayu',
    name: 'Peti Kayu',
    kind: 'treasure',
    loot: [
      'belati_tajam',
      'rompi_kulit',
      'jubah_pengembara',
      'cincin_tenaga',
      'kalung_cendekia',
      'taring_serigala',
      'lentera_tua',
      'gulungan_pelindung',
    ],
  },
  {
    id: 'peti_besi',
    name: 'Peti Besi',
    kind: 'treasure',
    loot: [
      'pedang_besi',
      'kapak_perang',
      'zirah_besi',
      'gelang_perak',
      'liontin_kehidupan',
      'kantong_rejeki',
      'gulungan_kuno',
      'ramuan_besar',
    ],
  },
  {
    id: 'peti_gelap',
    name: 'Peti Gelap',
    kind: 'treasure',
    loot: ['cincin_serakah', 'topeng_darah', 'jubah_terkutuk'],
  },
];
