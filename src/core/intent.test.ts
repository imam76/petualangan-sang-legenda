import { describe, expect, test } from 'bun:test';
import type { Action, GameEvent } from './actions';
import type { IntentDef, MonsterDef, PatternDef } from './content';
import { legalActions } from './engine';
import { intentDamage } from './intent';
import type { EnemyState, GameState, Intent } from './state';
import { enter, makeContent, mon, mustApply, only, play, tweak, types } from './test-kit';

/** Monster berdarah banyak dengan pola `patterns`, supaya battle bisa berlangsung lama tanpa selesai. */
const tough = (id: string, patterns: readonly PatternDef[], over: Partial<MonsterDef> = {}) =>
  mon(id, { maxHp: 500, attack: 1, patterns, ...over });

const seq = (...steps: IntentDef[]): PatternDef => ({ sequence: steps });

const content = makeContent({
  monsters: [
    tough('urut', [
      seq(
        { kind: 'attack', damage: 1 },
        { kind: 'defend', shield: 2 },
        { kind: 'attack', damage: 3 },
      ),
    ]),
    tough('acak', [
      {
        weighted: [
          { intent: { kind: 'attack', damage: 2 }, weight: 3 },
          { intent: { kind: 'defend', shield: 2 }, weight: 1 },
        ],
      },
    ]),
    tough(
      'berubah',
      [
        { when: { hpBelowPercent: 50 }, sequence: [{ kind: 'attack', damage: 9 }] },
        seq({ kind: 'attack', damage: 1 }, { kind: 'defend', shield: 1 }),
      ],
      { maxHp: 20 },
    ),
    tough('telat', [
      { when: { fromRound: 3 }, sequence: [{ kind: 'attack', damage: 7 }] },
      seq({ kind: 'attack', damage: 1 }),
    ]),
    tough('pembom', [seq({ kind: 'heavyAttack', damage: 10 }, { kind: 'attack', damage: 1 })]),
    tough('pembela', [seq({ kind: 'defend', shield: 5 }, { kind: 'attack', damage: 1 })]),
    tough('peracun', [
      seq(
        { kind: 'applyStatus', status: 'racun', potency: 2, duration: 3 },
        { kind: 'attack', damage: 1 },
      ),
    ]),
    tough('pemanggil', [
      seq({ kind: 'summon', monsterId: 'tikus' }, { kind: 'attack', damage: 1 }),
    ]),
    tough('pelemah', [
      seq({ kind: 'applyStatus', status: 'rentan', duration: 3 }, { kind: 'attack', damage: 4 }),
    ]),
  ],
});

/** Hero yang tidak mungkin mati selama test. */
const hardy = { hp: 99, maxHp: 99 };
/** Satu monster di tengah; `card` boleh id kartu (`m_serigala`) atau id monster uji (`urut`). */
const solo = (card: string) => ['koin', card.startsWith('m_') ? card : `m_${card}`, 'koin'];
const attack = (target: number): Action => ({ type: 'attack', target });
const endTurn: Action = { type: 'endTurn' };

const intentsOf = (events: readonly GameEvent[], slot = 1): Intent[] =>
  only(events, 'intentChosen')
    .filter((event) => event.slot === slot)
    .map((event) => event.intent);

/** Akhiri giliran `turns` kali dan kumpulkan semua niat yang ditetapkan untuk `slot`, termasuk yang pertama. */
function intentsOver(card: string, turns: number, seed = 'niat') {
  const first = enter(content, solo(card), hardy, 1, seed);
  let state = first.state;
  const events: GameEvent[] = [...first.events];
  for (let i = 0; i < turns; i++) {
    const result = mustApply(state, endTurn, content);
    state = result.state;
    events.push(...result.events);
  }
  return { state, events, intents: intentsOf(events) };
}

