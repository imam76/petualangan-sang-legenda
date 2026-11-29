import { type ContentDb, indexContent } from './content';
import { createGame } from './engine';
import type { BoardRow, GameState, HeroState } from './state';

/** Konten kecil untuk test core. Tidak dipakai game. */
export const fixtureDb: ContentDb = {
  monsters: [
    { id: 'tikus', name: 'Tikus', tier: 'normal', maxHp: 5, attack: 2 },
    { id: 'serigala', name: 'Serigala', tier: 'normal', maxHp: 9, attack: 4 },
    { id: 'beruang', name: 'Beruang', tier: 'elite', maxHp: 15, attack: 7 },
    { id: 'raja', name: 'Raja', tier: 'boss', maxHp: 40, attack: 9 },
    { id: 'boneka', name: 'Boneka Latihan', tier: 'boss', maxHp: 1, attack: 1 },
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
  ],
  items: [],
  skills: [],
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
      bossCardId: 'm_raja',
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
      bossCardId: 'm_boneka',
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
      bossCardId: 'm_raja',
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
    board: { rows, deck: overrides.deck ?? base.board.deck },
  };
}
