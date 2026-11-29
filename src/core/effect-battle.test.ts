import { describe, expect, test } from 'bun:test';
import type { Action } from './actions';
import type { ItemDef } from './content';
import type { Rule } from './effects';
import { EFFECT_CHAIN_LIMIT } from './rules';
import { enter, makeContent, mon, mustApply, only, play, tweak, types } from './test-kit';

/** Item pasif yang hanya berisi aturan `rules`. */
const charm = (id: string, rules: readonly Rule[]): ItemDef => ({
  id,
  name: id,
  kind: 'accessory',
  rarity: 'common',
  price: 1,
  rules,
});

const content = makeContent({
  monsters: [mon('dummy', { maxHp: 300, attack: 1, coins: 0, xp: 0 })],
  items: [
    // Menyerang meracuni yang diserang.
    charm('belati_racun', [
      {
        on: 'attack',
        effects: [{ type: 'applyStatus', target: 'foe', status: 'racun', potency: 1, duration: 2 }],
      },
    ]),
    charm('pembuka', [{ on: 'battleStart', effects: [{ type: 'gainCoins', amount: 3 }] }]),
    charm('penutup', [{ on: 'battleEnd', effects: [{ type: 'heal', amount: 4 }] }]),
    charm('siaga', [{ on: 'turnStart', effects: [{ type: 'gainTempShield', amount: 2 }] }]),
    charm('pencatat_akhir', [{ on: 'turnEnd', effects: [{ type: 'gainCoins', amount: 1 }] }]),
    charm('penyembuh_luka', [{ on: 'damageTaken', effects: [{ type: 'heal', amount: 5 }] }]),
    charm('duri', [
      { on: 'damageTaken', effects: [{ type: 'damage', target: 'allFoes', amount: 2 }] },
    ]),
    charm('berantai', [
      // Tiap serangan menimbulkan serangan lagi: rantai tanpa ujung yang harus dipotong.
      {
        on: 'attack',
        effects: [{ type: 'damage', target: 'foe', amount: 1, attack: true }],
      },
    ]),
    charm('jimat_dadu', [
      { on: 'battleStart', effects: [{ type: 'heal', amount: { dice: '1d4', stat: 'wit' } }] },
    ]),
    charm('jimat_kuat', [
      { on: 'battleStart', effects: [{ type: 'modifyStat', stat: 'strength', delta: 2 }] },
    ]),
    charm('jimat_tipis', [
      { on: 'battleStart', effects: [{ type: 'modifyStat', stat: 'agility', delta: -5 }] },
    ]),
  ],
});

const solo = ['koin', 'm_dummy', 'koin'];
const hardy = { hp: 20, maxHp: 99 };
const attack = (target: number): Action => ({ type: 'attack', target });
const endTurn: Action = { type: 'endTurn' };

