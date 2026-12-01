import { describe, expect, test } from 'bun:test';
import {
  assertValidContent,
  type ContentDb,
  type ContentIssue,
  type DeckEntry,
  type IntentDef,
  type ItemDef,
  indexContent,
  type MonsterDef,
  type SkillDef,
  type StatusDef,
  validateContent,
} from './content';
import { fixturePortraitParts, fixtureProgression, fixtureShop } from './test-fixtures';

/** Monster paling sederhana yang sah; test menimpa bagian yang diuji. */
const monster = (
  def: Pick<MonsterDef, 'id' | 'name' | 'tier' | 'maxHp' | 'attack'> & Partial<MonsterDef>,
): MonsterDef => ({
  level: 1,
  xp: 1,
  coins: 1,
  patterns: [{ sequence: [{ kind: 'attack' }] }],
  ...def,
});

/** Bagian konten yang tidak dibahas test ini; cukup agar konten sah. */
const baseline = {
  perks: [],
  classes: [],
  backgrounds: [],
  portraitParts: fixturePortraitParts,
  progression: fixtureProgression,
  shop: fixtureShop,
  stories: [],
  endings: [],
  quests: [],
} satisfies Partial<ContentDb>;

/** Skill yang sah untuk `target`-nya: efeknya menyasar yang cocok. */
const skill = (
  def: Pick<SkillDef, 'id' | 'name' | 'actionCost' | 'cooldown' | 'target'> & Partial<SkillDef>,
): SkillDef => ({
  description: 'Skill uji.',
  effects: [
    def.target === 'enemy'
      ? { type: 'damage', target: 'foe', amount: 3, attack: true }
      : def.target === 'all_enemies'
        ? { type: 'damage', target: 'allFoes', amount: 3, attack: true }
        : { type: 'gainTempShield', amount: 3 },
  ],
  ...def,
});

/** Status yang sah dengan aturan `rules`. */
const status = (id: string, name: string, rules: StatusDef['rules'] = []): StatusDef => ({
  id,
  name,
  description: 'Status uji.',
  defaultDuration: 2,
  stacking: { potency: 'add', duration: 'max' },
  rules,
});

