import { describe, expect, test } from 'bun:test';
import type { Action, ActionErrorCode, GameEvent } from './actions';
import { HERO_REF, performSkillCheck } from './combat';
import { cloneAsDraft } from './draft';
import { applyAction, createGame, legalActions } from './engine';
import { createRng } from './rng';
import type { GameState } from './state';
import { fixture, stateWith } from './test-fixtures';
import { enter, makeContent, mon, mustApply, only, play, tweak, types } from './test-kit';

const attack = (target: number): Action => ({ type: 'attack', target });
const defend: Action = { type: 'defend' };
const endTurn: Action = { type: 'endTurn' };

const content = makeContent({
  monsters: [
    mon('dummy', { maxHp: 300, attack: 1, coins: 0, xp: 0 }),
    mon('rapuh', { maxHp: 1, attack: 1, coins: 4, xp: 6 }),
    mon('pemberi', {
      maxHp: 1,
      coins: 0,
      xp: 0,
      drops: [{ itemId: 'ramuan_botol', chance: 100 }],
    }),
    mon('pembenci', { maxHp: 1, coins: 0, xp: 0, drops: [{ itemId: 'ramuan_botol', chance: 50 }] }),
  ],
});

/** Baris terdepan dengan satu monster di tengah dan koin di tepi: battle satu lawan satu. */
const solo = (card: string) => ['koin', card, 'koin'];

function expectRejected(state: GameState, action: Action, code: ActionErrorCode) {
  const result = applyAction(state, action, content);
  expect(result.ok).toBe(false);
  if (result.ok) throw new Error('Action seharusnya ditolak');
  expect(result.error.code).toBe(code);
  return result.error;
}

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

describe('memulai battle (#14)', () => {
  test('memilih kartu monster membuka battle ronde 1 dengan 2 aksi dan musuh yang punya niat', () => {
    const { state, events } = enter(content, solo('m_serigala'));
    expect(state.phase).toBe('battle');
    expect(state.battle).toMatchObject({
      column: 1,
      round: 1,
      actionsLeft: 2,
      tempShield: 0,
      cooldowns: {},
      reinforcements: [],
    });
    expect(state.battle?.enemies).toEqual([
      {
        slot: 1,
        monsterId: 'serigala',
        hp: 9,
        maxHp: 9,
        shield: 0,
        statuses: [],
        intent: { kind: 'attack', damage: 4 },
        patternIndex: 0,
        step: 0,
      },
    ]);
    expect(types(events)).toEqual([
      'cardPicked',
      'battleStarted',
      'roundStarted',
      'intentChosen',
      'turnStarted',
    ]);
    expect(events[1]).toEqual({
      type: 'battleStarted',
      column: 1,
      enemies: [{ slot: 1, monsterId: 'serigala' }],
      reinforcements: [],
    });
  });

  test('HP, Perisai, dan koin hero tidak berubah, dan papan belum maju', () => {
    const before = stateWith({
      frontRow: solo('m_serigala'),
      hero: { hp: 17, shield: 3, coins: 9 },
    });
    const { state } = enter(content, solo('m_serigala'), { hp: 17, shield: 3, coins: 9 });
    expect(state.hero).toMatchObject({ hp: 17, shield: 3, coins: 9, column: 1 });
    expect(state.board).toEqual(before.board);
    expect(state.depth).toBe(0);
  });

  test('kartu monster di kolom tepi: hero baru pindah ke kolom itu setelah menang', () => {
    const { state } = enter(content, ['m_rapuh', 'koin', 'koin'], { column: 0 }, 0);
    const won = play(state, content, attack(0));
    expect(won.state.phase).toBe('exploring');
    expect(won.state.hero.column).toBe(0);
  });
});

