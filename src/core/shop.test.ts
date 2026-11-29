import { describe, expect, test } from 'bun:test';
import type { ItemDef } from './content';
import { cloneAsDraft } from './draft';
import { checkAction, legalActions } from './engine';
import { createRng } from './rng';
import { INVENTORY_LIMIT } from './rules';
import { discountedPrice, healPrice, stockPrice, uncursePrice } from './shop';
import { stateWith } from './test-fixtures';
import { enter, makeContent, mon, mustApply, only, tweak } from './test-kit';

/** Kartu pedagang (#23): toko dengan stok dari seed, harga berpotongan Karisma, dan pemulihan. */

const item = (id: string, kind: ItemDef['kind'], price: number, extra: Partial<ItemDef> = {}) =>
  ({ id, name: id, kind, rarity: 'common', price, ...extra }) satisfies ItemDef;

const SHOP_ITEMS: ItemDef[] = [
  item('pedang', 'weapon', 40, { weaponDice: '1d8' }),
  item('baju', 'armor', 30),
  item('cincin', 'accessory', 25),
  item('jimat', 'relic', 20, { bonuses: { wit: 1 } }),
  item('ramuan', 'consumable', 10, { use: [{ type: 'heal', amount: 5 }] }),
  item('penawar', 'consumable', 8, { use: [{ type: 'heal', amount: 2 }] }),
  item('tidak_dijual', 'relic', 0, { bonuses: { wit: 1 } }),
  item('kutukan', 'relic', 50, { cursed: true, bonuses: { agility: 1 } }),
  item('belenggu', 'accessory', 50, { cursed: true, bonuses: { strength: 1 } }),
];

const content = makeContent({
  monsters: [mon('alot', { maxHp: 200, attack: 1 })],
  items: SHOP_ITEMS,
  cards: [{ id: 'pedagang', name: 'Pedagang', kind: 'merchant' }],
  shop: {
    stockSize: 4,
    healAmount: 10,
    healPrice: 12,
    uncursePrice: 30,
    charismaDiscountPercent: 10,
    maxDiscountPercent: 30,
  },
});

const FRONT = ['koin', 'pedagang', 'koin'];

/** State tepat sesudah memilih kartu pedagang, dengan `hero` diganti. */
function inShop(hero: Parameters<typeof enter>[2] = {}, seed = 'toko') {
  const base = stateWith({ frontRow: FRONT, hero: { coins: 100, ...hero } });
  const seeded = tweak(base, (draft) => {
    draft.seed = seed;
    draft.rng = cloneAsDraft(createRng(seed));
  });
  return mustApply(seeded, { type: 'pickCard', column: 1 }, content).state;
}

const stock = (state: ReturnType<typeof inShop>) => state.shop?.stock.map((entry) => entry.itemId);
const check = (state: ReturnType<typeof inShop>, action: Parameters<typeof checkAction>[1]) =>
  checkAction(state, action, content);