/** Konten kecil yang sah; tiap test merusak satu bagiannya. */
function validContent(): ContentDb {
  return {
    monsters: [
      monster({ id: 'tikus', name: 'Tikus', tier: 'normal', maxHp: 5, attack: 2 }),
      monster({ id: 'beruang', name: 'Beruang', tier: 'elite', maxHp: 15, attack: 6 }),
      monster({ id: 'raja', name: 'Raja', tier: 'boss', maxHp: 40, attack: 6 }),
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
      {
        id: 'ramuan_saku',
        name: 'Ramuan Saku',
        kind: 'consumable',
        rarity: 'common',
        price: 8,
        use: [{ type: 'heal', amount: 5 }],
      },
    ],
    skills: [skill({ id: 'tebas', name: 'Tebas', actionCost: 1, cooldown: 2, target: 'enemy' })],
    statuses: [],
    ...baseline,
    materials: [],
    regions: [
      {
        id: 'hutan',
        name: 'Hutan',
        length: 8,
        deck: [
          { cardId: 'kartu_tikus', weight: 4 },
          { cardId: 'ramuan', weight: 1 },
        ],
        finalCardId: 'kartu_raja',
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
        monster({ id: 'tikus', name: 'Tikus Lain', tier: 'elite', maxHp: 9, attack: 3 }),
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
        skill({
          id: 'Tebas Kuat',
          name: 'Tebas Kuat',
          actionCost: 1,
          cooldown: 0,
          target: 'enemy',
        }),
        skill({ id: 'diam', name: '   ', actionCost: 0, cooldown: 0, target: 'self' }),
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
          finalCardId: 'kartu_tak_ada',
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
      'finalCardId merujuk kartu yang tidak ada: "kartu_tak_ada"',
    );
  });

  test('boss wilayah harus kartu monster ber-tier boss', () => {
    const base = validContent();
    const [region] = base.regions;
    if (!region) throw new Error('fixture tanpa wilayah');

    const potionBoss = validateContent({
      ...base,
      regions: [{ ...region, finalCardId: 'ramuan' }],
    });
    expect(potionBoss).toHaveLength(1);
    expectIssue(potionBoss, HUTAN, 'harus kartu monster');

    const weakBoss = validateContent({
      ...base,
      regions: [{ ...region, finalCardId: 'kartu_tikus' }],
    });
    expect(weakBoss).toHaveLength(1);
    expectIssue(weakBoss, HUTAN, '"tikus" ber-tier normal');
  });

  test('quest: rujukannya diperiksa, dan kartunya hanya boleh muncul lewat quest itu', () => {
    const base = validContent();
    const [hutan] = base.regions;
    if (!hutan) throw new Error('fixture tanpa wilayah');
    const cards: ContentDb['cards'] = [
      ...base.cards,
      { id: 'q_mulai', name: 'Mulai', kind: 'coin', coins: 1 },
      { id: 'q_tutup', name: 'Tutup', kind: 'coin', coins: 1 },
    ];
    const quest = {
      id: 'misi',
      name: 'Misi',
      regionId: 'hutan',
      startCardId: 'q_mulai',
      closingCardId: 'q_tutup',
      chance: 50,
    };
    expect(validateContent({ ...base, cards, quests: [quest] })).toEqual([]);

    const issues = validateContent({
      ...base,
      cards,
      // Kartu penutup yang juga ada di dek bisa didapat tanpa menjalankan quest-nya.
      regions: [{ ...hutan, deck: [...hutan.deck, { cardId: 'q_tutup', weight: 1 }] }],
      quests: [{ ...quest, regionId: 'tak_ada', chance: 0, after: 'hantu' }],
    });
    const where = 'quests[0] (id "misi")';
    expectIssue(issues, where, 'wilayah yang tidak ada: "tak_ada"');
    expectIssue(issues, where, 'chance harus bilangan bulat 1 sampai 100');
    expectIssue(issues, where, 'after merujuk quest yang tidak ada: "hantu"');
    expectIssue(issues, where, '"q_tutup" juga muncul lewat wilayah');
  });

  test('angka di luar batas dilaporkan beserta batas dan nilainya', () => {
    const base = validContent();
    const [region] = base.regions;
    if (!region) throw new Error('fixture tanpa wilayah');
    const content: ContentDb = {
      monsters: [
        monster({ id: 'tikus', name: 'Tikus', tier: 'normal', maxHp: 0, attack: 2 }),
        monster({ id: 'raja', name: 'Raja', tier: 'boss', maxHp: 40, attack: 2.5 }),
      ],
      cards: [
        { id: 'kartu_tikus', name: 'Tikus', kind: 'monster', monsterId: 'tikus' },
        { id: 'kartu_raja', name: 'Raja', kind: 'monster', monsterId: 'raja' },
        { id: 'ramuan', name: 'Ramuan', kind: 'potion', heal: -5 },
        { id: 'perisai', name: 'Perisai', kind: 'shield', shield: Number.NaN },
        { id: 'koin', name: 'Koin', kind: 'coin', coins: 100000 },
      ],
      items: [
        {
          id: 'pedang',
          name: 'Pedang',
          kind: 'weapon',
          weaponDice: '1d6',
          rarity: 'common',
          price: -1,
        },
      ],
      skills: [skill({ id: 'tebas', name: 'Tebas', actionCost: 3, cooldown: -1, target: 'enemy' })],
      statuses: [],
      ...baseline,
      materials: [],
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

  test('dek harus punya kartu selain elite di tiap baris, mulai baris 0', () => {
    const message =
      'minimal satu kartu selain elite, boss, dan pedagang di tiap baris; tidak ada di baris 0';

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

  test('dek yang memuat potion harus bisa memunculkannya di tiap baris mulai baris 3; dek tanpa potion bebas dari aturan itu', () => {
    const message = 'kartu potion yang boleh muncul di tiap baris mulai baris 3';

    expect(validateContent(withDeck([{ cardId: 'kartu_tikus', weight: 4 }]))).toEqual([]);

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
        monster({ id: 'tikus', name: 'Tikus', tier: 'normal', maxHp: -3, attack: 2 }),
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

describe('validateContent: aturan efek', () => {
  /** Konten sah ditambah satu status `racun` dan satu item `jimat` berisi `rules` yang diuji. */
  function withRules(rules: unknown, owner: 'item' | 'status' = 'item'): ContentDb {
    const base = validContent();
    const racun = status('racun', 'Racun');
    if (owner === 'status') {
      return { ...base, statuses: [{ ...racun, rules: rules as StatusDef['rules'] }] };
    }
    return {
      ...base,
      statuses: [racun],
      items: [
        ...base.items,
        {
          id: 'jimat',
          name: 'Jimat',
          kind: 'accessory',
          rarity: 'common',
          price: 1,
          rules,
        } as ItemDef,
      ],
    };
  }
  const JIMAT = 'items[1] (id "jimat")';
  const RACUN = 'statuses[0] (id "racun")';

  test('aturan yang sah (semua jenis trigger dan efek) tidak menghasilkan masalah', () => {
    const content = withRules([
      { on: 'turnStart', effects: [{ type: 'gainShield', amount: 2 }] },
      { on: 'turnEnd', effects: [{ type: 'damage', amount: 3, pierceShield: true }] },
      { on: 'attack', effects: [{ type: 'gainCoins', amount: 500 }] },
      { on: 'damageTaken', effects: [{ type: 'heal', amount: 1 }] },
      {
        on: 'cardTaken',
        cardKind: 'coin',
        effects: [{ type: 'modifyStat', stat: 'maxHp', delta: -2 }],
      },
      { on: 'regionEntered', effects: [{ type: 'applyStatus', status: 'racun', potency: 2 }] },
      { on: 'battleStart', effects: [{ type: 'removeStatus', status: 'racun' }] },
      { on: 'battleEnd', effects: [{ type: 'giveItem', itemId: 'ramuan_saku' }] },
    ]);
    expect(validateContent(content)).toEqual([]);
  });

  test('perPotency sah di status dan ditolak di item', () => {
    const rule = [{ on: 'turnEnd', effects: [{ type: 'damage', amount: { perPotency: 1 } }] }];
    expect(validateContent(withRules(rule, 'status'))).toEqual([]);
    const issues = validateContent(withRules(rule, 'item'));
    expect(issues).toHaveLength(1);
    expectIssue(
      issues,
      JIMAT,
      'rules[0].effects[0].amount memakai perPotency, yang hanya berlaku untuk status',
    );
  });

  test('trigger yang tidak dikenal dan cardKind yang salah tempat atau tak dikenal dilaporkan', () => {
    const issues = validateContent(
      withRules([
        { on: 'saatBulanPurnama', effects: [{ type: 'heal', amount: 1 }] },
        { on: 'turnEnd', cardKind: 'coin', effects: [{ type: 'heal', amount: 1 }] },
        { on: 'cardTaken', cardKind: 'harta', effects: [{ type: 'heal', amount: 1 }] },
      ]),
    );
    expect(issues).toHaveLength(3);
    expectIssue(issues, JIMAT, 'rules[0].on tidak dikenal: "saatBulanPurnama"');
    expectIssue(issues, JIMAT, 'rules[1].cardKind hanya berlaku untuk on "cardTaken"');
    expectIssue(issues, JIMAT, 'rules[2].cardKind tidak dikenal: "harta"');
  });

  test('aturan tanpa efek dan jenis efek yang tidak dikenal dilaporkan', () => {
    const issues = validateContent(
      withRules([
        { on: 'turnEnd', effects: [] },
        { on: 'turnEnd', effects: [{ type: 'teleport' }] },
      ]),
    );
    expect(issues).toHaveLength(2);
    expectIssue(issues, JIMAT, 'rules[0].effects harus berisi minimal satu efek');
    expectIssue(issues, JIMAT, 'rules[1].effects[0].type tidak dikenal: "teleport"');
  });

  test('angka di luar batas dilaporkan di letak yang tepat', () => {
    const issues = validateContent(
      withRules(
        [
          {
            on: 'turnEnd',
            effects: [
              { type: 'damage', amount: 0 },
              { type: 'heal', amount: 2.5 },
              { type: 'gainCoins', amount: 1000 },
              { type: 'damage', amount: { perPotency: 10 } },
              { type: 'modifyStat', stat: 'maxHp', delta: 0 },
              { type: 'modifyStat', stat: 'maxHp', delta: 100 },
              { type: 'modifyStat', stat: 'kekuatan', delta: 1 },
              { type: 'applyStatus', status: 'racun', potency: 100 },
            ],
          },
        ],
        'status',
      ),
    );
    expectIssue(
      issues,
      RACUN,
      'rules[0].effects[0].amount harus bilangan bulat 1 sampai 99, tetapi nilainya 0',
    );
    expectIssue(issues, RACUN, 'rules[0].effects[1].amount harus bilangan bulat 1 sampai 99');
    expectIssue(issues, RACUN, 'rules[0].effects[2].amount harus bilangan bulat 1 sampai 999');
    expectIssue(
      issues,
      RACUN,
      'rules[0].effects[3].amount.perPotency harus bilangan bulat 1 sampai 9',
    );
    expectIssue(issues, RACUN, 'rules[0].effects[4].delta tidak boleh 0');
    expectIssue(issues, RACUN, 'rules[0].effects[5].delta harus bilangan bulat -99 sampai 99');
    expectIssue(issues, RACUN, 'rules[0].effects[6].stat tidak dikenal: "kekuatan"');
    expectIssue(issues, RACUN, 'rules[0].effects[7].potency harus bilangan bulat 1 sampai 99');
  });

  test('rujukan ke status dan item yang tidak ada dilaporkan', () => {
    const issues = validateContent(
      withRules([
        {
          on: 'turnEnd',
          effects: [
            { type: 'applyStatus', status: 'beku' },
            { type: 'removeStatus', status: 'bakar' },
            { type: 'giveItem', itemId: 'pedang_naga' },
          ],
        },
      ]),
    );
    expect(issues).toHaveLength(3);
    expectIssue(issues, JIMAT, 'rules[0].effects[0].status merujuk status yang tidak ada: "beku"');
    expectIssue(issues, JIMAT, 'rules[0].effects[1].status merujuk status yang tidak ada: "bakar"');
    expectIssue(
      issues,
      JIMAT,
      'rules[0].effects[2].itemId merujuk item yang tidak ada: "pedang_naga"',
    );
  });

  test('id status ganda dan rules yang bukan daftar dilaporkan', () => {
    const base = validContent();
    const issues = validateContent({
      ...base,
      statuses: [
        status('racun', 'Racun'),
        {
          ...status('racun', 'Racun Lain'),
          rules: 'bukan daftar' as unknown as StatusDef['rules'],
        },
      ],
    });
    expect(issues).toHaveLength(2);
    expectIssue(issues, 'statuses[1] (id "racun")', 'id ganda; sudah dipakai statuses[0]');
    expectIssue(issues, 'statuses[1] (id "racun")', 'rules harus berupa daftar');
  });

  test('status dicari lewat indexContent, dan id yang tak ada melempar error', () => {
    const content = indexContent(withRules([], 'status'));
    expect(content.status('racun').name).toBe('Racun');
    expect(() => content.status('beku')).toThrow('Konten tidak ditemukan: status "beku"');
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

describe('validateContent: pola monster dan hadiah (#15)', () => {
  const where = 'monsters[0] (id "tikus")';
  /** Konten sah dengan monster `tikus` diganti. */
  function withMonster(over: Partial<MonsterDef>): ContentDb {
    const base = validContent();
    return {
      ...base,
      statuses: [status('racun', 'Racun')],
      monsters: [
        monster({ id: 'tikus', name: 'Tikus', tier: 'normal', maxHp: 5, attack: 2, ...over }),
        ...base.monsters.slice(1),
      ],
    };
  }

  test('pola urutan dan berbobot yang sah, dengan syarat HP dan ronde, tidak menghasilkan masalah', () => {
    const issues = validateContent(
      withMonster({
        drops: [{ itemId: 'ramuan_saku', chance: 100 }],
        patterns: [
          {
            when: { hpBelowPercent: 50, fromRound: 2 },
            sequence: [{ kind: 'heavyAttack', damage: 9 }],
          },
          {
            weighted: [
              { intent: { kind: 'attack' }, weight: 3 },
              { intent: { kind: 'defend', shield: 2 }, weight: 1 },
              {
                intent: { kind: 'applyStatus', status: 'racun', potency: 2, duration: 3 },
                weight: 1,
              },
              { intent: { kind: 'summon', monsterId: 'tikus' }, weight: 1 },
            ],
          },
        ],
      }),
    );
    expect(issues).toEqual([]);
  });

  test('monster tanpa pola ditolak', () => {
    expectIssue(
      validateContent(withMonster({ patterns: [] })),
      where,
      'patterns harus berisi minimal satu pola',
    );
  });

  test('pola terakhir harus tanpa syarat, dan pola tanpa syarat tidak boleh di depan pola lain', () => {
    const conditional = validateContent(
      withMonster({ patterns: [{ when: { hpBelowPercent: 50 }, sequence: [{ kind: 'attack' }] }] }),
    );
    expectIssue(conditional, where, 'patterns[0] adalah pola terakhir dan harus tanpa syarat');

    const shadowed = validateContent(
      withMonster({
        patterns: [{ sequence: [{ kind: 'attack' }] }, { sequence: [{ kind: 'attack' }] }],
      }),
    );
    expectIssue(
      shadowed,
      where,
      'patterns[0] tanpa syarat membuat pola sesudahnya tidak pernah dipakai',
    );
  });

  test('syarat pola harus berisi sesuatu dan angkanya dalam batas', () => {
    const empty = validateContent(
      withMonster({
        patterns: [
          { when: {}, sequence: [{ kind: 'attack' }] },
          { sequence: [{ kind: 'attack' }] },
        ],
      }),
    );
    expectIssue(empty, where, 'patterns[0].when harus memuat minimal satu syarat');

    const range = validateContent(
      withMonster({
        patterns: [
          { when: { hpBelowPercent: 100, fromRound: 1 }, sequence: [{ kind: 'attack' }] },
          { sequence: [{ kind: 'attack' }] },
        ],
      }),
    );
    expectIssue(range, where, 'patterns[0].when.hpBelowPercent harus bilangan bulat 1 sampai 99');
    expectIssue(range, where, 'patterns[0].when.fromRound harus bilangan bulat 2 sampai 99');
  });

  test('pola kosong atau tanpa jenis ditolak', () => {
    const issues = validateContent(
      withMonster({
        patterns: [
          { sequence: [] },
          { weighted: [] },
          {} as unknown as MonsterDef['patterns'][number],
        ],
      }),
    );
    expectIssue(issues, where, 'patterns[0].sequence harus berisi minimal satu aksi');
    expectIssue(issues, where, 'patterns[1].weighted harus berisi minimal satu pilihan');
    expectIssue(issues, where, 'patterns[2] harus punya "sequence" atau "weighted"');
  });

  test('aksi musuh yang salah: angka di luar batas, rujukan tak dikenal, jenis tak dikenal, bobot 0', () => {
    const issues = validateContent(
      withMonster({
        patterns: [
          {
            sequence: [
              { kind: 'attack', damage: 0 },
              { kind: 'heavyAttack', damage: 100 },
              { kind: 'defend', shield: -1 },
              { kind: 'applyStatus', status: 'beku', potency: 0, duration: 100 },
              { kind: 'summon', monsterId: 'naga' },
              { kind: 'meledak' } as unknown as IntentDef,
            ],
          },
          { weighted: [{ intent: { kind: 'attack' }, weight: 0 }] },
        ],
      }),
    );
    expectIssue(issues, where, 'patterns[0].sequence[0].damage harus bilangan bulat 1 sampai 99');
    expectIssue(issues, where, 'patterns[0].sequence[1].damage');
    expectIssue(issues, where, 'patterns[0].sequence[2].shield');
    expectIssue(
      issues,
      where,
      'patterns[0].sequence[3].status merujuk status yang tidak ada: "beku"',
    );
    expectIssue(issues, where, 'patterns[0].sequence[3].potency');
    expectIssue(issues, where, 'patterns[0].sequence[3].duration');
    expectIssue(
      issues,
      where,
      'patterns[0].sequence[4].monsterId merujuk monster yang tidak ada: "naga"',
    );
    expectIssue(issues, where, 'patterns[0].sequence[5].kind tidak dikenal: "meledak"');
    expectIssue(issues, where, 'patterns[1].weighted[0].weight harus bilangan bulat 1 sampai 1000');
  });

  test('hadiah monster: XP, koin, dan drop dalam batas dan merujuk item yang ada', () => {
    const issues = validateContent(
      withMonster({
        xp: -1,
        coins: 1000,
        drops: [
          { itemId: 'tak_ada', chance: 50 },
          { itemId: 'ramuan_saku', chance: 0 },
          { itemId: 'ramuan_saku', chance: 101 },
        ],
      }),
    );
    expectIssue(issues, where, 'xp harus bilangan bulat 0 sampai 999');
    expectIssue(issues, where, 'coins harus bilangan bulat 0 sampai 999');
    expectIssue(issues, where, 'drops[0].itemId merujuk item yang tidak ada: "tak_ada"');
    expectIssue(issues, where, 'drops[1].chance harus bilangan bulat 1 sampai 100');
    expectIssue(issues, where, 'drops[2].chance harus bilangan bulat 1 sampai 100');
  });
});

describe('validateContent: status berdurasi (#16)', () => {
  const where = 'statuses[0] (id "beku")';
  function withStatus(over: Partial<StatusDef>, extra: StatusDef[] = []): ContentDb {
    return { ...validContent(), statuses: [{ ...status('beku', 'Beku'), ...over }, ...extra] };
  }

  test('status dengan semua sifat yang sah tidak menghasilkan masalah', () => {
    const issues = validateContent(
      withStatus(
        {
          stacking: { potency: 'keep', duration: 'add' },
          skipsTurn: true,
          outgoingDamage: -0.5,
          incomingDamage: 0.25,
          immuneTo: ['kebal'],
          followedBy: { status: 'kebal', duration: 2 },
        },
        [status('kebal', 'Kebal')],
      ),
    );
    expect(issues).toEqual([]);
  });

  test('deskripsi, durasi bawaan, dan cara menumpuk wajib sah', () => {
    const issues = validateContent(
      withStatus({
        description: '  ',
        defaultDuration: 0,
        stacking: { potency: 'kali', duration: 'rata' } as unknown as StatusDef['stacking'],
      }),
    );
    expectIssue(issues, where, 'description tidak boleh kosong');
    expectIssue(issues, where, 'defaultDuration harus bilangan bulat 1 sampai 99');
    expectIssue(issues, where, 'stacking.potency harus "add" atau "keep"');
    expectIssue(issues, where, 'stacking.duration harus "add", "max", atau "keep"');
  });

  test('pengubah damage harus pecahan bukan nol dalam -1 sampai 1', () => {
    const issues = validateContent(withStatus({ outgoingDamage: 0, incomingDamage: 2 }));
    expectIssue(issues, where, 'outgoingDamage harus pecahan -1 sampai 1 selain 0');
    expectIssue(issues, where, 'incomingDamage harus pecahan -1 sampai 1 selain 0');
  });

  test('rujukan kebal dan status penerus harus ada, dan penerus bukan dirinya sendiri', () => {
    const missing = validateContent(
      withStatus({ immuneTo: ['hantu'], followedBy: { status: 'hantu', duration: 0 } }),
    );
    expectIssue(missing, where, 'immuneTo merujuk status yang tidak ada: "hantu"');
    expectIssue(missing, where, 'followedBy.status merujuk status yang tidak ada: "hantu"');
    expectIssue(missing, where, 'followedBy.duration harus bilangan bulat 1 sampai 99');

    const self = validateContent(withStatus({ followedBy: { status: 'beku' } }));
    expectIssue(self, where, 'followedBy tidak boleh status itu sendiri');
  });

  test('rantai status penerus yang melingkar ditolak, yang berujung diterima', () => {
    const circular = validateContent(
      withStatus({ followedBy: { status: 'api' } }, [
        { ...status('api', 'Api'), followedBy: { status: 'es' } },
        { ...status('es', 'Es'), followedBy: { status: 'beku' } },
      ]),
    );
    expectIssue(circular, where, 'followedBy membentuk lingkaran');

    const chain = validateContent(
      withStatus({ followedBy: { status: 'api' } }, [
        { ...status('api', 'Api'), followedBy: { status: 'es' } },
        status('es', 'Es'),
      ]),
    );
    expect(chain).toEqual([]);
  });
});

describe('validateContent: skill, item pakai, dan dadu (#13, #16)', () => {
  const skillWhere = 'skills[0] (id "tebas")';
  function withSkill(over: Partial<SkillDef>): ContentDb {
    return {
      ...validContent(),
      skills: [
        skill({ id: 'tebas', name: 'Tebas', actionCost: 1, cooldown: 1, target: 'enemy', ...over }),
      ],
    };
  }

  test('efek skill boleh memakai dadu, stat, dan "weapon"', () => {
    const issues = validateContent(
      withSkill({
        effects: [
          {
            type: 'damage',
            target: 'foe',
            amount: { dice: 'weapon', stat: 'strength' },
            attack: true,
          },
          { type: 'damage', target: 'foe', amount: { dice: '2d6+1' }, attack: true },
          { type: 'gainTempShield', amount: { flat: 2, stat: 'agility' } },
        ],
      }),
    );
    expect(issues).toEqual([]);
  });

  test('notasi dadu dan stat yang salah dilaporkan dengan alasannya', () => {
    const issues = validateContent(
      withSkill({
        effects: [
          { type: 'damage', target: 'foe', amount: { dice: '1d6+' }, attack: true },
          { type: 'damage', target: 'foe', amount: { dice: '1d1' }, attack: true },
          {
            type: 'damage',
            target: 'foe',
            amount: { dice: '1d6', stat: 'nasib' as 'wit' },
            attack: true,
          },
          { type: 'heal', amount: { flat: 2, stat: 'luck' as 'wit' } },
          { type: 'heal', amount: { flat: 100, stat: 'wit' } },
        ],
      }),
    );
    expectIssue(issues, skillWhere, 'effects[0].amount.dice: notasi dadu "1d6+" tidak sah');
    expectIssue(issues, skillWhere, 'effects[1].amount.dice: sisi dadu');
    expectIssue(issues, skillWhere, 'effects[2].amount.stat tidak dikenal: "nasib"');
    expectIssue(issues, skillWhere, 'effects[3].amount.stat tidak dikenal: "luck"');
    expectIssue(issues, skillWhere, 'effects[4].amount.flat harus bilangan bulat 0 sampai 99');
  });

  test('skill harus punya deskripsi, efek, dan target yang dikenal', () => {
    const issues = validateContent(
      withSkill({ description: '', effects: [], target: 'semua' as 'enemy' }),
    );
    expectIssue(issues, skillWhere, 'description tidak boleh kosong');
    expectIssue(issues, skillWhere, 'effects harus berisi minimal satu efek');
    expectIssue(issues, skillWhere, 'target tidak dikenal: "semua"');
  });

  test('sasaran efek harus cocok dengan target skill', () => {
    const wrongFoe = validateContent(
      withSkill({ target: 'self', effects: [{ type: 'damage', target: 'foe', amount: 2 }] }),
    );
    expectIssue(
      wrongFoe,
      skillWhere,
      'effects[0].target "foe" hanya cocok untuk skill bertarget "enemy"',
    );

    const wrongAll = validateContent(
      withSkill({ target: 'enemy', effects: [{ type: 'damage', target: 'allFoes', amount: 2 }] }),
    );
    expectIssue(
      wrongAll,
      skillWhere,
      'effects[0].target "allFoes" hanya cocok untuk skill bertarget "all_enemies"',
    );
    // Skill bertarget musuh tetapi tidak ada efek yang mengenai musuh.
    expectIssue(
      wrongAll,
      skillWhere,
      'skill bertarget "enemy" harus punya minimal satu efek bertarget "foe"',
    );

    const noFoe = validateContent(
      withSkill({ target: 'enemy', effects: [{ type: 'gainTempShield', amount: 2 }] }),
    );
    expectIssue(
      noFoe,
      skillWhere,
      'skill bertarget "enemy" harus punya minimal satu efek bertarget "foe"',
    );
    const noAll = validateContent(
      withSkill({ target: 'all_enemies', effects: [{ type: 'gainTempShield', amount: 2 }] }),
    );
    expectIssue(
      noAll,
      skillWhere,
      'skill bertarget "all_enemies" harus punya minimal satu efek bertarget "allFoes"',
    );
  });

  test('target efek yang tidak dikenal dilaporkan', () => {
    const issues = validateContent(
      withSkill({ effects: [{ type: 'damage', target: 'langit' as 'foe', amount: 2 }] }),
    );
    expectIssue(issues, skillWhere, 'effects[0].target tidak dikenal: "langit"');
  });

  const itemWhere = 'items[0] (id "ramuan_saku")';
  const withItem = (over: Partial<ItemDef>): ContentDb => {
    const base = validContent();
    const [first] = base.items;
    if (!first) throw new Error('fixture tanpa item');
    return { ...base, items: [{ ...first, ...over }, ...base.items.slice(1)] };
  };

  test('item habis pakai harus punya efek pakai, dan efek itu hanya boleh mengenai hero sendiri', () => {
    expect(validateContent(withItem({}))).toEqual([]);

    const noUse = validateContent(withItem({ use: undefined }));
    expectIssue(noUse, itemWhere, 'item habis pakai harus punya use');

    const foe = validateContent(withItem({ use: [{ type: 'damage', target: 'foe', amount: 3 }] }));
    expectIssue(
      foe,
      itemWhere,
      'use[0].target "foe" tidak berlaku di sini; hanya "self" yang didukung',
    );

    const empty = validateContent(withItem({ use: [] }));
    expectIssue(empty, itemWhere, 'use harus berisi minimal satu efek');
  });

  test('use hanya berlaku untuk item habis pakai', () => {
    const issues = validateContent(
      withItem({ kind: 'weapon', use: [{ type: 'heal', amount: 3 }] }),
    );
    expectIssue(
      issues,
      itemWhere,
      'use hanya berlaku untuk item habis pakai, tetapi kind-nya weapon',
    );
  });

  test('aturan item tidak boleh memakai perPotency, tetapi boleh bersasaran musuh', () => {
    const base = validContent();
    const issues = validateContent({
      ...base,
      items: [
        ...base.items,
        {
          id: 'jimat',
          name: 'Jimat',
          kind: 'accessory',
          rarity: 'common',
          price: 1,
          rules: [
            {
              on: 'attack',
              effects: [
                { type: 'damage', target: 'foe', amount: 2 },
                { type: 'damage', amount: { perPotency: 1 } },
              ],
            },
          ],
        },
      ],
    });
    expect(issues).toHaveLength(1);
    expectIssue(issues, 'items[1] (id "jimat")', 'effects[1].amount memakai perPotency');
  });
});
