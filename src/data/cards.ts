import type { CardDef } from '../core/content';

/**
 * Kartu papan. Angka kartu biasa masih sementara sampai konten wilayah 1 (#34).
 * Kartu boss Penjaga Gerbang tidak dipakai prolog; ia disimpan untuk bab berikutnya.
 */
export const cards: readonly CardDef[] = [
  { id: 'monster_tikus_gua', name: 'Tikus Hutan', kind: 'monster', monsterId: 'tikus_gua' },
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
      'tameng_kayu',
      'topi_kulit',
      'sepatu_kulit',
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
      'tameng_besi',
      'helm_besi',
      'sepatu_pengembara',
    ],
  },
  {
    id: 'peti_gelap',
    name: 'Peti Gelap',
    kind: 'treasure',
    loot: ['cincin_serakah', 'topeng_darah', 'jubah_terkutuk'],
  },

  // Hutan Luar (#69). Jumlah bahan per kartu berbeda supaya memilih kartu tetap
  // sebuah keputusan walau kebanyakan bahan biasa *(awal, usulan)*.
  { id: 'bahan_ranting', name: 'Ranting', kind: 'material', materialId: 'ranting', amount: 1 },
  { id: 'bahan_rumput', name: 'Rumput', kind: 'material', materialId: 'rumput', amount: 2 },
  { id: 'bahan_kayu', name: 'Kayu', kind: 'material', materialId: 'kayu', amount: 3 },
  { id: 'bahan_jamur', name: 'Jamur', kind: 'material', materialId: 'jamur', amount: 1 },
  { id: 'bahan_batu', name: 'Batu', kind: 'material', materialId: 'batu', amount: 2 },
  {
    id: 'bahan_tanaman_obat',
    name: 'Tanaman Obat',
    kind: 'material',
    materialId: 'tanaman_obat',
    amount: 1,
  },
  {
    id: 'bahan_sarang_telur',
    name: 'Sarang Telur',
    kind: 'material',
    materialId: 'telur',
    amount: 2,
  },
  {
    // Satu item, boleh di atas level hero: dijual atau disimpan sampai levelnya cukup.
    // Isi undiannya *(awal, usulan)*.
    id: 'temuan_langka',
    name: 'Temuan Langka',
    kind: 'treasure',
    loot: [
      'belati_tajam',
      'rompi_kulit',
      'cincin_tenaga',
      'kalung_cendekia',
      'lentera_tua',
      'pedang_besi',
      'zirah_besi',
      'gelang_perak',
      'tameng_kayu',
      'sepatu_kulit',
      'helm_besi',
    ],
  },

  // Kartu cerita prolog (docs/cerita.md). Tempat munculnya diatur alur wilayah di `regions.ts`.
  { id: 'cerita_mimpi_besar', name: 'Mimpi Besar', kind: 'event', storyId: 'mimpi_besar' },
  {
    id: 'cerita_nenek_tersesat',
    name: 'Nenek di Tepi Jalan',
    kind: 'event',
    storyId: 'nenek_tersesat',
  },
  { id: 'cerita_rumah_nenek', name: 'Rumah Nenek', kind: 'event', storyId: 'rumah_nenek' },
  { id: 'cerita_hutan_dalam', name: 'Hutan Dalam', kind: 'event', storyId: 'hutan_dalam' },
  {
    id: 'cerita_cincin_terjaga',
    name: 'Cincin yang Terjaga',
    kind: 'event',
    storyId: 'cincin_terjaga',
  },
  { id: 'cerita_pulang', name: 'Jalan Pulang', kind: 'event', storyId: 'pulang' },
];