describe('aksi Serang dan dadu (#13, #14)', () => {
  test('damage = dadu senjata 1d6 + Kekuatan, dan lemparannya tercatat sebagai event', () => {
    const { state } = enter(content, solo('m_dummy'));
    const { state: next, events } = mustApply(state, attack(1), content);

    const [roll] = only(events, 'diceRolled');
    expect(roll).toMatchObject({ purpose: 'attack', dice: '1d6', modifier: 2 });
    expect(roll?.rolls).toHaveLength(1);
    expect(roll?.total).toBe((roll?.rolls[0] ?? 0) + 2);
    expect(roll?.total).toBeGreaterThanOrEqual(3);
    expect(roll?.total).toBeLessThanOrEqual(8);

    expect(types(events)).toEqual(['diceRolled', 'heroAttacked', 'enemyDamaged']);
    const [hit] = only(events, 'enemyDamaged');
    expect(hit).toMatchObject({
      slot: 1,
      amount: roll?.total,
      absorbed: 0,
      hp: 300 - (roll?.total ?? 0),
    });
    expect(next.battle?.enemies[0]?.hp).toBe(300 - (roll?.total ?? 0));
    // Satu aksi terpakai dan giliran hero masih berlanjut.
    expect(next.battle?.actionsLeft).toBe(1);
    expect(next.battle?.round).toBe(1);
  });

  test('Kekuatan hero menambah damage, dan modifier tercatat di event', () => {
    for (const strength of [0, 2, 5]) {
      const { state } = enter(content, solo('m_dummy'), {
        stats: { strength, agility: 1, wit: 1, charisma: 1 },
      });
      const { events } = mustApply(state, attack(1), content);
      const [roll] = only(events, 'diceRolled');
      expect(roll?.modifier).toBe(strength);
      expect(only(events, 'enemyDamaged')[0]?.amount).toBe(Math.max(1, roll?.total ?? 0));
    }
  });

  test('tidak ada serangan yang meleset: damage minimal 1, juga saat dadu kecil dan hero Lemah', () => {
    const amounts = new Set<number>();
    for (let i = 0; i < 300; i++) {
      const { state } = enter(
        content,
        solo('m_dummy'),
        {
          stats: { strength: 0, agility: 0, wit: 0, charisma: 0 },
          statuses: [{ id: 'lemah', potency: 1, duration: 5 }],
        },
        1,
        `lemah-${i}`,
      );
      const { events } = mustApply(state, attack(1), content);
      const amount = only(events, 'enemyDamaged')[0]?.amount ?? 0;
      expect(amount).toBeGreaterThanOrEqual(1);
      amounts.add(amount);
    }
    // 1d6 yang dilemahkan: 1 -> 1 (dasar), 2 -> 1, 3 -> 1, 4 -> 2, 5 -> 2, 6 -> 3.
    expect([...amounts].sort()).toEqual([1, 2, 3]);
  });

  test('dua aksi menyelesaikan giliran hero: musuh bergerak lalu ronde 2 dimulai', () => {
    const { state } = enter(content, solo('m_dummy'));
    const first = mustApply(state, attack(1), content);
    expect(first.state.battle?.round).toBe(1);
    const second = mustApply(first.state, attack(1), content);

    expect(types(second.events)).toEqual([
      'diceRolled',
      'heroAttacked',
      'enemyDamaged',
      'turnEnded',
      'turnStarted',
      'enemyActed',
      'heroDamaged',
      'turnEnded',
      'intentChosen',
      'roundStarted',
      'turnStarted',
    ]);
    expect(second.state.battle).toMatchObject({ round: 2, actionsLeft: 2 });
    // Dummy menyerang dengan attack 1.
    expect(second.state.hero.hp).toBe(29);
  });

  test('akhiri giliran: sisa aksi hangus dan musuh langsung bergerak', () => {
    const { state } = enter(content, solo('m_dummy'));
    const { state: next, events } = mustApply(state, endTurn, content);
    expect(events.some((event) => event.type === 'enemyActed')).toBe(true);
    expect(next.battle).toMatchObject({ round: 2, actionsLeft: 2 });
    expect(next.hero.hp).toBe(29);
  });

  test('target yang bukan musuh ditolak', () => {
    const { state } = enter(content, solo('m_dummy'));
    for (const target of [0, 2, 3, -1, 1.5, Number.NaN, '1', null, undefined]) {
      const error = expectRejected(state, attack(target as number), 'invalid_target');
      expect(error.message).toContain('bukan musuh yang sedang bertarung');
    }
  });
});

