import { type ContentDb, indexContent, type MonsterDef, type StatusDef } from './content';
import { createGame } from './engine';
import type { BoardRow, GameState, HeroState } from './state';

/** Monster yang menyerang dengan `attack`-nya tiap giliran; bentuk paling sederhana untuk test. */
const plain = (
  monster: Omit<MonsterDef, 'patterns' | 'xp' | 'coins' | 'level'> & Partial<MonsterDef>,
) =>
  ({
    level: 1,
    xp: monster.maxHp,
    coins: 2,
    patterns: [{ sequence: [{ kind: 'attack' }] }],
    ...monster,
  }) satisfies MonsterDef;

/**
 * Lima status dasar sesuai GDD, ditulis ulang di sini karena core tidak boleh
 * mengimpor `src/data`. Test yang menguji statusnya sendiri memakai ini.
 */
export const fixtureStatuses: readonly StatusDef[] = [
  {
    id: 'racun',
    name: 'Racun',
    description: 'Kena damage tiap akhir giliran, menembus Perisai.',
    defaultDuration: 3,
    stacking: { potency: 'add', duration: 'max' },
    rules: [
      {
        on: 'turnEnd',
        effects: [{ type: 'damage', amount: { perPotency: 1 }, pierceShield: true }],
      },
    ],
  },
  {
    id: 'pingsan',
    name: 'Pingsan',
    description: 'Melewatkan giliran berikutnya.',
    defaultDuration: 1,
    stacking: { potency: 'keep', duration: 'keep' },
    skipsTurn: true,
    followedBy: { status: 'tegar', duration: 1 },
    rules: [],
  },
  {
    id: 'tegar',
    name: 'Tegar',
    description: 'Kebal Pingsan.',
    defaultDuration: 1,
    stacking: { potency: 'keep', duration: 'keep' },
    immuneTo: ['pingsan'],
    rules: [],
  },
  {
    id: 'lemah',
    name: 'Lemah',
    description: 'Damage serangan berkurang setengah.',
    defaultDuration: 2,
    stacking: { potency: 'keep', duration: 'add' },
    outgoingDamage: -0.5,
    rules: [],
  },
  {
    id: 'rentan',
    name: 'Rentan',
    description: 'Damage serangan yang diterima bertambah setengah.',
    defaultDuration: 2,
    stacking: { potency: 'keep', duration: 'add' },
    incomingDamage: 0.5,
    rules: [],
  },
];

/** Satu pilihan untuk tiap lapis portrait; cukup agar konten sah. */
export const fixturePortraitParts: ContentDb['portraitParts'] = [
  { id: 'kulit_uji', name: 'Kulit Uji', layer: 'skin' },
  { id: 'wajah_uji', name: 'Wajah Uji', layer: 'face' },
  { id: 'baju_uji', name: 'Baju Uji', layer: 'outfit' },
  { id: 'rambut_uji', name: 'Rambut Uji', layer: 'hair' },
  { id: 'hiasan_uji', name: 'Hiasan Uji', layer: 'accessory' },
];

/**
 * Kurva level yang sangat tinggi, supaya test yang tidak bicara soal level tidak
 * tanpa sengaja naik level. Test level memakai kurvanya sendiri.
 */
export const fixtureProgression: ContentDb['progression'] = {
  xpToLevel: [1000, 2000, 3000, 4000],
  hpPerLevel: 5,
  perkChoices: 3,
  quickWinLevelGap: 3,
  quickWinXpPercent: 50,
};

export const fixtureShop: ContentDb['shop'] = {
  stockSize: 3,
  healAmount: 10,
  healPrice: 10,
  uncursePrice: 20,
  charismaDiscountPercent: 10,
  maxDiscountPercent: 30,
};

