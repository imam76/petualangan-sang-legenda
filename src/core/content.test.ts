import { describe, expect, test } from 'bun:test';
import {
  assertValidContent,
  type ContentDb,
  type ContentIssue,
  type DeckEntry,
  indexContent,
  validateContent,
} from './content';

/** Konten kecil yang sah; tiap test merusak satu bagiannya. */
function validContent(): ContentDb {
  return {
    monsters: [
      { id: 'tikus', name: 'Tikus', tier: 'normal', maxHp: 5, attack: 2 },
      { id: 'beruang', name: 'Beruang', tier: 'elite', maxHp: 15, attack: 6 },
      { id: 'raja', name: 'Raja', tier: 'boss', maxHp: 40, attack: 6 },
    ],
    cards: [
      { id: 'kartu_tikus', name: 'Tikus', kind: 'monster', monsterId: 'tikus' },
      { id: 'kartu_beruang', name: 'Beruang', kind: 'monster', monsterId: 'beruang' },
      { id: 'kartu_raja', name: 'Raja', kind: 'monster', monsterId: 'raja' },
      { id: 'ramuan', name: 'Ramuan', kind: 'potion', heal: 5 },
      { id: 'perisai', name: 'Perisai', kind: 'shield', shield: 3 },
      { id: 'koin', name: 'Koin', kind: 'coin', coins: 4 },
    ],
    items: [
      { id: 'ramuan_saku', name: 'Ramuan Saku', kind: 'consumable', rarity: 'common', price: 8 },
    ],
    skills: [{ id: 'tebas', name: 'Tebas', actionCost: 1, cooldown: 2, target: 'enemy' }],
    regions: [
      {
        id: 'hutan',
        name: 'Hutan',
        length: 8,
        deck: [
          { cardId: 'kartu_tikus', weight: 4 },
          { cardId: 'ramuan', weight: 1 },
        ],
        bossCardId: 'kartu_raja',
      },
    ],
  };
}

const HUTAN = 'regions[0] (id "hutan")';

/** Konten sah dengan dek wilayah `hutan` diganti. */
function withDeck(deck: DeckEntry[]): ContentDb {
  const base = validContent();
  const [region] = base.regions;
  if (!region) throw new Error('fixture tanpa wilayah');
  return { ...base, regions: [{ ...region, deck }] };
}

function expectIssue(issues: ContentIssue[], where: string, messagePart: string) {
  const match = issues.find(
    (issue) => issue.where === where && issue.message.includes(messagePart),
  );
  if (!match) {
    throw new Error(
      `Tidak ada masalah di ${where} yang memuat "${messagePart}". Yang ada: ${JSON.stringify(issues, null, 2)}`,
    );
  }
}