describe('Bertahan dan Perisai sementara (#14)', () => {
  test('memberi Perisai sementara 2 + Kelincahan, dan memakai satu aksi', () => {
    const { state } = enter(content, solo('m_dummy'));
    const { state: next, events } = mustApply(state, defend, content);
    expect(types(events)).toEqual(['defended', 'tempShieldGained']);
    expect(events[1]).toEqual({ type: 'tempShieldGained', amount: 3, tempShield: 3 });
    expect(next.battle).toMatchObject({ tempShield: 3, actionsLeft: 1 });

    // Kelincahan menaikkannya, dan bertahan dua kali menumpuk.
    const agile = enter(content, solo('m_dummy'), {
      stats: { strength: 2, agility: 4, wit: 1, charisma: 1 },
    });
    const twice = play(agile.state, content, defend, defend);
    expect(only(twice.events, 'tempShieldGained').map((event) => event.amount)).toEqual([6, 6]);
  });

  test('menyerap damage musuh dan hilang di awal giliran hero berikutnya', () => {
    const { state } = enter(content, solo('m_serigala'));
    // Dua kali bertahan: Perisai sementara 6, serangan serigala 4 terserap seluruhnya.
    const { state: next, events } = play(state, content, defend, defend);
    const [hit] = only(events, 'heroDamaged');
    expect(hit).toEqual({
      type: 'heroDamaged',
      amount: 4,
      absorbed: 4,
      hp: 30,
      shield: 0,
      tempShield: 2,
    });
    expect(next.hero.hp).toBe(30);
    // Sisanya (2) hilang di awal giliran hero berikutnya, tercatat sebagai event.
    expect(only(events, 'tempShieldExpired')).toEqual([{ type: 'tempShieldExpired', amount: 2 }]);
    expect(next.battle?.tempShield).toBe(0);
  });

  test('urutan penyerapan: Perisai sementara, lalu Perisai, lalu HP', () => {
    const { state } = enter(content, solo('m_serigala'), { shield: 2 });
    // Perisai sementara 3 (satu kali bertahan) + Perisai 2, melawan serangan 4.
    const { events, state: next } = play(state, content, defend, endTurn);
    const [hit] = only(events, 'heroDamaged');
    expect(hit).toEqual({
      type: 'heroDamaged',
      amount: 4,
      absorbed: 4,
      hp: 30,
      shield: 1,
      tempShield: 0,
    });
    expect(next.hero).toMatchObject({ hp: 30, shield: 1 });

    // Tanpa bertahan, Perisai 2 menyerap 2 dan sisanya 2 mengenai HP.
    const bare = enter(content, solo('m_serigala'), { shield: 2 });
    const bareHit = only(play(bare.state, content, endTurn).events, 'heroDamaged')[0];
    expect(bareHit).toMatchObject({ amount: 4, absorbed: 2, hp: 28, shield: 0 });

    // Perisai sementara 3 habis, lalu 1 sisanya mengenai Perisai (kosong) dan HP.
    const thin = enter(content, solo('m_serigala'));
    const thinHit = only(play(thin.state, content, defend, endTurn).events, 'heroDamaged')[0];
    expect(thinHit).toMatchObject({ amount: 4, absorbed: 3, hp: 29, shield: 0, tempShield: 0 });
  });
});