/** Konten kecil untuk test core. Tidak dipakai game. */
export const fixtureDb: ContentDb = {
  monsters: [
    plain({ id: 'tikus', name: 'Tikus', tier: 'normal', maxHp: 5, attack: 2, xp: 3, coins: 2 }),
    plain({
      id: 'serigala',
      name: 'Serigala',
      tier: 'normal',
      maxHp: 9,
      attack: 4,
      xp: 5,
      coins: 3,
    }),
    plain({
      id: 'beruang',
      name: 'Beruang',
      tier: 'elite',
      maxHp: 15,
      attack: 7,
      xp: 12,
      coins: 8,
      patterns: [
        {
          sequence: [
            { kind: 'defend', shield: 3 },
            { kind: 'attack' },
            { kind: 'heavyAttack', damage: 12 },
          ],
        },
      ],
    }),
    plain({ id: 'raja', name: 'Raja', tier: 'boss', maxHp: 40, attack: 9, xp: 30, coins: 20 }),
    plain({
      id: 'boneka',
      name: 'Boneka Latihan',
      tier: 'boss',
      maxHp: 1,
      attack: 1,
      xp: 1,
      coins: 1,
    }),
  ],
  cards: [
    { id: 'm_tikus', name: 'Tikus', kind: 'monster', monsterId: 'tikus' },
    { id: 'm_serigala', name: 'Serigala', kind: 'monster', monsterId: 'serigala' },
    { id: 'm_beruang', name: 'Beruang', kind: 'monster', monsterId: 'beruang' },
    { id: 'm_raja', name: 'Raja', kind: 'monster', monsterId: 'raja' },
    { id: 'm_boneka', name: 'Boneka Latihan', kind: 'monster', monsterId: 'boneka' },
    { id: 'ramuan', name: 'Ramuan', kind: 'potion', heal: 5 },
    { id: 'perisai', name: 'Perisai', kind: 'shield', shield: 3 },
    { id: 'koin', name: 'Koin', kind: 'coin', coins: 4 },
    { id: 'kayu', name: 'Kayu', kind: 'material', materialId: 'kayu', amount: 3 },
  ],
  materials: [{ id: 'kayu', name: 'Kayu', rarity: 'common' }],
  items: [
    {
      id: 'ramuan_botol',
      name: 'Ramuan Botol',
      kind: 'consumable',
      rarity: 'common',
      price: 10,
      use: [{ type: 'heal', amount: 8 }],
    },
  ],
  skills: [],
  statuses: fixtureStatuses,
  perks: [],
  classes: [],
  backgrounds: [],
  portraitParts: fixturePortraitParts,
  progression: fixtureProgression,
  shop: fixtureShop,
  stories: [],
  endings: [],
  quests: [],
  regions: [
    {
      // Wilayah biasa: campuran semua jenis kartu.
      id: 'hutan',
      name: 'Hutan',
      length: 10,
      deck: [
        { cardId: 'm_tikus', weight: 5 },
        { cardId: 'm_serigala', weight: 4, fromRow: 2 },
        { cardId: 'm_beruang', weight: 2, fromRow: 5 },
        { cardId: 'ramuan', weight: 2 },
        { cardId: 'perisai', weight: 2 },
        { cardId: 'koin', weight: 4 },
      ],
      finalCardId: 'm_raja',
    },
    {
      // Wilayah tanpa bahaya: run selalu bisa ditamatkan.
      id: 'padang',
      name: 'Padang',
      length: 6,
      deck: [
        { cardId: 'koin', weight: 3 },
        { cardId: 'ramuan', weight: 1 },
      ],
      finalCardId: 'm_boneka',
    },
    {
      // Hampir semua elite dan potion sangat langka: menguji aturan keadilan di kondisi ekstrem.
      id: 'sarang',
      name: 'Sarang',
      length: 12,
      deck: [
        { cardId: 'm_beruang', weight: 1000 },
        { cardId: 'm_tikus', weight: 1 },
        { cardId: 'ramuan', weight: 1 },
      ],
      finalCardId: 'm_raja',
    },
  ],
};

export const fixture = indexContent(fixtureDb);

/** State run baru di wilayah `hutan`, dengan bagian tertentu diganti untuk keperluan test. */
export function stateWith(
  overrides: {
    frontRow?: BoardRow;
    rows?: readonly BoardRow[];
    deck?: readonly BoardRow[];
    hero?: Partial<HeroState>;
  } = {},
): GameState {
  const base = createGame({ seed: 'fixture', regionId: 'hutan' }, fixture);
  const rows = overrides.rows ?? [
    overrides.frontRow ?? base.board.rows[0] ?? [],
    ...base.board.rows.slice(1),
  ];
  return {
    ...base,
    hero: { ...base.hero, ...overrides.hero },
    board: { rows, deck: overrides.deck ?? base.board.deck, storyRow: null },
  };
}
