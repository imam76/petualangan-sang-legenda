import { describe, expect, test } from 'bun:test';
import type { GameEvent } from './actions';
import { type ContentDb, type ItemDef, indexContent, type StatusDef } from './content';
import { cloneAsDraft } from './draft';
import { runTriggers } from './effect-runner';
import type { Effect, Occurrence, Rule } from './effects';
import { applyAction } from './engine';
import { EFFECT_CHAIN_LIMIT, MAX_STATUS_POTENCY } from './rules';
import type { ActiveStatus, GameState, HeroState } from './state';
import { fixtureDb, stateWith } from './test-fixtures';

const item = (id: string, rules: readonly Rule[]): ItemDef => ({
  id,
  name: id,
  kind: 'relic',
  rarity: 'common',
  price: 1,
  rules,
});

const status = (id: string, rules: readonly Rule[]): StatusDef => ({
  id,
  name: id,
  description: id,
  defaultDuration: 3,
  stacking: { potency: 'add', duration: 'max' },
  rules,
});

const coins = (amount: number): Effect => ({ type: 'gainCoins', amount });

/** Konten test: konten fixture ditambah item dan status yang dipakai test di file ini. */
const db: ContentDb = {
  ...fixtureDb,
  items: [
    // Contoh dari issue: pulih 1 HP tiap mengambil kartu koin.
    item('dompet', [{ on: 'cardTaken', cardKind: 'coin', effects: [{ type: 'heal', amount: 1 }] }]),
    // Untuk menguji urutan; jumlah koinnya menandai siapa yang berjalan.
    item('item_a', [
      { on: 'cardTaken', cardKind: 'coin', effects: [coins(1), coins(2)] },
      { on: 'cardTaken', effects: [coins(3)] },
    ]),
    item('item_b', [{ on: 'cardTaken', cardKind: 'coin', effects: [coins(10)] }]),
    // Untuk menguji efek berantai.
    item('pemukul', [{ on: 'cardTaken', effects: [{ type: 'damage', amount: 3 }, coins(5)] }]),
    item('pencatat', [{ on: 'cardTaken', effects: [coins(7)] }]),
    item('penyembuh_luka', [{ on: 'damageTaken', effects: [{ type: 'heal', amount: 1 }] }]),
    item('pembersih', [
      { on: 'cardTaken', effects: [{ type: 'removeStatus', status: 'beracun' }] },
    ]),
    item('penular', [
      {
        on: 'cardTaken',
        effects: [{ type: 'applyStatus', status: 'beracun', potency: 2 }],
      },
    ]),
    item('pembunuh', [{ on: 'cardTaken', effects: [{ type: 'damage', amount: 10 }] }]),
    item('serakah', [{ on: 'cardTaken', effects: [coins(9)] }]),
  ],
  statuses: [
    // Contoh dari issue: racun, damage tiap akhir giliran, menembus Perisai.
    status('racun', [
      {
        on: 'turnEnd',
        effects: [{ type: 'damage', amount: { perPotency: 1 }, pierceShield: true }],
      },
    ]),
    status('status_a', [{ on: 'cardTaken', cardKind: 'coin', effects: [coins(100)] }]),
    // Setiap kali kena damage, balas melukai diri sendiri: rantai tanpa ujung.
    status('duri', [
      { on: 'damageTaken', effects: [{ type: 'damage', amount: 1, pierceShield: true }] },
    ]),
    status('beracun', [
      { on: 'cardTaken', effects: [{ type: 'damage', amount: { perPotency: 1 } }] },
    ]),
  ],
};

const content = indexContent(db);

/** Laporkan `occurrences` ke mesin pada salinan `state`, lalu kembalikan hasilnya. */
function run(state: GameState, ...occurrences: Occurrence[]) {
  const draft = cloneAsDraft(state);
  const events: GameEvent[] = [];
  runTriggers(draft, occurrences, content, events);
  return { state: draft as GameState, events };
}

const coinCard: Occurrence = { type: 'cardTaken', cardKind: 'coin' };
const potionCard: Occurrence = { type: 'cardTaken', cardKind: 'potion' };