describe('Item habis pakai (#14)', () => {
  const hero = { consumables: ['ramuan_botol'] };

  test('Ramuan memulihkan 8 HP, terpakai dari inventory, dan memakai satu aksi', () => {
    const { state } = enter(content, solo('m_dummy'), { ...hero, hp: 15 });
    const { state: next, events } = mustApply(
      state,
      { type: 'useItem', itemId: 'ramuan_botol' },
      content,
    );
    expect(types(events)).toEqual(['itemUsed', 'heroHealed']);
    expect(events[1]).toEqual({ type: 'heroHealed', amount: 8, hp: 23 });
    expect(next.hero).toMatchObject({ hp: 23, consumables: [] });
    expect(next.battle?.actionsLeft).toBe(1);
  });

  test('pemulihan dibatasi HP maksimum', () => {
    const { state } = enter(content, solo('m_dummy'), { ...hero, hp: 26 });
    const { events } = mustApply(state, { type: 'useItem', itemId: 'ramuan_botol' }, content);
    expect(only(events, 'heroHealed')[0]).toMatchObject({ amount: 4, hp: 30 });
  });

  test('hanya satu item yang terpakai walau ada dua yang sama', () => {
    const { state } = enter(content, solo('m_dummy'), {
      consumables: ['ramuan_botol', 'ramuan_botol'],
      hp: 5,
    });
    const { state: next } = mustApply(state, { type: 'useItem', itemId: 'ramuan_botol' }, content);
    expect(next.hero.consumables).toEqual(['ramuan_botol']);
  });

  test('item yang tidak dibawa ditolak', () => {
    const { state } = enter(content, solo('m_dummy'));
    const error = expectRejected(
      state,
      { type: 'useItem', itemId: 'ramuan_botol' },
      'item_not_owned',
    );
    expect(error.message).toContain('ramuan_botol');
    expectRejected(state, { type: 'useItem', itemId: 7 as unknown as string }, 'item_not_owned');
  });
});

