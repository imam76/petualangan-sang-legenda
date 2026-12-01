import { describe, expect, test } from 'bun:test';
import type { ItemDef } from './content';
import { checkAction, legalActions } from './engine';
import { activeItemIds, heroSkills, heroStat, weaponDiceOf } from './hero';
import { BAG_LIMIT, INVENTORY_LIMIT, RELIC_LIMIT } from './rules';
import { enter, makeContent, mon, mustApply, NO_GEAR, only, tweak } from './test-kit';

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
  item('gulungan_perisai', 'consumable', { use: [{ type: 'gainTempShield', amount: 6 }] }),
  item('pemilik_koin', 'accessory', { rules: [coinBonus] }),
  item('belenggu', 'accessory', { cursed: true, bonuses: { strength: 1 } }),
  item('kapak', 'weapon', { weaponDice: '2d4', twoHanded: true }),
  item('tameng', 'shield', {
    rules: [{ on: 'defend', effects: [{ type: 'gainTempShield', amount: 2 }] }],
  }),
  item('topi', 'helmet', { immuneTo: ['lemah'] }),
  item('rantai', 'relic', { cursed: true, bonuses: { agility: 1 } }),
];

const content = makeContent({
  monsters: [
    mon('kecil', { maxHp: 1, xp: 0, coins: 0 }),
    mon('alot', { maxHp: 200, attack: 1 }),
    mon('pelemah', {
      maxHp: 200,
      patterns: [{ sequence: [{ kind: 'applyStatus', status: 'lemah', duration: 2 }] }],
    }),
  ],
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
  const empty = NO_GEAR;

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
      draft.hero.equipment.accessory1 = 'cincin';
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
    expect(coinsAfterPick({ equipment: { ...NO_GEAR, accessory1: 'pemilik_koin' } })).toBe(
      base + 5,
    );
    expect(coinsAfterPick({ bag: ['pemilik_koin'] })).toBe(base);
  });

  test('jimat menyala lebih dulu daripada equipment', () => {
    const state = tweak(start(), (draft) => {
      draft.hero.items = ['jimat_a'];
      draft.hero.equipment.accessory1 = 'pemilik_koin';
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

  test('aksesori mengisi dua slot; berikutnya masuk tas dan bisa menggantikan slot pilihan', () => {
    const second = grant({ equipment: { ...NO_GEAR, accessory1: 'cincin' } }, 'pemilik_koin').state;
    expect(second.hero.equipment.accessory2).toBe('pemilik_koin');
    const third = grant({ equipment: second.hero.equipment }, 'cincin').state;
    expect(third.hero.bag).toEqual(['cincin']);
    const swapped = mustApply(
      third,
      { type: 'equip', itemId: 'cincin', slot: 'accessory2' },
      content,
    ).state;
    expect(swapped.hero.equipment.accessory2).toBe('cincin');
    expect(swapped.hero.bag).toEqual(['pemilik_koin']);
  });

  test('senjata kedua masuk tas, tidak menggantikan yang terpasang', () => {
    const { state } = grant({ equipment: { ...NO_GEAR, weapon: 'pentungan' } }, 'tombak');
    expect(state.hero.equipment.weapon).toBe('pentungan');
    expect(state.hero.bag).toEqual(['tombak']);
  });

  test('tas penuh: equipment baru terbuang', () => {
    const bag = Array.from({ length: BAG_LIMIT }, () => 'baju');
    const { state, events } = grant(
      { bag, equipment: { ...NO_GEAR, weapon: 'pentungan' } },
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

  test('item habis pakai bisa dipakai dari tas di luar battle, tanpa menggeser papan', () => {
    const state = tweak(start(), (draft) => {
      draft.hero.hp = 10;
      draft.hero.consumables = ['ramuan_a', 'ramuan_a'];
    });
    expect(legalActions(state, content)).toContainEqual({ type: 'useItem', itemId: 'ramuan_a' });
    const result = mustApply(state, { type: 'useItem', itemId: 'ramuan_a' }, content);
    expect(result.state.hero.hp).toBe(13);
    expect(result.state.hero.consumables).toEqual(['ramuan_a']);
    expect(result.state.depth).toBe(state.depth);
    expect(types(result.events)).toEqual(['itemUsed', 'heroHealed']);
  });

  test('di luar battle, item yang tidak berguna atau hanya untuk battle ditolak', () => {
    const state = tweak(start(), (draft) => {
      draft.hero.consumables = ['ramuan_a', 'gulungan_perisai'];
    });
    expect(state.hero.hp).toBe(state.hero.maxHp);
    expect(code(state, { type: 'useItem', itemId: 'ramuan_a' })).toBe('hp_full');
    // Perisai sementara di luar battle akan menjadi Perisai tetap.
    expect(code(state, { type: 'useItem', itemId: 'gulungan_perisai' })).toBe('not_in_battle');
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
    expect(legal).toContainEqual({ type: 'equip', itemId: 'tombak', slot: 'weapon' });
    expect(legal).toContainEqual({ type: 'discard', itemId: 'tombak' });
    expect(legal.every((action) => checkAction(state, action, content) === null)).toBe(true);
  });
});

describe('tujuh slot perlengkapan', () => {
  test('senjata dua tangan dan tameng saling menurunkan yang lain ke tas', () => {
    const state = tweak(start(), (draft) => {
      draft.hero.equipment.weapon = 'tombak';
      draft.hero.equipment.offhand = 'tameng';
      draft.hero.bag = ['kapak'];
    });
    const twoHands = mustApply(state, { type: 'equip', itemId: 'kapak' }, content);
    expect(twoHands.state.hero.equipment).toMatchObject({ weapon: 'kapak', offhand: null });
    expect(twoHands.state.hero.bag).toEqual(['tombak', 'tameng']);
    const shield = mustApply(twoHands.state, { type: 'equip', itemId: 'tameng' }, content).state;
    expect(shield.hero.equipment).toMatchObject({ weapon: null, offhand: 'tameng' });
    expect(shield.hero.bag).toEqual(['tombak', 'kapak']);
    // Tas yang tidak muat untuk barang yang turun menolak pemasangan.
    const full = tweak(state, (draft) => {
      draft.hero.bag = ['kapak', ...Array.from({ length: BAG_LIMIT - 1 }, () => 'baju')];
    });
    expect(code(full, { type: 'equip', itemId: 'kapak' })).toBe('bag_full');
  });

  test('tameng menyala saat Bertahan, dan helm membuat hero kebal Lemah', () => {
    const fight = (equipment: Partial<typeof NO_GEAR>) =>
      enter(content, ['koin', 'm_pelemah', 'koin'], { equipment: { ...NO_GEAR, ...equipment } })
        .state;
    const bare = mustApply(fight({}), { type: 'defend' }, content).state;
    const shielded = mustApply(fight({ offhand: 'tameng' }), { type: 'defend' }, content).state;
    expect((shielded.battle?.tempShield ?? 0) - (bare.battle?.tempShield ?? 0)).toBe(2);

    const weakened = mustApply(fight({}), { type: 'endTurn' }, content).state;
    expect(weakened.hero.statuses.map((status) => status.id)).toContain('lemah');
    const helmed = mustApply(fight({ head: 'topi' }), { type: 'endTurn' }, content);
    expect(helmed.state.hero.statuses.map((status) => status.id)).not.toContain('lemah');
    expect(types(helmed.events)).toContain('statusResisted');
  });
});

describe('item terkutuk (#22)', () => {
  test('tidak bisa dilepas atau dibuang, dan menahan penggantian slotnya', () => {
    const state = tweak(start(), (draft) => {
      draft.hero.equipment.accessory1 = 'belenggu';
      draft.hero.items = ['rantai'];
      draft.hero.bag = ['pemilik_koin'];
    });
    expect(code(state, { type: 'unequip', slot: 'accessory1' })).toBe('cursed');
    expect(code(state, { type: 'discard', itemId: 'rantai' })).toBe('cursed');
    expect(code(state, { type: 'equip', itemId: 'pemilik_koin', slot: 'accessory1' })).toBe(
      'cursed',
    );
    const message = checkAction(state, { type: 'unequip', slot: 'accessory1' }, content)?.message;
    expect(message).toContain('pedagang');
  });

  test('untungnya tetap berlaku selama terkutuk', () => {
    const state = tweak(start(), (draft) => {
      draft.hero.equipment.accessory1 = 'belenggu';
    });
    expect(heroStat(state.hero, content, 'strength')).toBe(3);
  });

  test('tidak ada action yang membuka kunci kutukan di luar toko', () => {
    const state = tweak(start(), (draft) => {
      draft.hero.equipment.accessory1 = 'belenggu';
    });
    const legal = legalActions(state, content).map((action) => action.type);
    expect(legal).not.toContain('unequip');
    expect(legal).not.toContain('buyUncurse');
  });
});

function types(events: readonly { type: string }[]) {
  return events.map((event) => event.type);
}