const types = (events: readonly GameEvent[]) => events.map((event) => event.type);

/** Jumlah koin dari tiap event `coinsGained`, urut: penanda siapa yang berjalan lebih dulu. */
const coinAmounts = (events: readonly GameEvent[]) =>
  events.flatMap((event) => (event.type === 'coinsGained' ? [event.amount] : []));

describe('contoh dari issue, hanya dengan data', () => {
  test('pulih 1 HP tiap mengambil kartu koin', () => {
    // Tanpa monster di baris terdepan, supaya tidak ada serangan saat lewat.
    const state = stateWith({
      frontRow: ['koin', 'ramuan', 'perisai'],
      hero: { hp: 20, items: ['dompet'] },
    });

    const coin = applyAction(state, { type: 'pickCard', column: 0 }, content);
    if (!coin.ok) throw new Error(coin.error.message);
    expect(types(coin.events)).toEqual([
      'cardPicked',
      'coinsGained',
      'ruleTriggered',
      'heroHealed',
      'heroMoved',
      'boardAdvanced',
    ]);
    expect(coin.state.hero).toMatchObject({ hp: 21, coins: 4 });
    expect(coin.events.find((event) => event.type === 'ruleTriggered')).toEqual({
      type: 'ruleTriggered',
      sourceKind: 'item',
      sourceId: 'dompet',
      owner: { side: 'hero' },
      trigger: 'cardTaken',
    });

    // Kartu jenis lain tidak menyalakannya.
    for (const column of [1, 2]) {
      const other = applyAction(state, { type: 'pickCard', column }, content);
      if (!other.ok) throw new Error(other.error.message);
      expect(types(other.events)).not.toContain('ruleTriggered');
    }
  });

  test('pulih saat HP sudah penuh dicatat sebagai pulih 0, bukan melebihi HP maksimum', () => {
    const state = stateWith({ frontRow: ['koin', 'koin', 'koin'], hero: { items: ['dompet'] } });
    const result = applyAction(state, { type: 'pickCard', column: 0 }, content);
    if (!result.ok) throw new Error(result.error.message);
    expect(result.state.hero.hp).toBe(30);
    expect(result.events.find((event) => event.type === 'heroHealed')).toMatchObject({
      amount: 0,
    });
  });

  test('racun: 2 damage tiap akhir giliran, menembus Perisai', () => {
    const state = stateWith({
      hero: { hp: 20, shield: 5, statuses: [{ id: 'racun', potency: 2, duration: 3 }] },
    });

    const first = run(state, { type: 'turnEnd' });
    expect(first.state.hero).toMatchObject({ hp: 18, shield: 5 });
    expect(first.events).toEqual([
      {
        type: 'ruleTriggered',
        sourceKind: 'status',
        sourceId: 'racun',
        owner: { side: 'hero' },
        trigger: 'turnEnd',
      },
      { type: 'heroDamaged', amount: 2, absorbed: 0, hp: 18, shield: 5, tempShield: 0 },
    ]);

    // Tiap akhir giliran berikutnya kena lagi; awal giliran tidak.
    const second = run(first.state, { type: 'turnEnd' });
    expect(second.state.hero.hp).toBe(16);
    expect(run(first.state, { type: 'turnStart' }).events).toEqual([]);
  });

  test('damage racun sebesar potensinya', () => {
    const state = stateWith({ hero: { statuses: [{ id: 'racun', potency: 3, duration: 3 }] } });
    expect(run(state, { type: 'turnEnd' }).state.hero.hp).toBe(27);
  });
});