describe('niat musuh (#15)', () => {
  test('niat pertama sudah ada begitu battle dimulai dan sama dengan yang tersimpan di state', () => {
    const { state, events } = enter(content, solo('m_serigala'));
    expect(intentsOf(events)).toEqual([{ kind: 'attack', damage: 4 }]);
    expect(state.battle?.enemies[0]?.intent).toEqual({ kind: 'attack', damage: 4 });
  });

  test('urutan tetap: dijalankan berurutan dan berulang dari awal', () => {
    const { intents } = intentsOver('urut', 6);
    expect(
      intents.map(
        (intent) =>
          `${intent.kind}${'damage' in intent ? intent.damage : 'shield' in intent ? intent.shield : ''}`,
      ),
    ).toEqual(['attack1', 'defend2', 'attack3', 'attack1', 'defend2', 'attack3', 'attack1']);
  });

  test('pilihan berbobot: perbandingannya mengikuti bobot dan hasilnya tetap per seed', () => {
    const firstIntent = (seed: string) => {
      const { events } = enter(content, solo('m_acak'), hardy, 1, seed);
      return intentsOf(events)[0];
    };
    let attacks = 0;
    const runs = 800;
    for (let i = 0; i < runs; i++) if (firstIntent(`bobot-${i}`)?.kind === 'attack') attacks += 1;
    expect(attacks / runs).toBeGreaterThan(0.69);
    expect(attacks / runs).toBeLessThan(0.81);
    expect(firstIntent('bobot-9')).toEqual(firstIntent('bobot-9'));
  });

  test('syarat HP: pola khusus dipakai begitu HP di bawah batas, dan pola dimulai dari awal', () => {
    const { state } = enter(content, solo('m_berubah'), hardy);
    expect(state.battle?.enemies[0]).toMatchObject({
      patternIndex: 1,
      intent: { kind: 'attack', damage: 1 },
    });

    // HP 10 dari 20 tepat 50 persen: belum di bawah batas.
    const half = tweak(state, (draft) => {
      const enemy = draft.battle?.enemies[0];
      if (enemy) enemy.hp = 10;
    });
    const stillNormal = mustApply(half, endTurn, content);
    expect(intentsOf(stillNormal.events)).toEqual([{ kind: 'defend', shield: 1 }]);

    // HP 9 (45 persen): pola amukan, langkah pertamanya.
    const hurt = tweak(state, (draft) => {
      const enemy = draft.battle?.enemies[0];
      if (enemy) enemy.hp = 9;
    });
    const enraged = mustApply(hurt, endTurn, content);
    expect(intentsOf(enraged.events)).toEqual([{ kind: 'attack', damage: 9 }]);
    expect(enraged.state.battle?.enemies[0]).toMatchObject({ patternIndex: 0 });
  });

  test('syarat ronde dihitung terhadap ronde saat niat dijalankan', () => {
    const { intents, events } = intentsOver('telat', 4);
    // Ronde 1 dan 2 menyerang 1; niat untuk ronde 3 dan seterusnya sudah serangan 7.
    expect(intents.map((intent) => ('damage' in intent ? intent.damage : 0))).toEqual([
      1, 1, 7, 7, 7,
    ]);
    // Dan memang serangan 7 itulah yang dijalankan di ronde 3.
    const hits = only(events, 'heroDamaged').map((event) => event.amount);
    expect(hits).toEqual([1, 1, 7, 7]);
  });

  test('serang berat didahului satu giliran ancang-ancang yang terlihat', () => {
    const { state, events } = enter(content, solo('m_pembom'), hardy);
    // Niat pertama: ancang-ancang, lengkap dengan angka serangan beratnya.
    expect(state.battle?.enemies[0]?.intent).toEqual({ kind: 'windup', damage: 10 });

    // Giliran musuh pertama: hanya berancang-ancang, hero tidak terluka.
    const first = mustApply(state, endTurn, content);
    expect(only(first.events, 'enemyActed')[0]?.intent).toEqual({ kind: 'windup', damage: 10 });
    expect(only(first.events, 'heroDamaged')).toEqual([]);
    expect(first.state.hero.hp).toBe(99);
    expect(first.state.battle?.enemies[0]?.intent).toEqual({ kind: 'heavyAttack', damage: 10 });

    // Giliran berikutnya: serang berat 10, lalu pola berlanjut.
    const second = mustApply(first.state, endTurn, content);
    expect(only(second.events, 'enemyActed')[0]?.intent).toEqual({
      kind: 'heavyAttack',
      damage: 10,
    });
    expect(only(second.events, 'heroDamaged')[0]).toMatchObject({ amount: 10, hp: 89 });
    expect(second.state.battle?.enemies[0]?.intent).toEqual({ kind: 'attack', damage: 1 });
    expect(events.length).toBeGreaterThan(0);
  });

  test('bertahan: musuh mendapat Perisai yang menyerap serangan hero, lalu hilang di giliran musuh berikutnya', () => {
    const { state } = enter(content, solo('m_pembela'), hardy);
    expect(state.battle?.enemies[0]?.intent).toEqual({ kind: 'defend', shield: 5 });

    const guarded = mustApply(state, endTurn, content);
    expect(only(guarded.events, 'enemyShieldGained')).toEqual([
      { type: 'enemyShieldGained', slot: 1, amount: 5, shield: 5 },
    ]);
    expect(guarded.state.battle?.enemies[0]?.shield).toBe(5);

    const swing = mustApply(guarded.state, attack(1), content);
    const [roll] = only(swing.events, 'diceRolled');
    const [hit] = only(swing.events, 'enemyDamaged');
    const total = roll?.total ?? 0;
    expect(hit).toMatchObject({
      amount: total,
      absorbed: Math.min(5, total),
      hp: 500 - Math.max(0, total - 5),
      shield: Math.max(0, 5 - total),
    });

    // Di giliran musuh berikutnya Perisai yang tersisa hilang sebelum ia bergerak.
    const next = mustApply(swing.state, endTurn, content);
    expect(next.state.battle?.enemies[0]?.shield).toBe(0);
    if (total < 5) {
      expect(only(next.events, 'enemyShieldExpired')).toEqual([
        { type: 'enemyShieldExpired', slot: 1, amount: 5 - total },
      ]);
    }
  });

  test('pasang status: hero mendapat status dengan potensi dan durasi yang tertulis', () => {
    const { state } = enter(content, solo('m_peracun'), hardy);
    expect(state.battle?.enemies[0]?.intent).toEqual({
      kind: 'applyStatus',
      status: 'racun',
      potency: 2,
      duration: 3,
    });
    const { state: next, events } = mustApply(state, endTurn, content);
    expect(only(events, 'statusApplied')).toEqual([
      { type: 'statusApplied', target: { side: 'hero' }, status: 'racun', potency: 2, duration: 3 },
    ]);
    expect(next.hero.statuses).toEqual([{ id: 'racun', potency: 2, duration: 3 }]);
  });

  test('panggil bantuan: musuh baru masuk ke kolom kosong dan baru bergerak di ronde berikutnya', () => {
    const { state } = enter(content, solo('m_pemanggil'), hardy);
    expect(state.battle?.enemies[0]?.intent).toEqual({ kind: 'summon', monsterId: 'tikus' });

    const first = mustApply(state, endTurn, content);
    expect(only(first.events, 'enemyJoined')).toEqual([
      { type: 'enemyJoined', slot: 0, monsterId: 'tikus', cause: 'summon' },
    ]);
    expect(first.state.battle?.enemies.map((enemy) => [enemy.slot, enemy.monsterId])).toEqual([
      [0, 'tikus'],
      [1, 'pemanggil'],
    ]);
    // Di ronde pemanggilannya, yang bergerak hanya pemanggil.
    expect(only(first.events, 'enemyActed').map((event) => event.slot)).toEqual([1]);
    expect(intentsOf(first.events, 0)).toHaveLength(1);

    // Ronde berikutnya keduanya bergerak, menurut urutan slot.
    const second = mustApply(first.state, endTurn, content);
    expect(only(second.events, 'enemyActed').map((event) => event.slot)).toEqual([0, 1]);
  });

  test('panggil bantuan dilewati kalau tidak ada kolom kosong', () => {
    // Diapit dua tikus: kolom 0 dan 2 dipesan bala bantuan, jadi memanggil bukan pilihan.
    const { state } = enter(content, ['m_tikus', 'm_pemanggil', 'm_tikus'], hardy);
    expect(state.battle?.enemies[0]?.intent).toEqual({ kind: 'attack', damage: 1 });
  });

  test('niat yang dibatalkan musuh yang pingsan hilang, lalu musuh memilih niat baru', () => {
    const { state } = enter(content, solo('m_urut'), hardy);
    const stunned = tweak(state, (draft) => {
      const enemy = draft.battle?.enemies[0];
      if (enemy) enemy.statuses.push({ id: 'pingsan', potency: 1, duration: 1 });
    });
    const { state: next, events } = mustApply(stunned, endTurn, content);
    expect(types(events)).toContain('turnSkipped');
    expect(only(events, 'enemyActed')).toEqual([]);
    expect(next.hero.hp).toBe(99);
    // Niat 1 (attack 1) dibatalkan; yang berikutnya di urutan adalah defend 2.
    expect(next.battle?.enemies[0]?.intent).toEqual({ kind: 'defend', shield: 2 });
  });
});

