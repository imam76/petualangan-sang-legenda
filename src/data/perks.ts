import type { PerkDef } from '../core/content';

/**
 * Perk yang ditawarkan saat naik level. Sebagian besar mengubah cara bermain
 * (aturan "saat X terjadi, lakukan Y"), hanya sedikit yang sekadar menambah
 * angka. Perk dengan `classId` hanya muncul untuk kelas itu.
 */
export const perks: readonly PerkDef[] = [
  // Umum
  {
    id: 'semangat_awal',
    name: 'Semangat Awal',
    description: 'Di awal battle, dapat 3 Perisai sementara.',
    rarity: 'common',
    rules: [{ on: 'battleStart', effects: [{ type: 'gainTempShield', amount: 3 }] }],
  },
  {
    id: 'rezeki_nomplok',
    name: 'Rezeki Nomplok',
    description: 'Tiap mengambil kartu koin, dapat 2 koin tambahan.',
    rarity: 'common',
    rules: [{ on: 'cardTaken', cardKind: 'coin', effects: [{ type: 'gainCoins', amount: 2 }] }],
  },
  {
    id: 'tabib_pengembara',
    name: 'Tabib Pengembara',
    description: 'Tiap mengambil kartu ramuan, pulihkan 3 HP tambahan.',
    rarity: 'common',
    rules: [{ on: 'cardTaken', cardKind: 'potion', effects: [{ type: 'heal', amount: 3 }] }],
  },
  {
    id: 'pelindung_setia',
    name: 'Pelindung Setia',
    description: 'Tiap mengambil kartu perisai, dapat 2 Perisai tambahan.',
    rarity: 'common',
    rules: [{ on: 'cardTaken', cardKind: 'shield', effects: [{ type: 'gainShield', amount: 2 }] }],
  },
  {
    id: 'napas_panjang',
    name: 'Napas Panjang',
    description: 'Setelah menang battle, pulihkan 3 HP.',
    rarity: 'common',
    rules: [{ on: 'battleEnd', effects: [{ type: 'heal', amount: 3 }] }],
  },
  {
    id: 'pemburu_hadiah',
    name: 'Pemburu Hadiah',
    description: 'Tiap memilih kartu monster, dapat 2 koin sebelum battle dimulai.',
    rarity: 'common',
    rules: [{ on: 'cardTaken', cardKind: 'monster', effects: [{ type: 'gainCoins', amount: 2 }] }],
  },
  {
    id: 'pelajar_cepat',
    name: 'Pelajar Cepat',
    description: 'Langsung dapat 8 XP.',
    rarity: 'common',
    gain: [{ type: 'gainXp', amount: 8 }],
  },
  {
    id: 'pedagang_ulung',
    name: 'Pedagang Ulung',
    description: 'Karisma +1: harga di pedagang lebih murah.',
    rarity: 'common',
    bonuses: { charisma: 1 },
  },
  {
    id: 'pembuka_celah',
    name: 'Pembuka Celah',
    description: 'Di awal battle, musuh yang ada menjadi Rentan.',
    rarity: 'rare',
    rules: [
      {
        on: 'battleStart',
        effects: [{ type: 'applyStatus', target: 'allFoes', status: 'rentan', duration: 2 }],
      },
    ],
  },
  {
    id: 'bilah_beracun',
    name: 'Bilah Beracun',
    description: 'Tiap menyerang, musuh yang diserang terkena Racun.',
    rarity: 'rare',
    rules: [
      {
        on: 'attack',
        effects: [{ type: 'applyStatus', target: 'foe', status: 'racun', potency: 1, duration: 2 }],
      },
    ],
  },
  {
    id: 'tameng_hidup',
    name: 'Tameng Hidup',
    description: 'Di akhir giliran Anda, dapat 1 Perisai.',
    rarity: 'rare',
    rules: [{ on: 'turnEnd', effects: [{ type: 'gainShield', amount: 1 }] }],
  },
  {
    id: 'duri_baja',
    name: 'Duri Baja',
    description: 'Tiap terkena damage, semua musuh terkena 1 damage yang menembus Perisai.',
    rarity: 'rare',
    rules: [
      {
        on: 'damageTaken',
        effects: [{ type: 'damage', target: 'allFoes', amount: 1, pierceShield: true }],
      },
    ],
  },
  {
    id: 'hati_singa',
    name: 'Hati Singa',
    description: 'HP maksimum +8.',
    rarity: 'rare',
    gain: [{ type: 'modifyStat', stat: 'maxHp', delta: 8 }],
  },
  {
    id: 'hujan_pisau',
    name: 'Hujan Pisau',
    description: 'Tiap menyerang, semua musuh terkena 2 damage tambahan yang menembus Perisai.',
    rarity: 'legendary',
    rules: [
      {
        on: 'attack',
        effects: [{ type: 'damage', target: 'allFoes', amount: 2, pierceShield: true }],
      },
    ],
  },
  {
    id: 'darah_naga',
    name: 'Darah Naga',
    description: 'HP maksimum +15 dan Kekuatan +1.',
    rarity: 'legendary',
    bonuses: { strength: 1 },
    gain: [{ type: 'modifyStat', stat: 'maxHp', delta: 15 }],
  },

  // Khusus Petarung
  {
    id: 'semangat_juang',
    name: 'Semangat Juang',
    description: 'Kekuatan +1.',
    rarity: 'common',
    classId: 'petarung',
    bonuses: { strength: 1 },
  },
  {
    id: 'pukulan_menggetarkan',
    name: 'Pukulan Menggetarkan',
    description: 'Tiap menyerang, musuh yang diserang menjadi Lemah.',
    rarity: 'rare',
    classId: 'petarung',
    rules: [
      {
        on: 'attack',
        effects: [{ type: 'applyStatus', target: 'foe', status: 'lemah', duration: 2 }],
      },
    ],
  },
  {
    id: 'kulit_badak',
    name: 'Kulit Badak',
    description: 'Di awal battle, dapat 5 Perisai yang bertahan sampai terserap.',
    rarity: 'rare',
    classId: 'petarung',
    rules: [{ on: 'battleStart', effects: [{ type: 'gainShield', amount: 5 }] }],
  },
];