describe('urutan eksekusi', () => {
  test('item menyala dulu menurut urutan dimiliki, lalu status; aturan dan efek menurut urutan di data', () => {
    const base = { statuses: [{ id: 'status_a', potency: 1, duration: 3 }] };
    // item_b dimiliki lebih dulu daripada item_a.
    const bFirst = run(stateWith({ hero: { ...base, items: ['item_b', 'item_a'] } }), coinCard);
    expect(coinAmounts(bFirst.events)).toEqual([10, 1, 2, 3, 100]);

    const aFirst = run(stateWith({ hero: { ...base, items: ['item_a', 'item_b'] } }), coinCard);
    expect(coinAmounts(aFirst.events)).toEqual([1, 2, 3, 10, 100]);
  });

  test('aturan yang tidak cocok dengan kejadiannya tidak menyala', () => {
    const state = stateWith({ hero: { items: ['item_a', 'item_b'] } });
    // Kartu potion: hanya aturan tanpa batasan jenis (item_a yang kedua) yang cocok.
    expect(coinAmounts(run(state, potionCard).events)).toEqual([3]);
    // Jenis kejadian lain: tidak ada yang cocok.
    expect(run(state, { type: 'turnStart' }).events).toEqual([]);
  });

  test('state dan kejadian yang sama selalu menghasilkan hasil yang sama, juga setelah lewat JSON', () => {
    const state = stateWith({
      hero: {
        items: ['pemukul', 'pencatat', 'penyembuh_luka'],
        statuses: [{ id: 'status_a', potency: 1, duration: 3 }],
      },
    });
    const direct = run(state, coinCard);
    const viaJson = run(JSON.parse(JSON.stringify(state)) as GameState, coinCard);
    expect(viaJson).toEqual(direct);
    expect(run(state, coinCard)).toEqual(direct);
  });

  test('masukan tidak diubah: run() bekerja pada salinan', () => {
    const state = stateWith({ hero: { items: ['pemukul'] } });
    const before = JSON.stringify(state);
    run(state, coinCard);
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe('efek berantai', () => {
  test('kejadian baru antre di belakang yang sudah menunggu (FIFO)', () => {
    // pemukul: damage 3 lalu 5 koin. Damage itu memicu damageTaken, yang baru diproses
    // setelah pencatat (aturan cardTaken berikutnya) selesai.
    const state = stateWith({ hero: { items: ['pemukul', 'pencatat', 'penyembuh_luka'] } });
    const result = run(state, coinCard);
    expect(
      result.events.map((event) => {
        switch (event.type) {
          case 'ruleTriggered':
            return `${event.sourceId}@${event.trigger}`;
          case 'coinsGained':
            return `koin+${event.amount}`;
          case 'heroDamaged':
            return `damage ${event.amount}`;
          case 'heroHealed':
            return `pulih ${event.amount}`;
          default:
            return event.type;
        }
      }),
    ).toEqual([
      'pemukul@cardTaken',
      'damage 3',
      'koin+5',
      'pencatat@cardTaken',
      'koin+7',
      'penyembuh_luka@damageTaken',
      'pulih 1',
    ]);
    expect(result.state.hero.hp).toBe(28);
  });

  test('rantai yang tak pernah berhenti dipotong setelah EFFECT_CHAIN_LIMIT lapis', () => {
    const state = stateWith({
      hero: { hp: 30, statuses: [{ id: 'duri', potency: 1, duration: 3 }] },
    });
    const result = run(state, { type: 'damageTaken' });

    // Lapis 0 sampai EFFECT_CHAIN_LIMIT masing-masing melukai sekali; lapis berikutnya dibuang.
    const hits = result.events.filter((event) => event.type === 'heroDamaged');
    expect(hits).toHaveLength(EFFECT_CHAIN_LIMIT + 1);
    expect(result.state.hero.hp).toBe(30 - (EFFECT_CHAIN_LIMIT + 1));
    expect(result.events.filter((event) => event.type === 'chainLimitReached')).toEqual([
      { type: 'chainLimitReached', trigger: 'damageTaken' },
    ]);
    expect(result.events.at(-1)).toMatchObject({ type: 'chainLimitReached' });
  });

  test('rantai yang berhenti sendiri sebelum batas tidak dicatat sebagai terpotong', () => {
    const state = stateWith({ hero: { items: ['pemukul', 'penyembuh_luka'] } });
    const result = run(state, coinCard);
    expect(types(result.events)).not.toContain('chainLimitReached');
  });
});

describe('berhenti saat hero tumbang', () => {
  test('HP 0 menghentikan rantai tanpa menunggu batas kedalaman', () => {
    const state = stateWith({
      hero: { hp: 3, statuses: [{ id: 'duri', potency: 1, duration: 3 }] },
    });
    const result = run(state, { type: 'damageTaken' });
    expect(result.state.hero.hp).toBe(0);
    expect(result.events.filter((event) => event.type === 'heroDamaged')).toHaveLength(3);
    expect(types(result.events)).not.toContain('chainLimitReached');
  });

  test('kejadian yang sudah antre tidak lagi memicu aturan sesudah hero tumbang', () => {
    // pembunuh menjatuhkan hero dan memicu damageTaken; penyembuh_luka tidak boleh menyala untuknya.
    const state = stateWith({ hero: { hp: 5, items: ['pembunuh', 'penyembuh_luka'] } });
    const result = run(state, coinCard);
    expect(result.state.hero.hp).toBe(0);
    expect(types(result.events)).toEqual(['ruleTriggered', 'heroDamaged']);
  });

  test('aturan lain di kejadian yang sama tidak berjalan sesudah hero tumbang', () => {
    const state = stateWith({ hero: { hp: 5, items: ['pembunuh', 'serakah'] } });
    const result = run(state, coinCard);
    expect(result.state.hero).toMatchObject({ hp: 0, coins: 0 });
    expect(coinAmounts(result.events)).toEqual([]);
  });
});

describe('pemilik aturan yang berubah di tengah jalan', () => {
  test('status yang dicabut sebelum gilirannya tidak menyala', () => {
    // pembersih (item) menyala lebih dulu dan mencabut `beracun` sebelum aturan racun itu sempat berjalan.
    const state = stateWith({
      hero: { items: ['pembersih'], statuses: [{ id: 'beracun', potency: 1, duration: 3 }] },
    });
    const result = run(state, potionCard);
    expect(result.state.hero.statuses).toEqual([]);
    expect(result.state.hero.hp).toBe(30);
    expect(types(result.events)).toEqual(['ruleTriggered', 'statusRemoved']);
  });

  test('status yang baru terpasang baru ikut kejadian berikutnya, bukan yang sedang diproses', () => {
    const state = stateWith({ hero: { items: ['penular'] } });

    const first = run(state, potionCard);
    expect(first.state.hero.statuses).toEqual([{ id: 'beracun', potency: 2, duration: 3 }]);
    expect(first.state.hero.hp).toBe(30);

    const second = run(first.state, potionCard);
    // Kejadian kedua: penular menambah potensi menjadi 4, lalu racun menyala dengan potensi terbaru.
    expect(second.state.hero.statuses).toEqual([{ id: 'beracun', potency: 4, duration: 3 }]);
    expect(second.state.hero.hp).toBe(26);
  });
});

describe('tiap jenis efek', () => {
  /** Jalankan `effects` sebagai satu aturan awal giliran milik sebuah item uji. */
  function runEffects(effects: readonly Effect[], overrides: { hero?: Partial<HeroState> } = {}) {
    const local = indexContent({
      ...db,
      items: [...db.items, item('uji', [{ on: 'turnStart', effects }])],
    });
    const state = stateWith({ hero: { ...overrides.hero, items: ['uji'] } });
    const draft = cloneAsDraft(state);
    const events: GameEvent[] = [];
    runTriggers(draft, [{ type: 'turnStart' }], local, events);
    return { state: draft as GameState, events };
  }

  test('damage: Perisai menyerap lebih dulu; pierceShield melewatinya', () => {
    const normal = runEffects([{ type: 'damage', amount: 5 }], { hero: { shield: 3 } });
    expect(normal.state.hero).toMatchObject({ hp: 28, shield: 0 });

    const piercing = runEffects([{ type: 'damage', amount: 5, pierceShield: true }], {
      hero: { shield: 3 },
    });
    expect(piercing.state.hero).toMatchObject({ hp: 25, shield: 3 });
  });

  test('heal dibatasi HP maksimum; gainShield dan gainCoins menambah', () => {
    const result = runEffects(
      [
        { type: 'heal', amount: 10 },
        { type: 'gainShield', amount: 4 },
        { type: 'gainCoins', amount: 6 },
      ],
      { hero: { hp: 25 } },
    );
    expect(result.state.hero).toMatchObject({ hp: 30, shield: 4, coins: 6 });
    expect(result.events.filter((event) => event.type !== 'ruleTriggered')).toEqual([
      { type: 'heroHealed', amount: 5, hp: 30 },
      { type: 'shieldGained', amount: 4, shield: 4 },
      { type: 'coinsGained', amount: 6, coins: 6 },
    ]);
  });

  test('modifyStat maxHp: menambah ikut menambah HP, mengurangi memotong HP, dan tidak di bawah 1', () => {
    const up = runEffects([{ type: 'modifyStat', stat: 'maxHp', delta: 5 }], { hero: { hp: 20 } });
    expect(up.state.hero).toMatchObject({ hp: 25, maxHp: 35 });
    expect(up.events.at(-1)).toEqual({ type: 'statChanged', stat: 'maxHp', delta: 5, value: 35 });

    const down = runEffects([{ type: 'modifyStat', stat: 'maxHp', delta: -10 }]);
    expect(down.state.hero).toMatchObject({ hp: 20, maxHp: 20 });

    const floor = runEffects([{ type: 'modifyStat', stat: 'maxHp', delta: -99 }]);
    expect(floor.state.hero).toMatchObject({ hp: 1, maxHp: 1 });
    expect(floor.events.at(-1)).toMatchObject({ type: 'statChanged', delta: -29, value: 1 });
  });

  test('applyStatus: status baru terpasang, yang sudah ada menjumlahkan potensi sampai batas', () => {
    const fresh = runEffects([{ type: 'applyStatus', status: 'racun' }]);
    expect(fresh.state.hero.statuses).toEqual([{ id: 'racun', potency: 1, duration: 3 }]);

    const stacked = runEffects([{ type: 'applyStatus', status: 'racun', potency: 3 }], {
      hero: { statuses: [{ id: 'racun', potency: 2, duration: 3 }] },
    });
    expect(stacked.state.hero.statuses).toEqual([{ id: 'racun', potency: 5, duration: 3 }]);
    expect(stacked.events.at(-1)).toEqual({
      type: 'statusApplied',
      target: { side: 'hero' },
      status: 'racun',
      potency: 5,
      duration: 3,
    });

    const capped = runEffects([{ type: 'applyStatus', status: 'racun', potency: 50 }], {
      hero: { statuses: [{ id: 'racun', potency: 60, duration: 3 }] },
    });
    expect(capped.state.hero.statuses).toEqual([
      { id: 'racun', potency: MAX_STATUS_POTENCY, duration: 3 },
    ]);
  });

  test('status berbeda terpasang berdampingan menurut urutan pemasangan', () => {
    const result = runEffects(
      [
        { type: 'applyStatus', status: 'racun' },
        { type: 'applyStatus', status: 'duri' },
      ],
      { hero: { statuses: [{ id: 'beracun', potency: 1, duration: 3 }] } },
    );
    expect(result.state.hero.statuses.map((s: ActiveStatus) => s.id)).toEqual([
      'beracun',
      'racun',
      'duri',
    ]);
  });

  test('removeStatus mencabut status dan mencatatnya; mencabut yang tak ada tidak mencatat apa pun', () => {
    const removed = runEffects([{ type: 'removeStatus', status: 'racun' }], {
      hero: { statuses: [{ id: 'racun', potency: 2, duration: 3 }] },
    });
    expect(removed.state.hero.statuses).toEqual([]);
    expect(removed.events.at(-1)).toEqual({
      type: 'statusRemoved',
      target: { side: 'hero' },
      status: 'racun',
      reason: 'effect',
    });

    const absent = runEffects([{ type: 'removeStatus', status: 'racun' }]);
    expect(types(absent.events)).toEqual(['ruleTriggered']);
  });

  test('giveItem menambah item ke hero, dan aturan item itu ikut aktif sesudahnya', () => {
    const result = runEffects([{ type: 'giveItem', itemId: 'dompet' }]);
    expect(result.state.hero.items).toEqual(['uji', 'dompet']);
    expect(result.events.at(-1)).toEqual({ type: 'itemGained', itemId: 'dompet' });
  });
});