describe('efek bersasaran musuh dan trigger battle (#12, #14)', () => {
  test('saat menyerang: aturan item memasang status pada musuh yang diserang', () => {
    const { state } = enter(content, solo, { ...hardy, items: ['belati_racun'] });
    const { state: next, events } = mustApply(state, attack(1), content);
    expect(types(events)).toEqual([
      'diceRolled',
      'heroAttacked',
      'enemyDamaged',
      'ruleTriggered',
      'statusApplied',
    ]);
    expect(only(events, 'ruleTriggered')[0]).toEqual({
      type: 'ruleTriggered',
      sourceKind: 'item',
      sourceId: 'belati_racun',
      owner: { side: 'hero' },
      trigger: 'attack',
    });
    expect(only(events, 'statusApplied')[0]).toMatchObject({
      target: { side: 'enemy', slot: 1 },
      status: 'racun',
    });
    expect(next.battle?.enemies[0]?.statuses).toEqual([{ id: 'racun', potency: 1, duration: 2 }]);
  });

  test('saat battle mulai: aturan item menyala begitu battle dibuka', () => {
    const { state, events } = enter(content, solo, { ...hardy, items: ['pembuka'], coins: 0 });
    expect(only(events, 'ruleTriggered').map((event) => event.trigger)).toEqual(['battleStart']);
    expect(state.hero.coins).toBe(3);
  });

  test('saat battle selesai: menyala sesudah hadiah dan sebelum battle dilepas dan papan maju', () => {
    const { state } = enter(content, ['koin', 'm_tikus', 'koin'], {
      ...hardy,
      items: ['penutup'],
      hp: 10,
    });
    const nearlyDead = tweak(state, (draft) => {
      const enemy = draft.battle?.enemies[0];
      if (enemy) enemy.hp = 1;
    });
    const { events, state: won } = mustApply(nearlyDead, attack(1), content);
    expect(types(events)).toEqual([
      'diceRolled',
      'heroAttacked',
      'enemyDamaged',
      'enemyDefeated',
      'coinsGained',
      'xpGained',
      'ruleTriggered',
      'heroHealed',
      'battleEnded',
      'heroMoved',
      'boardAdvanced',
    ]);
    expect(won.hero.hp).toBe(14);
  });

  test('awal dan akhir giliran hero memicu aturan tiap giliran', () => {
    const { state } = enter(content, solo, {
      ...hardy,
      items: ['siaga', 'pencatat_akhir'],
      coins: 0,
    });
    // Giliran 1 sudah dimulai: Perisai sementara dari "awal giliran".
    expect(state.battle?.tempShield).toBe(2);
    const { state: next, events } = mustApply(state, endTurn, content);
    expect(
      only(events, 'ruleTriggered').map((event) => `${event.sourceId}:${event.trigger}`),
    ).toEqual(['pencatat_akhir:turnEnd', 'siaga:turnStart']);
    expect(next.hero.coins).toBe(1);
  });

  test('aturan hanya menyala untuk giliran pemiliknya: giliran musuh tidak memicu item hero', () => {
    const { state } = enter(content, solo, { ...hardy, items: ['pencatat_akhir'], coins: 0 });
    const { events } = mustApply(state, endTurn, content);
    // Satu "akhir giliran" milik hero; akhir giliran musuh tidak menyalakan item hero.
    expect(only(events, 'ruleTriggered')).toHaveLength(1);
  });

  test('saat kena damage dari musuh: duri membalas semua musuh yang hadir tiap kali dipukul', () => {
    const { state } = enter(content, ['m_dummy', 'm_dummy', 'm_dummy'], {
      ...hardy,
      items: ['duri'],
    });
    // Ronde 1: hanya musuh utama yang memukul, dan duri melukainya.
    const round2 = mustApply(state, endTurn, content).state;
    expect(round2.battle?.enemies.map((enemy) => enemy.hp)).toEqual([300, 298, 300]);
    // Ronde 2: tiga pukulan, tiap pukulan memicu duri yang melukai ketiga musuh 2 poin.
    const { state: next, events } = mustApply(round2, endTurn, content);
    expect(only(events, 'heroDamaged')).toHaveLength(3);
    expect(next.battle?.enemies.map((enemy) => enemy.hp)).toEqual([294, 292, 294]);
  });

  test('rantai serangan dibatasi dan dicatat, supaya tidak berputar tanpa henti', () => {
    const { state } = enter(content, solo, { ...hardy, items: ['berantai'] });
    const { events } = mustApply(state, attack(1), content);
    expect(only(events, 'chainLimitReached')).toEqual([
      { type: 'chainLimitReached', trigger: 'attack' },
    ]);
    // Satu serangan dari hero, lalu satu pukulan lagi di tiap lapis dari 0 sampai batasnya.
    expect(only(events, 'enemyDamaged')).toHaveLength(1 + EFFECT_CHAIN_LIMIT + 1);
  });

  test('aturan "saat menyerang" tidak berantai sia-sia kalau pukulan pertama menumbangkan sasaran', () => {
    const { state } = enter(content, solo, { ...hardy, items: ['berantai'] });
    const nearlyDead = tweak(state, (draft) => {
      const enemy = draft.battle?.enemies[0];
      if (enemy) enemy.hp = 1;
    });
    const { events } = mustApply(nearlyDead, attack(1), content);
    expect(only(events, 'enemyDefeated')).toHaveLength(1);
    expect(only(events, 'chainLimitReached')).toEqual([]);
    // Satu pukulan hero saja; aturan item tidak memukul musuh yang sudah tidak ada.
    expect(only(events, 'enemyDamaged')).toHaveLength(1);
  });

  test('jumlah efek dari dadu dan stat dicatat sebagai lemparan', () => {
    const { events, state } = enter(content, solo, { ...hardy, hp: 5, items: ['jimat_dadu'] });
    const [roll] = only(events, 'diceRolled');
    expect(roll).toMatchObject({ purpose: 'effect', dice: '1d4', modifier: 1 });
    expect(state.hero.hp).toBe(5 + (roll?.total ?? 0));
    expect(only(events, 'heroHealed')[0]?.amount).toBe(roll?.total);
  });

  test('mengubah stat hero: Kekuatan menambah damage, stat tidak turun di bawah 0', () => {
    const strong = enter(content, solo, { ...hardy, items: ['jimat_kuat'] });
    expect(strong.state.hero.stats.strength).toBe(4);
    expect(only(strong.events, 'statChanged')).toEqual([
      { type: 'statChanged', stat: 'strength', delta: 2, value: 4 },
    ]);
    expect(
      only(mustApply(strong.state, attack(1), content).events, 'diceRolled')[0]?.modifier,
    ).toBe(4);

    const thin = enter(content, solo, { ...hardy, items: ['jimat_tipis'] });
    expect(thin.state.hero.stats.agility).toBe(0);
    // Perubahan yang benar-benar terjadi hanya -1, dari 1 ke 0.
    expect(only(thin.events, 'statChanged')).toEqual([
      { type: 'statChanged', stat: 'agility', delta: -1, value: 0 },
    ]);
  });

  test('hero tumbang menghentikan semua aturan, juga di tengah battle', () => {
    const { state } = enter(content, ['koin', 'm_serigala', 'koin'], {
      hp: 4,
      maxHp: 30,
      items: ['penyembuh_luka'],
    });
    const lost = play(state, content, endTurn);
    // Serangan serigala (4) membunuh hero; "saat kena damage: pulih 5" tidak sempat menyelamatkannya.
    expect(lost.state).toMatchObject({ phase: 'ended', outcome: 'lost' });
    expect(lost.state.hero.hp).toBe(0);
    expect(only(lost.events, 'ruleTriggered')).toEqual([]);
    expect(only(lost.events, 'heroHealed')).toEqual([]);
  });

  test('Perisai membuat hero selamat, dan di situ aturan "saat kena damage" tetap menyala', () => {
    const { state } = enter(content, ['koin', 'm_serigala', 'koin'], {
      hp: 4,
      maxHp: 30,
      shield: 1,
      items: ['penyembuh_luka'],
    });
    const survived = play(state, content, endTurn);
    expect(survived.state.phase).toBe('battle');
    expect(only(survived.events, 'ruleTriggered')).toHaveLength(1);
    expect(survived.state.hero.hp).toBe(4 - 3 + 5);
  });
});
