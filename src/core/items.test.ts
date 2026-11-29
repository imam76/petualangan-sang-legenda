import { describe, expect, test } from 'bun:test';
import type { ItemDef } from './content';
import { checkAction, legalActions } from './engine';
import { activeItemIds, heroSkills, heroStat, weaponDiceOf } from './hero';
import { BAG_LIMIT, INVENTORY_LIMIT, RELIC_LIMIT } from './rules';
import { enter, makeContent, mon, mustApply, only, tweak } from './test-kit';

/**
 * Item pasif dan equipment (#22): slot terbatas, senjata menentukan dadu
 * serang, bonus stat, skill tambahan, dan item terkutuk.
 */

const item = (id: string, kind: ItemDef['kind'], extra: Partial<ItemDef> = {}): ItemDef => ({
  id,
  name: id,
  kind,
  rarity: 'common',
  price: 10,
  ...extra,
});

const coinBonus = {
  on: 'cardTaken',
  cardKind: 'coin',
  effects: [{ type: 'gainCoins', amount: 5 }],
} as const;

const ITEMS: ItemDef[] = [
  item('tombak', 'weapon', { weaponDice: '1d8+1' }),
  item('pentungan', 'weapon', { weaponDice: '2d4' }),
  item('baju', 'armor', { bonuses: { agility: 2 } }),
  item('cincin', 'accessory', { bonuses: { strength: 1, wit: -3 } }),
  item('jimat_a', 'relic', { rules: [coinBonus] }),
  item('jimat_b', 'relic', { bonuses: { charisma: 1 } }),
  item('jimat_c', 'relic', { bonuses: { wit: 1 } }),
  item('jimat_d', 'relic', { bonuses: { wit: 1 } }),
  item('jimat_e', 'relic', { bonuses: { wit: 1 } }),
  item('gulungan', 'relic', { grantsSkills: ['bakar'] }),
  item('ramuan_a', 'consumable', { use: [{ type: 'heal', amount: 3 }] }),
  item('pemilik_koin', 'accessory', { rules: [coinBonus] }),
  item('belenggu', 'accessory', { cursed: true, bonuses: { strength: 1 } }),
  item('rantai', 'relic', { cursed: true, bonuses: { agility: 1 } }),
];

const content = makeContent({
  monsters: [mon('kecil', { maxHp: 1, xp: 0, coins: 0 }), mon('alot', { maxHp: 200, attack: 1 })],
  // Satu peti harta untuk tiap item, supaya test bisa memberi item lewat aturan game.
  cards: ITEMS.map((def) => ({
    id: `peti_${def.id}`,
    name: `Peti ${def.name}`,
    kind: 'treasure' as const,
    loot: [def.id],
  })),
  skills: [
    {
      id: 'bakar',
      name: 'Bakar',
      description: 'Skill dari item.',
      actionCost: 1,
      cooldown: 0,
      target: 'all_enemies',
      effects: [{ type: 'damage', target: 'allFoes', amount: 2, attack: true }],
    },
  ],
  items: ITEMS,
});

const idle = ['koin', 'koin', 'koin'];
const start = (hero: Parameters<typeof enter>[2] = {}) => enter(content, idle, hero).state;
const code = (
  state: Parameters<typeof checkAction>[0],
  action: Parameters<typeof checkAction>[1],
) => checkAction(state, action, content)?.code;

describe('dadu serang mengikuti senjata (#22)', () => {
  const dice = (hero: Parameters<typeof enter>[2]) => {
    const state = enter(content, ['koin', 'm_alot', 'koin'], hero, 1, 'senjata').state;
    return only(mustApply(state, { type: 'attack', target: 1 }, content).events, 'diceRolled')[0];
  };
  const empty = { weapon: null, armor: null, accessory: null };

  test('tanpa senjata, hero memukul dengan dadu dasar 1d6', () => {
    expect(dice({ equipment: empty })).toMatchObject({ dice: '1d6', modifier: 2 });
  });

  test('mengganti senjata mengubah dadu serang di battle', () => {
    expect(dice({ equipment: { ...empty, weapon: 'tombak' } })).toMatchObject({
      dice: '1d8',
      // +1 dari senjata, +2 dari Kekuatan.
      modifier: 3,
    });
    expect(dice({ equipment: { ...empty, weapon: 'pentungan' } })).toMatchObject({
      dice: '2d4',
      modifier: 2,
    });
  });

  test('senjata di tas tidak berlaku sampai dipasang', () => {
    expect(dice({ equipment: empty, bag: ['tombak'] })).toMatchObject({ dice: '1d6' });
    const state = tweak(start(), (draft) => {
      draft.hero.bag = ['tombak'];
    });
    const equipped = mustApply(state, { type: 'equip', itemId: 'tombak' }, content).state;
    expect(weaponDiceOf(equipped.hero, content)).toBe('1d8+1');
  });
});