describe('menang dan kalah (#14)', () => {
  test('menang: hadiah koin dan XP, battle selesai, hero pindah, papan maju', () => {
    const { state } = enter(content, solo('m_rapuh'), { coins: 5, xp: 2 });
    const { state: won, events } = mustApply(state, attack(1), content);

    expect(types(events)).toEqual([
      'diceRolled',
      'heroAttacked',
      'enemyDamaged',
      'enemyDefeated',
      'coinsGained',
      'xpGained',
      'battleEnded',
      'heroMoved',
      'boardAdvanced',
    ]);
    expect(events.find((event) => event.type === 'coinsGained')).toEqual({
      type: 'coinsGained',
      amount: 4,
      coins: 9,
    });
    expect(events.find((event) => event.type === 'xpGained')).toEqual({
      type: 'xpGained',
      amount: 6,
      xp: 8,
    });
    expect(events.find((event) => event.type === 'battleEnded')).toEqual({
      type: 'battleEnded',
      outcome: 'won',
    });

    expect(won.phase).toBe('exploring');
    expect(won.battle).toBeNull();
    expect(won.hero).toMatchObject({ coins: 9, xp: 8, column: 1 });
    expect(won.depth).toBe(1);
    expect(won.stats).toEqual({ cardsTaken: 1, monstersDefeated: 1 });
    expect(won.board.rows).toHaveLength(3);
    expect(won.board.rows[0]).not.toContain('m_rapuh');
  });

  test('menang melawan monster biasa lewat action saja, tanpa UI', () => {
    for (let i = 0; i < 50; i++) {
      let { state } = enter(content, solo('m_tikus'), {}, 1, `menang-${i}`);
      for (let step = 0; state.phase === 'battle' && step < 50; step++) {
        state = mustApply(state, attack(1), content).state;
      }
      expect(state.phase).toBe('exploring');
      expect(state.battle).toBeNull();
      expect(state.stats.monstersDefeated).toBe(1);
      expect(state.hero.coins).toBe(2);
      expect(state.hero.xp).toBe(3);
    }
  });

  test('kalah: HP 0 mengakhiri run, battle hilang, dan papan tidak bergerak', () => {
    const { state } = enter(content, solo('m_serigala'), { hp: 4 });
    const { state: lost, events } = mustApply(state, endTurn, content);

    expect(lost.hero.hp).toBe(0);
    expect(lost.phase).toBe('ended');
    expect(lost.outcome).toBe('lost');
    expect(lost.battle).toBeNull();
    expect(lost.depth).toBe(0);
    expect(lost.hero.column).toBe(1);
    expect(types(events)).toEqual([
      'turnEnded',
      'turnStarted',
      'enemyActed',
      'heroDamaged',
      'battleEnded',
      'runEnded',
    ]);
    expect(events.at(-2)).toEqual({ type: 'battleEnded', outcome: 'lost' });
    expect(events.at(-1)).toEqual({ type: 'runEnded', outcome: 'lost' });
    // Run sudah berakhir: tidak ada action lagi.
    expectRejected(lost, attack(1), 'run_ended');
  });

  test('Perisai bisa menyelamatkan hero dari serangan yang mematikan', () => {
    const { state } = enter(content, solo('m_serigala'), { hp: 1, shield: 4 });
    const { state: next } = mustApply(state, endTurn, content);
    expect(next.hero).toMatchObject({ hp: 1, shield: 0 });
    expect(next.phase).toBe('battle');
  });

  test('boss: menang memenangkan run, kalah mengakhiri run', () => {
    const bossRow = { rows: [[null, 'm_boneka', null]], deck: [] };
    const fighting = mustApply(stateWith(bossRow), { type: 'pickCard', column: 1 }, content).state;
    expect(fighting.phase).toBe('battle');
    const won = play(fighting, content, attack(1));
    expect(won.state).toMatchObject({ phase: 'ended', outcome: 'won', battle: null });
    expect(won.state.board.rows).toEqual([]);
    expect(types(won.events)).toEqual([
      'diceRolled',
      'heroAttacked',
      'enemyDamaged',
      'enemyDefeated',
      'coinsGained',
      'xpGained',
      'battleEnded',
      'heroMoved',
      'boardAdvanced',
      'runEnded',
    ]);

    const raja = mustApply(
      stateWith({ rows: [[null, 'm_raja', null]], deck: [], hero: { hp: 9 } }),
      { type: 'pickCard', column: 1 },
      content,
    ).state;
    const lost = mustApply(raja, endTurn, content).state;
    expect(lost).toMatchObject({ phase: 'ended', outcome: 'lost' });
  });

  test('HP hero di state selalu sama dengan HP terakhir yang diberitakan event', () => {
    for (let i = 0; i < 40; i++) {
      let { state } = enter(
        content,
        solo('m_serigala'),
        { consumables: ['ramuan_botol'], hp: 12 },
        1,
        `hp-${i}`,
      );
      let reported = 12;
      for (let step = 0; state.phase === 'battle' && step < 80; step++) {
        const legal = legalActions(state, content);
        const result = mustApply(state, legal[step % legal.length] as Action, content);
        for (const event of result.events) {
          if (event.type === 'heroDamaged' || event.type === 'heroHealed') reported = event.hp;
        }
        state = result.state;
        expect(state.hero.hp).toBe(reported);
      }
    }
  });

  test('HP dan Perisai terbawa keluar battle', () => {
    const { state } = enter(content, solo('m_rapuh'), { hp: 17, shield: 5 });
    const { state: won } = mustApply(state, attack(1), content);
    expect(won.hero).toMatchObject({ hp: 17, shield: 5 });

    // Rapuh tidak sempat menyerang; dengan musuh yang membalas, Perisai yang tersisa ikut terbawa.
    const fight = enter(content, solo('m_serigala'), { hp: 20, shield: 6 });
    const hit = play(fight.state, content, endTurn);
    expect(hit.state.hero).toMatchObject({ hp: 20, shield: 2 });
  });

  test('Perisai sementara dan status hilang saat battle selesai', () => {
    const { state } = enter(content, solo('m_rapuh'), {
      statuses: [
        { id: 'lemah', potency: 1, duration: 4 },
        { id: 'racun', potency: 2, duration: 4 },
      ],
    });
    const prepared = play(state, content, defend);
    expect(prepared.state.battle?.tempShield).toBe(3);

    const { state: won, events } = mustApply(prepared.state, attack(1), content);
    expect(won.battle).toBeNull();
    expect(won.hero.statuses).toEqual([]);
    expect(only(events, 'statusRemoved')).toEqual([
      { type: 'statusRemoved', target: HERO_REF, status: 'lemah', reason: 'battleEnd' },
      { type: 'statusRemoved', target: HERO_REF, status: 'racun', reason: 'battleEnd' },
    ]);
  });
});