describe('validateContent', () => {
  test('konten yang sah tidak menghasilkan masalah', () => {
    expect(validateContent(validContent())).toEqual([]);
    expect(() => assertValidContent(validContent())).not.toThrow();
  });

  test('id ganda menunjuk entri kedua dan menyebut entri pertama', () => {
    const base = validContent();
    const content: ContentDb = {
      ...base,
      monsters: [
        ...base.monsters,
        { id: 'tikus', name: 'Tikus Lain', tier: 'elite', maxHp: 9, attack: 3 },
      ],
    };
    const issues = validateContent(content);
    expect(issues).toHaveLength(1);
    expectIssue(issues, 'monsters[3] (id "tikus")', 'id ganda; sudah dipakai monsters[0]');
  });

  test('id yang sama di jenis berbeda diperbolehkan', () => {
    const base = validContent();
    const content: ContentDb = {
      ...base,
      items: [{ id: 'tikus', name: 'Boneka Tikus', kind: 'accessory', rarity: 'rare', price: 30 }],
    };
    expect(validateContent(content)).toEqual([]);
  });

  test('bentuk id yang salah dan nama kosong dilaporkan', () => {
    const base = validContent();
    const content: ContentDb = {
      ...base,
      skills: [
        { id: 'Tebas Kuat', name: 'Tebas Kuat', actionCost: 1, cooldown: 0, target: 'enemy' },
        { id: 'diam', name: '   ', actionCost: 0, cooldown: 0, target: 'self' },
      ],
    };
    const issues = validateContent(content);
    expect(issues).toHaveLength(2);
    expectIssue(issues, 'skills[0] (id "Tebas Kuat")', 'id harus huruf kecil');
    expectIssue(issues, 'skills[1] (id "diam")', 'name tidak boleh kosong');
  });

  test('kartu monster yang merujuk monster tak dikenal dilaporkan', () => {
    const base = validContent();
    const content: ContentDb = {
      ...base,
      cards: [
        ...base.cards,
        { id: 'kartu_naga', name: 'Naga', kind: 'monster', monsterId: 'naga' },
      ],
    };
    const issues = validateContent(content);
    expect(issues).toHaveLength(1);
    expectIssue(issues, 'cards[6] (id "kartu_naga")', 'monster yang tidak ada: "naga"');
  });

  test('dek dan boss wilayah yang merujuk kartu tak dikenal dilaporkan', () => {
    const base = validContent();
    const content: ContentDb = {
      ...base,
      regions: [
        {
          id: 'gua',
          name: 'Gua',
          length: 6,
          deck: [
            { cardId: 'kartu_tikus', weight: 1 },
            { cardId: 'kartu_hantu', weight: 1 },
            { cardId: 'ramuan', weight: 1 },
          ],
          bossCardId: 'kartu_tak_ada',
        },
      ],
    };
    const issues = validateContent(content);
    expect(issues).toHaveLength(2);
    expectIssue(
      issues,
      'regions[0] (id "gua")',
      'deck[1].cardId merujuk kartu yang tidak ada: "kartu_hantu"',
    );
    expectIssue(
      issues,
      'regions[0] (id "gua")',
      'bossCardId merujuk kartu yang tidak ada: "kartu_tak_ada"',
    );
  });

  test('boss wilayah harus kartu monster ber-tier boss', () => {
    const base = validContent();
    const [region] = base.regions;
    if (!region) throw new Error('fixture tanpa wilayah');

    const potionBoss = validateContent({ ...base, regions: [{ ...region, bossCardId: 'ramuan' }] });
    expect(potionBoss).toHaveLength(1);
    expectIssue(potionBoss, HUTAN, 'harus kartu monster');

    const weakBoss = validateContent({
      ...base,
      regions: [{ ...region, bossCardId: 'kartu_tikus' }],
    });
    expect(weakBoss).toHaveLength(1);
    expectIssue(weakBoss, HUTAN, '"tikus" ber-tier normal');
  });

  test('angka di luar batas dilaporkan beserta batas dan nilainya', () => {
    const base = validContent();
    const [region] = base.regions;
    if (!region) throw new Error('fixture tanpa wilayah');
    const content: ContentDb = {
      monsters: [
        { id: 'tikus', name: 'Tikus', tier: 'normal', maxHp: 0, attack: 2 },
        { id: 'raja', name: 'Raja', tier: 'boss', maxHp: 40, attack: 2.5 },
      ],
      cards: [
        { id: 'kartu_tikus', name: 'Tikus', kind: 'monster', monsterId: 'tikus' },
        { id: 'kartu_raja', name: 'Raja', kind: 'monster', monsterId: 'raja' },
        { id: 'ramuan', name: 'Ramuan', kind: 'potion', heal: -5 },
        { id: 'perisai', name: 'Perisai', kind: 'shield', shield: Number.NaN },
        { id: 'koin', name: 'Koin', kind: 'coin', coins: 100000 },
      ],
      items: [{ id: 'pedang', name: 'Pedang', kind: 'weapon', rarity: 'common', price: -1 }],
      skills: [{ id: 'tebas', name: 'Tebas', actionCost: 3, cooldown: -1, target: 'enemy' }],
      regions: [
        {
          ...region,
          length: 2,
          deck: [
            { cardId: 'kartu_tikus', weight: 0 },
            { cardId: 'ramuan', weight: 1 },
          ],
        },
      ],
    };

    const issues = validateContent(content);
    expect(issues).toHaveLength(10);
    const range = (field: string, min: number, max: number, value: number) =>
      `${field} harus bilangan bulat ${min} sampai ${max}, tetapi nilainya ${value}`;
    expectIssue(issues, 'monsters[0] (id "tikus")', range('maxHp', 1, 999, 0));
    expectIssue(issues, 'monsters[1] (id "raja")', range('attack', 1, 99, 2.5));
    expectIssue(issues, 'cards[2] (id "ramuan")', range('heal', 1, 99, -5));
    expectIssue(issues, 'cards[3] (id "perisai")', range('shield', 1, 99, Number.NaN));
    expectIssue(issues, 'cards[4] (id "koin")', range('coins', 1, 999, 100000));
    expectIssue(issues, 'items[0] (id "pedang")', range('price', 0, 9999, -1));
    expectIssue(issues, 'skills[0] (id "tebas")', range('actionCost', 0, 2, 3));
    expectIssue(issues, 'skills[0] (id "tebas")', range('cooldown', 0, 9, -1));
    expectIssue(issues, HUTAN, range('length', 3, 99, 2));
    expectIssue(issues, HUTAN, range('deck[0].weight', 1, 1000, 0));
  });

  test('dek kosong dilaporkan', () => {
    const issues = validateContent(withDeck([]));
    expect(issues).toHaveLength(1);
    expectIssue(issues, HUTAN, 'deck tidak boleh kosong');
  });

  test('fromRow harus berada di dalam panjang wilayah', () => {
    for (const fromRow of [-1, 8, 2.5]) {
      const issues = validateContent(
        withDeck([
          { cardId: 'kartu_tikus', weight: 4 },
          { cardId: 'ramuan', weight: 1 },
          { cardId: 'koin', weight: 1, fromRow },
        ]),
      );
      expect(issues).toHaveLength(1);
      expectIssue(
        issues,
        HUTAN,
        `deck[2].fromRow harus bilangan bulat 0 sampai 7, tetapi nilainya ${fromRow}`,
      );
    }
    expect(
      validateContent(
        withDeck([
          { cardId: 'kartu_tikus', weight: 4 },
          { cardId: 'ramuan', weight: 1 },
          { cardId: 'koin', weight: 1, fromRow: 7 },
        ]),
      ),
    ).toEqual([]);
  });

  test('kartu boss tidak boleh menjadi bagian dari dek', () => {
    const issues = validateContent(
      withDeck([
        { cardId: 'kartu_tikus', weight: 4 },
        { cardId: 'ramuan', weight: 1 },
        { cardId: 'kartu_raja', weight: 1 },
      ]),
    );
    expect(issues).toHaveLength(1);
    expectIssue(issues, HUTAN, 'deck[2].cardId tidak boleh kartu boss ("kartu_raja")');
  });

  test('dek harus punya kartu selain elite yang boleh muncul sejak baris 0', () => {
    const message = 'minimal satu kartu selain elite dan boss yang boleh muncul sejak baris 0';

    const onlyEliteAtStart = validateContent(
      withDeck([
        { cardId: 'kartu_beruang', weight: 4 },
        { cardId: 'ramuan', weight: 1, fromRow: 1 },
      ]),
    );
    expect(onlyEliteAtStart).toHaveLength(1);
    expectIssue(onlyEliteAtStart, HUTAN, message);

    const nothingAtStart = validateContent(
      withDeck([
        { cardId: 'kartu_tikus', weight: 4, fromRow: 1 },
        { cardId: 'ramuan', weight: 1, fromRow: 1 },
      ]),
    );
    expect(nothingAtStart).toHaveLength(1);
    expectIssue(nothingAtStart, HUTAN, message);
  });

  test('dek harus punya potion yang boleh muncul sebelum baris 4', () => {
    const message = 'kartu potion yang boleh muncul sebelum baris 4';

    const noPotion = validateContent(withDeck([{ cardId: 'kartu_tikus', weight: 4 }]));
    expect(noPotion).toHaveLength(1);
    expectIssue(noPotion, HUTAN, message);

    const latePotion = validateContent(
      withDeck([
        { cardId: 'kartu_tikus', weight: 4 },
        { cardId: 'ramuan', weight: 1, fromRow: 4 },
      ]),
    );
    expect(latePotion).toHaveLength(1);
    expectIssue(latePotion, HUTAN, message);

    expect(
      validateContent(
        withDeck([
          { cardId: 'kartu_tikus', weight: 4 },
          { cardId: 'ramuan', weight: 1, fromRow: 3 },
        ]),
      ),
    ).toEqual([]);
  });

  test('assertValidContent melempar error yang memuat semua masalah', () => {
    const base = validContent();
    const content: ContentDb = {
      ...base,
      monsters: [
        { id: 'tikus', name: 'Tikus', tier: 'normal', maxHp: -3, attack: 2 },
        ...base.monsters.slice(1),
      ],
      cards: [
        ...base.cards,
        { id: 'kartu_naga', name: 'Naga', kind: 'monster', monsterId: 'naga' },
      ],
    };
    expect(() => assertValidContent(content)).toThrow(
      /2 masalah[\s\S]*monsters\[0\] \(id "tikus"\): maxHp[\s\S]*cards\[6\] \(id "kartu_naga"\): monsterId/,
    );
  });
});

describe('indexContent', () => {
  test('mencari konten berdasarkan id', () => {
    const content = indexContent(validContent());
    expect(content.card('ramuan')).toEqual({
      id: 'ramuan',
      name: 'Ramuan',
      kind: 'potion',
      heal: 5,
    });
    expect(content.monster('raja').tier).toBe('boss');
    expect(content.region('hutan').length).toBe(8);
    expect(content.item('ramuan_saku').price).toBe(8);
    expect(content.skill('tebas').cooldown).toBe(2);
  });

  test('id yang tidak ada melempar error yang menyebut jenis dan id-nya', () => {
    const content = indexContent(validContent());
    expect(() => content.card('hantu')).toThrow('Konten tidak ditemukan: kartu "hantu"');
    expect(() => content.monster('ramuan')).toThrow('Konten tidak ditemukan: monster "ramuan"');
  });

  test('konten yang tidak sah ditolak sejak awal', () => {
    expect(() => indexContent(withDeck([]))).toThrow('deck tidak boleh kosong');
  });
});