describe('niat yang tampil sama dengan yang dilakukan (#15)', () => {
  const actedOf = (events: readonly GameEvent[]) =>
    only(events, 'enemyActed').map((event) => [event.slot, event.intent] as const);

  test('tiap enemyActed sama persis dengan niat yang tersimpan sebelum giliran musuh', () => {
    const board = ['m_urut', 'm_pembom', 'm_pembela'];
    for (let i = 0; i < 25; i++) {
      let { state } = enter(content, board, hardy, 1, `sama-${i}`);
      for (let step = 0; state.phase === 'battle' && step < 40; step++) {
        const before = new Map(
          (state.battle?.enemies ?? []).map((enemy) => [enemy.slot, enemy.intent]),
        );
        const joined = state.battle?.round ?? 0;
        const legal = legalActions(state, content);
        const result = mustApply(state, legal[(step * 7 + i) % legal.length] as Action, content);
        // Niat yang dijalankan di sini hanya milik musuh yang sudah ada sebelum aksi ini.
        for (const [slot, intent] of actedOf(result.events)) {
          expect(intent).toEqual(before.get(slot) as Intent);
        }
        // Niat terakhir yang diberitakan untuk tiap musuh sama dengan yang tersimpan di state.
        for (const enemy of result.state.battle?.enemies ?? []) {
          const latest = intentsOf(result.events, enemy.slot).at(-1);
          if (latest) expect(enemy.intent).toEqual(latest);
        }
        expect(joined).toBeGreaterThan(0);
        state = result.state;
      }
    }
  });

  test('damage yang tampil di niat sama dengan damage yang diterima, termasuk Lemah dan Rentan', () => {
    for (const [statuses, enemyStatuses] of [
      [[], []],
      [[{ id: 'rentan', potency: 1, duration: 5 }], []],
      [[], [{ id: 'lemah', potency: 1, duration: 5 }]],
      [[{ id: 'rentan', potency: 1, duration: 5 }], [{ id: 'lemah', potency: 1, duration: 5 }]],
    ] as const) {
      const { state } = enter(content, solo('m_pembom'), { ...hardy, statuses: [...statuses] });
      const prepared = tweak(state, (draft) => {
        const enemy = draft.battle?.enemies[0];
        if (enemy) {
          enemy.statuses.push(...enemyStatuses.map((status) => ({ ...status })));
          enemy.intent = { kind: 'heavyAttack', damage: 10 };
        }
      });
      const enemy = prepared.battle?.enemies[0] as EnemyState;
      const shown = intentDamage(content, prepared.hero, enemy);
      const { events } = mustApply(prepared, endTurn, content);
      expect(only(events, 'heroDamaged')[0]?.amount).toBe(shown as number);
    }
  });

  test('intentDamage: Lemah di musuh mengurangi, Rentan di hero menambah, dan bukan serangan memberi null', () => {
    const { state } = enter(content, solo('m_pembom'), hardy);
    const enemy = state.battle?.enemies[0] as EnemyState;
    const withIntent = (intent: Intent, statuses: EnemyState['statuses'] = []): EnemyState => ({
      ...enemy,
      intent,
      statuses,
    });

    expect(intentDamage(content, state.hero, withIntent({ kind: 'attack', damage: 5 }))).toBe(5);
    expect(intentDamage(content, state.hero, withIntent({ kind: 'heavyAttack', damage: 11 }))).toBe(
      11,
    );
    // Ancang-ancang memperlihatkan angka serangan beratnya yang akan datang.
    expect(intentDamage(content, state.hero, withIntent({ kind: 'windup', damage: 12 }))).toBe(12);
    // Lemah: 5 berkurang ceil(2,5) = 3 menjadi 2. Rentan: 5 bertambah ceil(2,5) = 3 menjadi 8.
    const weak = [{ id: 'lemah', potency: 1, duration: 2 }];
    expect(intentDamage(content, state.hero, withIntent({ kind: 'attack', damage: 5 }, weak))).toBe(
      2,
    );
    const vulnerable = { ...state.hero, statuses: [{ id: 'rentan', potency: 1, duration: 2 }] };
    expect(intentDamage(content, vulnerable, withIntent({ kind: 'attack', damage: 5 }))).toBe(8);
    // Lemah pada serangan 1 tetap 1: tidak ada serangan yang meleset total.
    expect(intentDamage(content, state.hero, withIntent({ kind: 'attack', damage: 1 }, weak))).toBe(
      1,
    );

    expect(intentDamage(content, state.hero, withIntent({ kind: 'defend', shield: 3 }))).toBeNull();
    expect(
      intentDamage(content, state.hero, withIntent({ kind: 'summon', monsterId: 'tikus' })),
    ).toBeNull();
    expect(
      intentDamage(
        content,
        state.hero,
        withIntent({ kind: 'applyStatus', status: 'racun', potency: 1, duration: 1 }),
      ),
    ).toBeNull();
  });

  test('Rentan yang dipasang musuh di tengah giliran langsung memperbesar serangan sesudahnya', () => {
    // Pelemah memasang Rentan lebih dulu; serangannya (4) di giliran berikutnya jadi 4 + 2 = 6.
    const { state } = enter(content, solo('m_pelemah'), hardy);
    const first = mustApply(state, endTurn, content);
    expect(first.state.hero.statuses).toEqual([{ id: 'rentan', potency: 1, duration: 3 }]);
    const shown = intentDamage(
      content,
      first.state.hero,
      first.state.battle?.enemies[0] as EnemyState,
    );
    expect(shown).toBe(6);
    const second = mustApply(first.state, endTurn, content);
    expect(only(second.events, 'heroDamaged')[0]?.amount).toBe(6);
  });
});