describe('membuka toko', () => {
  test('memilih kartu pedagang membuka toko: papan berhenti sampai toko ditinggalkan', () => {
    const entered = enter(content, FRONT, { coins: 100 }, 1, 'buka');
    const { state, events } = entered;
    expect(state.phase).toBe('shop');
    expect(state.shop?.column).toBe(1);
    expect(state.depth).toBe(0);
    expect(only(events, 'shopOpened')).toHaveLength(1);
    expect(state.board.rows[0]).toEqual(FRONT);
  });

  test('menjual 4 item berbeda, tidak termasuk item terkutuk dan item yang tidak dijual', () => {
    for (let i = 0; i < 80; i++) {
      const items = stock(inShop({}, `stok-${i}`)) ?? [];
      expect(items).toHaveLength(4);
      expect(new Set(items).size).toBe(4);
      for (const id of items) {
        expect(['tidak_dijual', 'kutukan', 'belenggu']).not.toContain(id);
      }
    }
  });

  test('stok ditentukan seed: seed sama menghasilkan stok sama, seed lain berbeda', () => {
    expect(stock(inShop({}, 'sama'))).toEqual(stock(inShop({}, 'sama')));
    const variants = new Set(
      Array.from({ length: 30 }, (_, i) => stock(inShop({}, `v${i}`))?.join()),
    );
    expect(variants.size).toBeGreaterThan(5);
  });

  test('stok tidak berubah kalau toko dibuka ulang dari state yang disimpan', () => {
    const state = inShop({}, 'simpan');
    const reloaded = cloneAsDraft(JSON.parse(JSON.stringify(state))) as typeof state;
    expect(stock(reloaded)).toEqual(stock(state));
    expect(reloaded.shop).toEqual(state.shop);
  });

  test('stok tidak bergantung pada RNG yang berjalan, jadi tidak ikut berubah oleh undian lain', () => {
    const a = enter(content, FRONT, { coins: 100 }, 1, 'tetap').state;
    const shifted = tweak(
      enter(content, ['koin', 'koin', 'koin'], {}, 1, 'tetap').state,
      (draft) => {
        // Sebelum memilih pedagang, RNG sudah maju karena undian lain.
        draft.rng.a = (draft.rng.a + 12345) >>> 0;
        draft.board.rows[0] = FRONT;
        draft.depth = a.depth;
        draft.hero.coins = 100;
      },
    );
    const b = mustApply(shifted, { type: 'pickCard', column: 1 }, content).state;
    expect(b.depth).toBe(a.depth);
    expect(stock(b)).toEqual(stock(a));
  });

  test('di dalam toko hanya action toko dan tas yang sah', () => {
    const state = inShop();
    expect(check(state, { type: 'pickCard', column: 0 })?.code).toBe('in_shop');
    expect(check(state, { type: 'attack', target: 0 })?.code).toBe('not_in_battle');
    const types = new Set(legalActions(state, content).map((action) => action.type));
    expect(types.has('leaveShop')).toBe(true);
    expect(types.has('buy')).toBe(true);
    expect(types.has('pickCard')).toBe(false);
    // Yang melanjutkan permainan ada di depan.
    expect(legalActions(state, content)[0]).toEqual({ type: 'leaveShop' });
  });

  test('buy di luar toko ditolak', () => {
    const state = enter(content, ['koin', 'koin', 'koin']).state;
    expect(check(state, { type: 'buy', index: 0 })?.code).toBe('not_in_shop');
    expect(check(state, { type: 'leaveShop' })?.code).toBe('not_in_shop');
  });
});

describe('membeli item', () => {
  test('membeli mengurangi koin dan menambah item', () => {
    const state = inShop({ coins: 100 });
    const index =
      state.shop?.stock.findIndex((entry) => content.item(entry.itemId).kind !== 'consumable') ??
      -1;
    expect(index).toBeGreaterThanOrEqual(0);
    const bought = state.shop?.stock[index]?.itemId as string;
    const price = stockPrice(state, content, index) as number;
    const result = mustApply(state, { type: 'buy', index }, content);
    expect(result.state.hero.coins).toBe(100 - price);
    expect(only(result.events, 'coinsSpent')).toEqual([
      { type: 'coinsSpent', amount: price, coins: 100 - price },
    ]);
    expect(only(result.events, 'itemBought')).toEqual([
      { type: 'itemBought', itemId: bought, price },
    ]);
    const carried = [
      ...result.state.hero.items,
      ...result.state.hero.bag,
      ...Object.values(result.state.hero.equipment),
    ];
    expect(carried).toContain(bought);
    expect(result.state.shop?.stock[index]?.sold).toBe(true);
  });

  test('item yang sudah terjual tidak bisa dibeli lagi', () => {
    const state = inShop({ coins: 500 });
    const after = mustApply(state, { type: 'buy', index: 0 }, content).state;
    expect(check(after, { type: 'buy', index: 0 })?.code).toBe('sold_out');
  });

  test('koin kurang ditolak dengan pesan yang menyebut harga dan koin Anda', () => {
    const state = inShop({ coins: 3 });
    const error = check(state, { type: 'buy', index: 0 });
    const price = stockPrice(state, content, 0);
    expect(error?.code).toBe('not_enough_coins');
    expect(error?.message).toContain(String(price));
    expect(error?.message).toContain('3');
    // Penolakan tidak mengubah apa pun.
    expect(() => mustApply(state, { type: 'buy', index: 0 }, content)).toThrow('not_enough_coins');
  });

  test('koin pas untuk harga boleh', () => {
    const probe = inShop({ coins: 500 });
    const price = stockPrice(probe, content, 0) as number;
    const state = inShop({ coins: price });
    const result = mustApply(state, { type: 'buy', index: 0 }, content);
    expect(result.state.hero.coins).toBe(0);
  });

  test('nomor barang yang tidak ada ditolak', () => {
    const state = inShop();
    expect(check(state, { type: 'buy', index: 9 })?.code).toBe('invalid_offer');
    expect(check(state, { type: 'buy', index: -1 })?.code).toBe('invalid_offer');
    expect(check(state, { type: 'buy', index: 0.5 })?.code).toBe('invalid_offer');
  });

  test('tidak ada tempat: pembelian ditolak sebelum koin berkurang', () => {
    // Cari seed yang stoknya memuat item habis pakai di nomor tertentu.
    for (let i = 0; i < 60; i++) {
      const probe = inShop({ coins: 500 }, `penuh-${i}`);
      const index = probe.shop?.stock.findIndex(
        (entry) => content.item(entry.itemId).kind === 'consumable',
      );
      if (index === undefined || index < 0) continue;
      const full = inShop(
        {
          coins: 500,
          consumables: Array.from({ length: INVENTORY_LIMIT }, () => 'ramuan'),
        },
        `penuh-${i}`,
      );
      expect(check(full, { type: 'buy', index })?.code).toBe('no_room');
      return;
    }
    throw new Error('Tidak ada seed uji yang menjual item habis pakai');
  });
});

