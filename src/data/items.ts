import type { ItemDef } from '../core/content';

/**
 * Item permainan: habis pakai, jimat (pasif), dan equipment (senjata, zirah,
 * aksesori), sebagian di antaranya terkutuk. Harga mengikuti kelangkaan:
 * biasa 8 sampai 30, langka 35 sampai 60, legendaris 100 sampai 140 (dijaga
 * test data). Harga 0 berarti tidak dijual. Item terkutuk tidak pernah dijual;
 * mereka hanya datang dari peti gelap.
 */
export const items: readonly ItemDef[] = [
  // Habis pakai
  {
    id: 'ramuan_penyembuh',
    name: 'Ramuan Penyembuh',
    description: 'Pulihkan 8 HP.',
    kind: 'consumable',
    rarity: 'common',
    price: 10,
    use: [{ type: 'heal', amount: 8 }],
  },
  {
    id: 'ramuan_besar',
    name: 'Ramuan Besar',
    description: 'Pulihkan 16 HP.',
    kind: 'consumable',
    rarity: 'rare',
    price: 36,
    use: [{ type: 'heal', amount: 16 }],
  },
  {
    id: 'gulungan_pelindung',
    name: 'Gulungan Pelindung',
    description: 'Perisai sementara 6 sampai awal giliran Anda berikutnya.',
    kind: 'consumable',
    rarity: 'common',
    price: 14,
    use: [{ type: 'gainTempShield', amount: 6 }],
  },
  {
    id: 'penawar_racun',
    name: 'Penawar Racun',
    description: 'Cabut Racun dan pulihkan 3 HP.',
    kind: 'consumable',
    rarity: 'common',
    price: 8,
    use: [
      { type: 'removeStatus', status: 'racun' },
      { type: 'heal', amount: 3 },
    ],
  },

  // Senjata: menentukan dadu Serang
  {
    id: 'pedang_latih',
    name: 'Pedang Latih',
    description: 'Pedang tumpul untuk berlatih. Dadu serang 1d6.',
    kind: 'weapon',
    rarity: 'common',
    price: 0,
    weaponDice: '1d6',
  },
  {
    id: 'belati_tajam',
    name: 'Belati Tajam',
    description: 'Ringan dan cepat. Dadu serang 1d4+2, Kelincahan +1.',
    kind: 'weapon',
    rarity: 'common',
    price: 22,
    weaponDice: '1d4+2',
    bonuses: { agility: 1 },
  },
  {
    id: 'pedang_besi',
    name: 'Pedang Besi',
    description: 'Pedang yang ditempa dengan baik. Dadu serang 1d8+1.',
    kind: 'weapon',
    rarity: 'rare',
    price: 48,
    weaponDice: '1d8+1',
  },
  {
    id: 'kapak_perang',
    name: 'Kapak Perang',
    description: 'Berat dan mematikan. Dadu serang 2d4, Kekuatan +1. Dipegang dua tangan.',
    kind: 'weapon',
    rarity: 'rare',
    price: 42,
    weaponDice: '2d4',
    // Pilihan antara dadu besar dan tameng *(awal, usulan)*.
    twoHanded: true,
    bonuses: { strength: 1 },
  },
  {
    id: 'bilah_fajar',
    name: 'Bilah Fajar',
    description: 'Bilah legenda yang bersinar. Dadu serang 2d6; tiap serangan memulihkan 1 HP.',
    kind: 'weapon',
    rarity: 'legendary',
    price: 120,
    weaponDice: '2d6',
    rules: [{ on: 'attack', effects: [{ type: 'heal', amount: 1 }] }],
  },

  // Zirah
  {
    id: 'jubah_pengembara',
    name: 'Jubah Pengembara',
    description: 'Jubah ringan. Kelincahan +1.',
    kind: 'armor',
    rarity: 'common',
    price: 18,
    bonuses: { agility: 1 },
  },
  {
    id: 'rompi_kulit',
    name: 'Rompi Kulit',
    description: 'Di awal battle, dapat 2 Perisai sementara.',
    kind: 'armor',
    rarity: 'common',
    price: 24,
    rules: [{ on: 'battleStart', effects: [{ type: 'gainTempShield', amount: 2 }] }],
  },
  {
    id: 'zirah_besi',
    name: 'Zirah Besi',
    description: 'Di awal battle, dapat 4 Perisai sementara. Kelincahan -1.',
    kind: 'armor',
    rarity: 'rare',
    price: 52,
    bonuses: { agility: -1 },
    rules: [{ on: 'battleStart', effects: [{ type: 'gainTempShield', amount: 4 }] }],
  },
  {
    id: 'zirah_naga',
    name: 'Zirah Sisik Naga',
    description: 'Di awal battle, dapat 6 Perisai sementara. Kekuatan +1.',
    kind: 'armor',
    rarity: 'legendary',
    price: 130,
    bonuses: { strength: 1 },
    rules: [{ on: 'battleStart', effects: [{ type: 'gainTempShield', amount: 6 }] }],
  },

  // Tameng (tangan kiri): memperkuat Bertahan *(awal, usulan)*.
  {
    id: 'tameng_kayu',
    name: 'Tameng Kayu',
    description: 'Saat Bertahan, dapat 2 Perisai sementara tambahan.',
    kind: 'shield',
    rarity: 'common',
    price: 14,
    rules: [{ on: 'defend', effects: [{ type: 'gainTempShield', amount: 2 }] }],
  },
  {
    id: 'tameng_besi',
    name: 'Tameng Besi',
    description: 'Saat Bertahan, dapat 4 Perisai sementara tambahan.',
    kind: 'shield',
    rarity: 'rare',
    price: 40,
    rules: [{ on: 'defend', effects: [{ type: 'gainTempShield', amount: 4 }] }],
  },
  {
    id: 'tameng_fajar',
    name: 'Tameng Fajar',
    description: 'Saat Bertahan, dapat 5 Perisai sementara tambahan dan pulihkan 2 HP.',
    kind: 'shield',
    rarity: 'legendary',
    price: 110,
    rules: [
      {
        on: 'defend',
        effects: [
          { type: 'gainTempShield', amount: 5 },
          { type: 'heal', amount: 2 },
        ],
      },
    ],
  },

  // Helm (kepala): kebal status yang melemahkan *(awal, usulan)*.
  {
    id: 'topi_kulit',
    name: 'Topi Kulit',
    description: 'Kebal Lemah.',
    kind: 'helmet',
    rarity: 'common',
    price: 12,
    immuneTo: ['lemah'],
  },
  {
    id: 'helm_besi',
    name: 'Helm Besi',
    description: 'Kebal Lemah dan Rentan.',
    kind: 'helmet',
    rarity: 'rare',
    price: 44,
    immuneTo: ['lemah', 'rentan'],
  },
  {
    id: 'helm_pahlawan',
    name: 'Helm Pahlawan',
    description: 'Kebal Lemah, Rentan, dan Racun.',
    kind: 'helmet',
    rarity: 'legendary',
    price: 115,
    immuneTo: ['lemah', 'rentan', 'racun'],
  },

  // Sepatu (kaki): Kelincahan *(awal, usulan)*.
  {
    id: 'sepatu_kulit',
    name: 'Sepatu Kulit',
    description: 'Kelincahan +1.',
    kind: 'boots',
    rarity: 'common',
    price: 10,
    bonuses: { agility: 1 },
  },
  {
    id: 'sepatu_pengembara',
    name: 'Sepatu Pengembara',
    description: 'Kelincahan +2.',
    kind: 'boots',
    rarity: 'rare',
    price: 38,
    bonuses: { agility: 2 },
  },
  {
    id: 'sepatu_angin',
    name: 'Sepatu Angin',
    description: 'Kelincahan +3.',
    kind: 'boots',
    rarity: 'legendary',
    price: 105,
    bonuses: { agility: 3 },
  },

  // Aksesori (dua slot)
  {
    id: 'cincin_tenaga',
    name: 'Cincin Tenaga',
    description: 'Kekuatan +1.',
    kind: 'accessory',
    rarity: 'common',
    price: 26,
    bonuses: { strength: 1 },
  },
  {
    id: 'kalung_cendekia',
    name: 'Kalung Cendekia',
    description: 'Akal +1.',
    kind: 'accessory',
    rarity: 'common',
    price: 26,
    bonuses: { wit: 1 },
  },
  {
    id: 'gelang_perak',
    name: 'Gelang Perak',
    description: 'Karisma +2: harga di pedagang lebih murah.',
    kind: 'accessory',
    rarity: 'rare',
    price: 38,
    bonuses: { charisma: 2 },
  },
  {
    id: 'liontin_kehidupan',
    name: 'Liontin Kehidupan',
    description: 'Di akhir giliran Anda di battle, pulihkan 1 HP.',
    kind: 'accessory',
    rarity: 'rare',
    price: 44,
    rules: [{ on: 'turnEnd', effects: [{ type: 'heal', amount: 1 }] }],
  },

  // Jimat: pasif, selalu aktif selama dibawa
  {
    id: 'dompet_bertuah',
    name: 'Dompet Bertuah',
    description: 'Pulih 1 HP tiap mengambil kartu koin.',
    kind: 'relic',
    rarity: 'common',
    price: 25,
    rules: [{ on: 'cardTaken', cardKind: 'coin', effects: [{ type: 'heal', amount: 1 }] }],
  },
  {
    id: 'taring_serigala',
    name: 'Taring Serigala',
    description:
      'Tiap menyerang, musuh yang diserang terkena 1 damage tambahan yang menembus Perisai.',
    kind: 'relic',
    rarity: 'common',
    price: 20,
    rules: [
      { on: 'attack', effects: [{ type: 'damage', target: 'foe', amount: 1, pierceShield: true }] },
    ],
  },
  {
    id: 'lentera_tua',
    name: 'Lentera Tua',
    description: 'Setelah menang battle, pulihkan 2 HP.',
    kind: 'relic',
    rarity: 'common',
    price: 18,
    rules: [{ on: 'battleEnd', effects: [{ type: 'heal', amount: 2 }] }],
  },
  {
    id: 'kantong_rejeki',
    name: 'Kantong Rejeki',
    description: 'Tiap mengambil kartu koin, dapat 2 koin tambahan.',
    kind: 'relic',
    rarity: 'rare',
    price: 36,
    rules: [{ on: 'cardTaken', cardKind: 'coin', effects: [{ type: 'gainCoins', amount: 2 }] }],
  },
  {
    id: 'gulungan_kuno',
    name: 'Gulungan Kuno',
    description: 'Mengajarkan skill Percikan Api.',
    kind: 'relic',
    rarity: 'rare',
    price: 40,
    grantsSkills: ['percikan_api'],
  },

  // Terkutuk: untung dan rugi, tidak bisa dilepas atau dibuang sampai kutukannya dihapus di pedagang
  {
    id: 'cincin_serakah',
    name: 'Cincin Serakah',
    description:
      'Terkutuk. Tiap mengambil kartu koin, dapat 3 koin tambahan; tetapi di awal battle Anda kehilangan 2 HP.',
    kind: 'accessory',
    rarity: 'rare',
    price: 15,
    cursed: true,
    rules: [
      { on: 'cardTaken', cardKind: 'coin', effects: [{ type: 'gainCoins', amount: 3 }] },
      { on: 'battleStart', effects: [{ type: 'damage', amount: 2, pierceShield: true }] },
    ],
  },
  {
    id: 'topeng_darah',
    name: 'Topeng Darah',
    description:
      'Terkutuk. Tiap menyerang, musuh terkena 2 damage tambahan yang menembus Perisai; tetapi di akhir giliran Anda kehilangan 1 HP.',
    kind: 'relic',
    rarity: 'rare',
    price: 15,
    cursed: true,
    rules: [
      { on: 'attack', effects: [{ type: 'damage', target: 'foe', amount: 2, pierceShield: true }] },
      { on: 'turnEnd', effects: [{ type: 'damage', amount: 1, pierceShield: true }] },
    ],
  },
  {
    id: 'jubah_terkutuk',
    name: 'Jubah Terkutuk',
    description:
      'Terkutuk. Kekuatan +2 dan 3 Perisai sementara di awal battle; tetapi Kelincahan -2.',
    kind: 'armor',
    rarity: 'rare',
    price: 15,
    cursed: true,
    bonuses: { strength: 2, agility: -2 },
    rules: [{ on: 'battleStart', effects: [{ type: 'gainTempShield', amount: 3 }] }],
  },

  // Benda cerita: pemberian yang tidak memakan slot jimat dan tidak bisa dibuang.
  {
    id: 'cincin_nenek',
    name: 'Cincin Nenek',
    description:
      'Pemberian Nenek. "Tidak terlalu istimewa, Nak. Tapi cukup berguna untuk membantu keseharianmu."',
    kind: 'relic',
    rarity: 'common',
    price: 0,
    keepsake: true,
    // Tertidur sampai level 5. Kemampuannya sengaja belum diputuskan (docs/cerita.md):
    // begitu diputuskan, cukup tulis `rules`, `bonuses`, atau `grantsSkills` di sini.
    activeWhen: { minLevel: 5 },
  },
];