describe('bonus stat dan skill dari item (#22)', () => {
  test('bonus stat ditambahkan saat dipasang dan hilang saat dilepas, tanpa mengubah stat dasar', () => {
    const base = start();
    expect(heroStat(base.hero, content, 'agility')).toBe(1);
    const worn = tweak(base, (draft) => {
      draft.hero.equipment.armor = 'baju';
    });
    expect(heroStat(worn.hero, content, 'agility')).toBe(3);
    expect(worn.hero.stats.agility).toBe(1);
    const removed = mustApply(worn, { type: 'unequip', slot: 'armor' }, content).state;
    expect(heroStat(removed.hero, content, 'agility')).toBe(1);
    expect(removed.hero.bag).toEqual(['baju']);
  });

  test('bonus negatif boleh, tetapi stat efektif tidak turun di bawah 0', () => {
    const state = tweak(start(), (draft) => {
      draft.hero.equipment.accessory = 'cincin';
    });
    expect(heroStat(state.hero, content, 'strength')).toBe(3);
    // Akal dasar 1, bonus -3: hasilnya 0, bukan -2.
    expect(heroStat(state.hero, content, 'wit')).toBe(0);
  });

  test('bonus dari beberapa item dijumlahkan', () => {
    const state = tweak(start(), (draft) => {
      draft.hero.items = ['jimat_c', 'jimat_d', 'jimat_e'];
    });
    expect(heroStat(state.hero, content, 'wit')).toBe(4);
  });

  test('item bisa menambah skill, dan skill itu bisa dipakai di battle', () => {
    const state = tweak(enter(content, ['koin', 'm_alot', 'koin'], {}, 1).state, (draft) => {
      draft.hero.items = ['gulungan'];
    });
    expect(heroSkills(state.hero, content)).toEqual(['bakar']);
    const legal = legalActions(state, content);
    expect(legal).toContainEqual({ type: 'useSkill', skillId: 'bakar' });
    const used = mustApply(state, { type: 'useSkill', skillId: 'bakar' }, content);
    expect(only(used.events, 'enemyDamaged')).toHaveLength(1);
  });

  test('skill dari item yang tidak dimiliki ditolak', () => {
    const state = enter(content, ['koin', 'm_alot', 'koin'], {}, 1).state;
    expect(code(state, { type: 'useSkill', skillId: 'bakar' })).toBe('unknown_skill');
  });

  test('aturan item hanya menyala saat item aktif: terpasang atau jimat, bukan di tas', () => {
    const coinsAfterPick = (hero: Parameters<typeof enter>[2]) =>
      enter(content, ['koin', 'koin', 'koin'], hero).state.hero.coins;
    const base = coinsAfterPick({});
    expect(coinsAfterPick({ items: ['jimat_a'] })).toBe(base + 5);
    expect(
      coinsAfterPick({ equipment: { weapon: null, armor: null, accessory: 'pemilik_koin' } }),
    ).toBe(base + 5);
    expect(coinsAfterPick({ bag: ['pemilik_koin'] })).toBe(base);
  });

  test('jimat menyala lebih dulu daripada equipment', () => {
    const state = tweak(start(), (draft) => {
      draft.hero.items = ['jimat_a'];
      draft.hero.equipment.accessory = 'pemilik_koin';
    });
    expect(activeItemIds(state.hero)).toEqual(['jimat_a', 'pemilik_koin']);
  });
});