describe('semua jenis niat berjalan lewat aksi hero saja', () => {
  test('battle penuh dengan monster bermacam pola berakhir tanpa error di banyak seed', () => {
    const board: [string, string, string] = ['m_urut', 'm_pemanggil', 'm_peracun'];
    const weakened = makeContent({
      monsters: [
        tough('urut', [seq({ kind: 'attack', damage: 1 }, { kind: 'defend', shield: 2 })], {
          maxHp: 6,
        }),
        tough(
          'pemanggil',
          [seq({ kind: 'summon', monsterId: 'tikus' }, { kind: 'attack', damage: 1 })],
          { maxHp: 6 },
        ),
        tough(
          'peracun',
          [
            seq(
              { kind: 'applyStatus', status: 'racun', potency: 1, duration: 2 },
              { kind: 'heavyAttack', damage: 2 },
            ),
          ],
          { maxHp: 6 },
        ),
      ],
    });
    for (let i = 0; i < 40; i++) {
      let { state } = enter(weakened, board, hardy, 1, `semua-${i}`);
      let steps = 0;
      while (state.phase === 'battle' && steps++ < 200) {
        const legal = legalActions(state, weakened);
        const attacks = legal.filter((action) => action.type === 'attack');
        state = mustApply(state, (attacks.at(i % 2) ?? legal[0]) as Action, weakened).state;
      }
      expect(state.phase).toBe('exploring');
      expect(state.hero.statuses).toEqual([]);
    }
  });

  test('musuh yang sudah kalah tidak bergerak, dan bala bantuan baru bergerak setelah masuk', () => {
    const { state } = enter(content, ['m_tikus', 'm_urut', 'm_tikus'], hardy);
    const nearlyDead: GameState = tweak(state, (draft) => {
      const enemy = draft.battle?.enemies[0];
      if (enemy) enemy.hp = 1;
    });
    const { events } = play(nearlyDead, content, attack(1), endTurn);
    expect(only(events, 'enemyDefeated')).toHaveLength(1);
    // Ronde 1: tidak ada musuh yang tersisa untuk bergerak.
    const firstRoundEnd = events.findIndex((event) => event.type === 'roundStarted');
    expect(only(events.slice(0, firstRoundEnd), 'enemyActed')).toEqual([]);
    expect(only(events, 'enemyJoined').map((event) => event.slot)).toEqual([0, 2]);
  });
});