describe('hadiah dan drop (#14)', () => {
  test('drop berpeluang 100 persen selalu jatuh ke inventory, di seed mana pun', () => {
    for (let i = 0; i < 600; i++) {
      const { state } = enter(content, solo('m_pemberi'), {}, 1, `pasti-${i}`);
      const { state: won, events } = mustApply(state, attack(1), content);
      expect(won.hero.consumables).toEqual(['ramuan_botol']);
      expect(only(events, 'itemGained')).toEqual([{ type: 'itemGained', itemId: 'ramuan_botol' }]);
    }
  });

  test('inventory penuh: drop terbuang dan tercatat', () => {
    const full = ['ramuan_botol', 'ramuan_botol', 'ramuan_botol'];
    const { state } = enter(content, solo('m_pemberi'), { consumables: full });
    const { state: won, events } = mustApply(state, attack(1), content);
    expect(won.hero.consumables).toEqual(full);
    expect(only(events, 'itemDiscarded')).toEqual([
      { type: 'itemDiscarded', itemId: 'ramuan_botol' },
    ]);
  });

  test('peluang drop 50 persen jatuh sekitar separuh dari seed yang berbeda, dan sama untuk seed yang sama', () => {
    const drops = (seed: string) => {
      const { state } = enter(content, solo('m_pembenci'), {}, 1, seed);
      return mustApply(state, attack(1), content).state.hero.consumables.length;
    };
    let dropped = 0;
    const runs = 600;
    for (let i = 0; i < runs; i++) dropped += drops(`drop-${i}`);
    expect(dropped / runs).toBeGreaterThan(0.4);
    expect(dropped / runs).toBeLessThan(0.6);
    expect(drops('drop-7')).toBe(drops('drop-7'));
  });

  test('elite memberi hadiah lebih besar dari monster biasa', () => {
    const reward = (card: string) => {
      const { state } = enter(content, solo(card));
      let current = state;
      for (let i = 0; current.phase === 'battle' && i < 100; i++) {
        current = mustApply(current, attack(1), content).state;
      }
      return current.hero;
    };
    expect(reward('m_beruang')).toMatchObject({ coins: 8, xp: 12 });
    expect(reward('m_tikus')).toMatchObject({ coins: 2, xp: 3 });
  });
});

describe('legalActions saat battle', () => {
  test('mendaftar Serang tiap musuh, Bertahan, item, dan Akhiri giliran; semuanya diterima', () => {
    const { state } = enter(content, solo('m_dummy'), {
      consumables: ['ramuan_botol', 'ramuan_botol'],
    });
    const actions = legalActions(state, content);
    expect(actions).toEqual([
      attack(1),
      defend,
      { type: 'useItem', itemId: 'ramuan_botol' },
      endTurn,
    ]);
    for (const action of actions) expect(applyAction(state, action, content).ok).toBe(true);
  });

  test('di setiap langkah sebuah battle penuh, semua action yang didaftar diterima', () => {
    let { state } = enter(
      content,
      solo('m_serigala'),
      { consumables: ['ramuan_botol'] },
      1,
      'penuh',
    );
    for (let step = 0; state.phase === 'battle' && step < 80; step++) {
      const legal = legalActions(state, content);
      expect(legal.length).toBeGreaterThan(0);
      for (const action of legal) expect(applyAction(state, action, content).ok).toBe(true);
      state = mustApply(state, legal[step % legal.length] as Action, content).state;
    }
  });
});