describe('mendapat item: slot terbatas (#22)', () => {
  /** Hero memilih peti harta yang hanya berisi `itemId`. */
  const grant = (hero: Parameters<typeof enter>[2], itemId: string) => {
    const state = tweak(start(hero), (draft) => {
      draft.board.rows[0] = [`peti_${itemId}`, `peti_${itemId}`, `peti_${itemId}`];
    });
    return mustApply(state, { type: 'pickCard', column: 1 }, content);
  };

  test('senjata langsung dipasang kalau slotnya kosong', () => {
    const { state, events } = grant({}, 'tombak');
    expect(state.hero.equipment.weapon).toBe('tombak');
    expect(only(events, 'itemEquipped')).toEqual([
      { type: 'itemEquipped', itemId: 'tombak', slot: 'weapon' },
    ]);
  });

  test('senjata kedua masuk tas, tidak menggantikan yang terpasang', () => {
    const { state } = grant(
      { equipment: { weapon: 'pentungan', armor: null, accessory: null } },
      'tombak',
    );
    expect(state.hero.equipment.weapon).toBe('pentungan');
    expect(state.hero.bag).toEqual(['tombak']);
  });

  test('tas penuh: equipment baru terbuang', () => {
    const bag = Array.from({ length: BAG_LIMIT }, () => 'baju');
    const { state, events } = grant(
      { bag, equipment: { weapon: 'pentungan', armor: null, accessory: null } },
      'tombak',
    );
    expect(state.hero.bag).toEqual(bag);
    expect(only(events, 'itemDiscarded')).toEqual([{ type: 'itemDiscarded', itemId: 'tombak' }]);
  });

  test('jimat dibatasi RELIC_LIMIT; yang kelima terbuang', () => {
    const full = ['jimat_a', 'jimat_b', 'jimat_c', 'jimat_d'];
    expect(full).toHaveLength(RELIC_LIMIT);
    const { state, events } = grant({ items: full }, 'jimat_e');
    expect(state.hero.items).toEqual(full);
    expect(only(events, 'itemDiscarded')).toHaveLength(1);
    const room = grant({ items: full.slice(0, 3) }, 'jimat_e');
    expect(room.state.hero.items).toEqual([...full.slice(0, 3), 'jimat_e']);
  });

  test('item habis pakai dibatasi INVENTORY_LIMIT', () => {
    const full = Array.from({ length: INVENTORY_LIMIT }, () => 'ramuan_a');
    const { state, events } = grant({ consumables: full }, 'ramuan_a');
    expect(state.hero.consumables).toEqual(full);
    expect(only(events, 'itemDiscarded')).toHaveLength(1);
  });
});

