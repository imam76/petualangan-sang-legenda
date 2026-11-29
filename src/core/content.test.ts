import { describe, expect, test } from 'bun:test';
import { assertValidContent, type ContentDb, type ContentIssue, validateContent } from './content';

/** Konten kecil yang sah; tiap test merusak satu bagiannya. */
function validContent(): ContentDb {
  return {
    monsters: [
      { id: 'tikus', name: 'Tikus', tier: 'normal', maxHp: 5, attack: 2 },
      { id: 'raja', name: 'Raja', tier: 'boss', maxHp: 40, attack: 6 },
    ],
    cards: [
      { id: 'kartu_tikus', name: 'Tikus', kind: 'monster', monsterId: 'tikus' },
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
    expectIssue(issues, 'monsters[2] (id "tikus")', 'id ganda; sudah dipakai monsters[0]');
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
    expectIssue(issues, 'cards[5] (id "kartu_naga")', 'monster yang tidak ada: "naga"');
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
    expectIssue(potionBoss, 'regions[0] (id "hutan")', 'harus kartu monster');

    const weakBoss = validateContent({
      ...base,
      regions: [{ ...region, bossCardId: 'kartu_tikus' }],
    });
    expect(weakBoss).toHaveLength(1);
    expectIssue(weakBoss, 'regions[0] (id "hutan")', '"tikus" ber-tier normal');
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
        ...base.cards.filter((card) => card.kind === 'monster'),
        { id: 'ramuan', name: 'Ramuan', kind: 'potion', heal: -5 },
        { id: 'perisai', name: 'Perisai', kind: 'shield', shield: Number.NaN },
        { id: 'koin', name: 'Koin', kind: 'coin', coins: 100000 },
      ],
      items: [{ id: 'pedang', name: 'Pedang', kind: 'weapon', rarity: 'common', price: -1 }],
      skills: [{ id: 'tebas', name: 'Tebas', actionCost: 3, cooldown: -1, target: 'enemy' }],
      regions: [{ ...region, length: 2, deck: [{ cardId: 'kartu_tikus', weight: 0 }] }],
    };

    const issues = validateContent(content);
    expect(issues).toHaveLength(10);
    expectIssue(
      issues,
      'monsters[0] (id "tikus")',
      'maxHp harus bilangan bulat 1 sampai 999, tetapi nilainya 0',
    );
    expectIssue(
      issues,
      'monsters[1] (id "raja")',
      'attack harus bilangan bulat 1 sampai 99, tetapi nilainya 2.5',
    );
    expectIssue(
      issues,
      'cards[2] (id "ramuan")',
      'heal harus bilangan bulat 1 sampai 99, tetapi nilainya -5',
    );
    expectIssue(
      issues,
      'cards[3] (id "perisai")',
      'shield harus bilangan bulat 1 sampai 99, tetapi nilainya NaN',
    );
    expectIssue(
      issues,
      'cards[4] (id "koin")',
      'coins harus bilangan bulat 1 sampai 999, tetapi nilainya 100000',
    );
    expectIssue(
      issues,
      'items[0] (id "pedang")',
      'price harus bilangan bulat 0 sampai 9999, tetapi nilainya -1',
    );
    expectIssue(
      issues,
      'skills[0] (id "tebas")',
      'actionCost harus bilangan bulat 0 sampai 2, tetapi nilainya 3',
    );
    expectIssue(
      issues,
      'skills[0] (id "tebas")',
      'cooldown harus bilangan bulat 0 sampai 9, tetapi nilainya -1',
    );
    expectIssue(
      issues,
      'regions[0] (id "hutan")',
      'length harus bilangan bulat 3 sampai 99, tetapi nilainya 2',
    );
    expectIssue(
      issues,
      'regions[0] (id "hutan")',
      'deck[0].weight harus bilangan bulat 1 sampai 1000, tetapi nilainya 0',
    );
  });

  test('dek kosong dilaporkan', () => {
    const base = validContent();
    const [region] = base.regions;
    if (!region) throw new Error('fixture tanpa wilayah');
    const issues = validateContent({ ...base, regions: [{ ...region, deck: [] }] });
    expect(issues).toHaveLength(1);
    expectIssue(issues, 'regions[0] (id "hutan")', 'deck tidak boleh kosong');
  });

  test('assertValidContent melempar error yang memuat semua masalah', () => {
    const base = validContent();
    const content: ContentDb = {
      ...base,
      monsters: [
        { id: 'tikus', name: 'Tikus', tier: 'normal', maxHp: -3, attack: 2 },
        { id: 'raja', name: 'Raja', tier: 'boss', maxHp: 40, attack: 6 },
      ],
      cards: [
        ...base.cards,
        { id: 'kartu_naga', name: 'Naga', kind: 'monster', monsterId: 'naga' },
      ],
    };
    expect(() => assertValidContent(content)).toThrow(
      /2 masalah[\s\S]*monsters\[0\] \(id "tikus"\): maxHp[\s\S]*cards\[5\] \(id "kartu_naga"\): monsterId/,
    );
  });
});