describe('state battle', () => {
  test('selalu sama dengan bentuk JSON-nya, dan bisa dilanjutkan dari hasil JSON', () => {
    let { state } = enter(content, ['m_tikus', 'm_serigala', 'm_tikus'], {}, 1, 'json');
    for (let step = 0; state.phase === 'battle' && step < 60; step++) {
      const legal = legalActions(state, content);
      const action = legal[step % legal.length] as Action;
      const direct = mustApply(state, action, content);
      const revived = mustApply(JSON.parse(JSON.stringify(state)) as GameState, action, content);
      expect(revived.state).toStrictEqual(direct.state);
      expect(revived.events).toStrictEqual(direct.events);
      expect(JSON.parse(JSON.stringify(direct.state))).toStrictEqual(direct.state);
      state = direct.state;
    }
    expect(state.phase).not.toBe('battle');
  });

  test('applyAction tidak mengubah state masukan', () => {
    const { state } = enter(content, ['m_tikus', 'm_serigala', 'm_tikus'], {
      consumables: ['ramuan_botol'],
    });
    const frozen = deepFreeze(cloneAsDraft(state)) as GameState;
    const before = JSON.stringify(frozen);
    for (const action of legalActions(frozen, content)) {
      applyAction(frozen, action, content);
    }
    expect(JSON.stringify(frozen)).toBe(before);
  });

  test('seed dan urutan action yang sama menghasilkan battle yang identik', () => {
    const fight = (seed: string) => {
      let { state } = enter(content, ['m_tikus', 'm_serigala', 'm_tikus'], {}, 1, seed);
      const log: GameEvent[] = [];
      for (let step = 0; state.phase === 'battle' && step < 60; step++) {
        const legal = legalActions(state, content);
        const result = mustApply(state, legal[step % legal.length] as Action, content);
        state = result.state;
        log.push(...result.events);
      }
      return { state, log };
    };
    expect(fight('identik')).toStrictEqual(fight('identik'));
    expect(fight('identik').log).not.toStrictEqual(fight('lain').log);
  });
});

describe('stat hero (#13)', () => {
  test('hero baru membawa stat dasar, dan bekal awal bisa menggantinya sebagian', () => {
    const base = createGame({ seed: 's', regionId: 'hutan' }, fixture);
    expect(base.hero.stats).toEqual({ strength: 2, agility: 1, wit: 1, charisma: 1 });

    const custom = createGame(
      { seed: 's', regionId: 'hutan', hero: { stats: { strength: 3, charisma: 0 }, maxHp: 40 } },
      fixture,
    );
    expect(custom.hero.stats).toEqual({ strength: 3, agility: 1, wit: 1, charisma: 0 });
    expect(custom.hero).toMatchObject({ hp: 40, maxHp: 40 });
  });

  test('bekal awal yang tidak sah ditolak dengan pesan yang jelas', () => {
    const make = (hero: Parameters<typeof createGame>[0]['hero']) => () =>
      createGame({ seed: 's', regionId: 'hutan', hero }, fixture);
    expect(make({ consumables: ['tak_ada'] })).toThrow('Konten tidak ditemukan: item "tak_ada"');
    expect(make({ skills: ['tak_ada'] })).toThrow('Konten tidak ditemukan: skill "tak_ada"');
    expect(make({ consumables: Array(4).fill('ramuan_botol') })).toThrow(
      'tidak boleh membawa lebih dari 3',
    );
  });

  test('skill check: 1d20 + stat melawan DC, berhasil kalau sama atau lebih', () => {
    const results = new Map<string, { total: number; success: boolean }>();
    for (let i = 0; i < 400; i++) {
      const draft = tweak(stateWith({}), (state) => {
        state.rng = cloneAsDraft(createRng(`cek-${i}`));
        state.hero.stats.charisma = 3;
      });
      const events: GameEvent[] = [];
      const success = performSkillCheck(draft as never, content, 'charisma', 12, events);
      expect(types(events)).toEqual(['diceRolled', 'skillCheckResolved']);
      const [roll] = only(events, 'diceRolled');
      const [resolved] = only(events, 'skillCheckResolved');
      expect(roll).toMatchObject({ purpose: 'skillCheck', dice: '1d20', modifier: 3 });
      expect(roll?.rolls).toHaveLength(1);
      expect(roll?.total).toBe((roll?.rolls[0] ?? 0) + 3);
      expect(resolved).toEqual({
        type: 'skillCheckResolved',
        stat: 'charisma',
        dc: 12,
        total: roll?.total ?? 0,
        success,
      });
      expect(success).toBe((roll?.total ?? 0) >= 12);
      results.set(`${roll?.rolls[0]}`, { total: roll?.total ?? 0, success });
    }
    // Angka d20 yang paling kecil sampai terbesar semuanya muncul, dan batas DC terlihat di tengahnya.
    expect(results.get('9')).toEqual({ total: 12, success: true });
    expect(results.get('8')).toEqual({ total: 11, success: false });
  });
});