describe('mengatur tas: pasang, lepas, buang (#22)', () => {
  test('memasang equipment dari tas menukar dengan yang terpasang', () => {
    const state = tweak(start(), (draft) => {
      draft.hero.equipment.weapon = 'pentungan';
      draft.hero.bag = ['tombak', 'baju'];
    });
    const result = mustApply(state, { type: 'equip', itemId: 'tombak' }, content);
    expect(result.state.hero.equipment.weapon).toBe('tombak');
    // Yang lama menempati bekas tempat yang baru.
    expect(result.state.hero.bag).toEqual(['pentungan', 'baju']);
    expect(types(result.events)).toEqual(['itemUnequipped', 'itemEquipped']);
  });

  test('memasang ke slot kosong tidak menambah isi tas', () => {
    const state = tweak(start(), (draft) => {
      draft.hero.bag = ['baju'];
    });
    const result = mustApply(state, { type: 'equip', itemId: 'baju' }, content);
    expect(result.state.hero.equipment.armor).toBe('baju');
    expect(result.state.hero.bag).toEqual([]);
  });

  test('melepas ke tas ditolak kalau tas penuh', () => {
    const state = tweak(start(), (draft) => {
      draft.hero.equipment.weapon = 'tombak';
      draft.hero.bag = Array.from({ length: BAG_LIMIT }, () => 'baju');
    });
    expect(code(state, { type: 'unequip', slot: 'weapon' })).toBe('bag_full');
  });

  test('melepas slot kosong atau slot yang tidak dikenal ditolak', () => {
    expect(code(start(), { type: 'unequip', slot: 'weapon' })).toBe('slot_empty');
    expect(code(start(), { type: 'unequip', slot: 'sepatu' as never })).toBe('invalid_slot');
  });

  test('memasang barang yang tidak ada di tas ditolak', () => {
    expect(code(start(), { type: 'equip', itemId: 'tombak' })).toBe('item_not_carried');
  });

  test('membuang dari tas, jimat, dan inventory; yang terpasang harus dilepas dulu', () => {
    const state = tweak(start(), (draft) => {
      draft.hero.bag = ['baju'];
      draft.hero.items = ['jimat_b'];
      draft.hero.consumables = ['ramuan_a', 'ramuan_a'];
      draft.hero.equipment.weapon = 'tombak';
    });
    const afterBag = mustApply(state, { type: 'discard', itemId: 'baju' }, content).state;
    expect(afterBag.hero.bag).toEqual([]);
    const afterRelic = mustApply(state, { type: 'discard', itemId: 'jimat_b' }, content).state;
    expect(afterRelic.hero.items).toEqual([]);
    const afterPotion = mustApply(state, { type: 'discard', itemId: 'ramuan_a' }, content);
    // Hanya satu ramuan yang dibuang.
    expect(afterPotion.state.hero.consumables).toEqual(['ramuan_a']);
    expect(only(afterPotion.events, 'itemRemoved')).toEqual([
      { type: 'itemRemoved', itemId: 'ramuan_a', reason: 'discard' },
    ]);
    expect(code(state, { type: 'discard', itemId: 'tombak' })).toBe('item_not_carried');
    expect(code(state, { type: 'discard', itemId: 'tidak_ada' })).toBe('item_not_carried');
  });

  test('tas tidak bisa diatur saat battle', () => {
    const state = tweak(enter(content, ['koin', 'm_alot', 'koin'], {}, 1).state, (draft) => {
      draft.hero.bag = ['tombak'];
    });
    expect(state.phase).toBe('battle');
    expect(code(state, { type: 'equip', itemId: 'tombak' })).toBe('in_battle');
    expect(code(state, { type: 'unequip', slot: 'weapon' })).toBe('in_battle');
    expect(code(state, { type: 'discard', itemId: 'tombak' })).toBe('in_battle');
  });

  test('action tas muncul di legalActions setelah memilih kartu, dan tidak mendahului pickCard', () => {
    const state = tweak(start(), (draft) => {
      draft.hero.bag = ['tombak'];
    });
    const legal = legalActions(state, content);
    expect(legal[0]?.type).toBe('pickCard');
    expect(legal).toContainEqual({ type: 'equip', itemId: 'tombak' });
    expect(legal).toContainEqual({ type: 'discard', itemId: 'tombak' });
    expect(legal.every((action) => checkAction(state, action, content) === null)).toBe(true);
  });
});

describe('item terkutuk (#22)', () => {
  test('tidak bisa dilepas atau dibuang, dan menahan penggantian slotnya', () => {
    const state = tweak(start(), (draft) => {
      draft.hero.equipment.accessory = 'belenggu';
      draft.hero.items = ['rantai'];
      draft.hero.bag = ['pemilik_koin'];
    });
    expect(code(state, { type: 'unequip', slot: 'accessory' })).toBe('cursed');
    expect(code(state, { type: 'discard', itemId: 'rantai' })).toBe('cursed');
    expect(code(state, { type: 'equip', itemId: 'pemilik_koin' })).toBe('cursed');
    const message = checkAction(state, { type: 'unequip', slot: 'accessory' }, content)?.message;
    expect(message).toContain('pedagang');
  });

  test('untungnya tetap berlaku selama terkutuk', () => {
    const state = tweak(start(), (draft) => {
      draft.hero.equipment.accessory = 'belenggu';
    });
    expect(heroStat(state.hero, content, 'strength')).toBe(3);
  });

  test('tidak ada action yang membuka kunci kutukan di luar toko', () => {
    const state = tweak(start(), (draft) => {
      draft.hero.equipment.accessory = 'belenggu';
    });
    const legal = legalActions(state, content).map((action) => action.type);
    expect(legal).not.toContain('unequip');
    expect(legal).not.toContain('buyUncurse');
  });
});

function types(events: readonly { type: string }[]) {
  return events.map((event) => event.type);
}