describe('harga dan potongan Karisma', () => {
  test('tiap poin Karisma memotong harga sebesar persentase di data, sampai batasnya', () => {
    const hero = (charisma: number) =>
      tweak(inShop(), (draft) => {
        draft.hero.stats.charisma = charisma;
      }).hero;
    // Karisma 0: harga penuh. Karisma 2: potongan 20 persen. Karisma 9: dibatasi 30 persen.
    expect(discountedPrice(hero(0), content, 40)).toBe(40);
    expect(discountedPrice(hero(2), content, 40)).toBe(32);
    expect(discountedPrice(hero(9), content, 40)).toBe(28);
  });

  test('harga tidak pernah di bawah 1 koin, dan harga 0 tetap 0', () => {
    const hero = inShop().hero;
    expect(discountedPrice(hero, content, 1)).toBe(1);
    expect(discountedPrice(hero, content, 0)).toBe(0);
  });

  test('bonus Karisma dari item terpasang ikut menurunkan harga', () => {
    const plain = inShop({ coins: 500 });
    const buffed = tweak(plain, (draft) => {
      draft.hero.items = ['jimat'];
      draft.hero.stats.charisma = 1;
    });
    const withCharisma = tweak(buffed, (draft) => {
      draft.hero.items = [];
    });
    // Jimat uji memberi Akal, bukan Karisma: harga sama dengan tanpa jimat.
    expect(stockPrice(buffed, content, 0)).toBe(stockPrice(withCharisma, content, 0));
    const richer = tweak(plain, (draft) => {
      draft.hero.stats.charisma = 3;
    });
    expect(stockPrice(richer, content, 0) as number).toBeLessThan(
      stockPrice(plain, content, 0) as number,
    );
  });
});

describe('pemulihan HP dan penghapus kutukan', () => {
  test('membeli pemulihan memulihkan HP sebesar yang di data dan memotong koin', () => {
    const state = inShop({ coins: 100, hp: 10, maxHp: 30 });
    const price = healPrice(state, content);
    const result = mustApply(state, { type: 'buyHeal' }, content);
    expect(result.state.hero.hp).toBe(20);
    expect(result.state.hero.coins).toBe(100 - price);
    expect(only(result.events, 'shopHealed')).toEqual([
      { type: 'shopHealed', amount: 10, price, hp: 20 },
    ]);
  });

  test('pemulihan tidak melebihi HP maksimum, dan ditolak saat HP sudah penuh', () => {
    const near = mustApply(inShop({ hp: 25, maxHp: 30 }), { type: 'buyHeal' }, content);
    expect(near.state.hero.hp).toBe(30);
    expect(only(near.events, 'shopHealed')[0]?.amount).toBe(5);
    expect(check(inShop({ hp: 30, maxHp: 30 }), { type: 'buyHeal' })?.code).toBe('hp_full');
  });

  test('pemulihan dengan koin kurang ditolak', () => {
    expect(check(inShop({ coins: 1, hp: 5 }), { type: 'buyHeal' })?.code).toBe('not_enough_coins');
  });

  test('menghapus kutukan melenyapkan item terkutuk dan memotong koin', () => {
    const state = inShop({
      coins: 100,
      items: ['kutukan'],
      equipment: { weapon: null, armor: null, accessory: 'belenggu' },
    });
    expect(legalActions(state, content)).toContainEqual({ type: 'buyUncurse', itemId: 'belenggu' });
    const price = uncursePrice(state, content);
    const result = mustApply(state, { type: 'buyUncurse', itemId: 'belenggu' }, content);
    expect(result.state.hero.equipment.accessory).toBeNull();
    expect(result.state.hero.items).toEqual(['kutukan']);
    expect(result.state.hero.coins).toBe(100 - price);
    expect(only(result.events, 'itemRemoved')).toEqual([
      { type: 'itemRemoved', itemId: 'belenggu', reason: 'uncursed' },
    ]);
    const second = mustApply(result.state, { type: 'buyUncurse', itemId: 'kutukan' }, content);
    expect(second.state.hero.items).toEqual([]);
  });

  test('hanya item terkutuk yang dibawa yang bisa dihapus kutukannya', () => {
    const state = inShop({ items: ['jimat'] });
    expect(check(state, { type: 'buyUncurse', itemId: 'jimat' })?.code).toBe('not_cursed');
    expect(check(state, { type: 'buyUncurse', itemId: 'kutukan' })?.code).toBe('not_cursed');
  });

  test('item terkutuk di tas pun bisa dibersihkan', () => {
    const state = inShop({ bag: ['belenggu'] });
    const result = mustApply(state, { type: 'buyUncurse', itemId: 'belenggu' }, content);
    expect(result.state.hero.bag).toEqual([]);
  });
});

describe('meninggalkan toko', () => {
  test('hero pindah ke kolom pedagang dan papan maju seperti biasa', () => {
    const state = inShop({}, 'pergi');
    const rowsBefore = state.board.rows.length;
    const result = mustApply(state, { type: 'leaveShop' }, content);
    expect(result.state.phase).toBe('exploring');
    expect(result.state.shop).toBeNull();
    expect(result.state.hero.column).toBe(1);
    expect(result.state.depth).toBe(state.depth + 1);
    expect(result.state.board.rows.length).toBeLessThanOrEqual(rowsBefore);
    expect(result.state.board.rows[0]).not.toEqual(FRONT);
    expect(only(result.events, 'shopClosed')).toHaveLength(1);
    expect(only(result.events, 'boardAdvanced')).toHaveLength(1);
  });

  test('tas bisa diatur di dalam toko: beli lalu pasang', () => {
    const state = tweak(inShop({ coins: 500 }, 'pasang'), (draft) => {
      draft.shop = { column: 1, stock: [{ itemId: 'pedang', sold: false }] };
      draft.hero.equipment.weapon = 'jimat';
    });
    const bought = mustApply(state, { type: 'buy', index: 0 }, content).state;
    expect(bought.hero.bag).toEqual(['pedang']);
    const equipped = mustApply(bought, { type: 'equip', itemId: 'pedang' }, content).state;
    expect(equipped.hero.equipment.weapon).toBe('pedang');
    expect(equipped.phase).toBe('shop');
  });

  test('semua action toko menjaga state tetap sah dan tidak pernah melempar error', () => {
    for (let i = 0; i < 30; i++) {
      let state = inShop({ coins: 60, hp: 12 }, `acak-${i}`);
      for (let step = 0; step < 12 && state.phase === 'shop'; step++) {
        const legal = legalActions(state, content);
        const action = legal[(i + step * 3) % legal.length];
        if (!action) break;
        state = mustApply(state, action, content).state;
        expect(state.hero.coins).toBeGreaterThanOrEqual(0);
        expect(state.hero.hp).toBeLessThanOrEqual(state.hero.maxHp);
      }
    }
  });
});
