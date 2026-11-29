import { describe, expect, test } from 'bun:test';
import type { Action } from './actions';
import { previewBattle } from './battle';
import { applyAction, createGame, legalActions } from './engine';
import { fixture, stateWith } from './test-fixtures';
import { enter, makeContent, mon, mustApply, only, tweak, types } from './test-kit';

const content = makeContent({
  monsters: [mon('dummy', { maxHp: 300, attack: 1, coins: 0, xp: 0 })],
});

const attack = (target: number) => ({ type: 'attack' as const, target });
const endTurn: Action = { type: 'endTurn' };

describe('pratinjau bala bantuan (#17)', () => {
  const front = ['m_tikus', 'm_serigala', 'm_beruang'];

  test('kolom tengah: musuh utama dengan tetangga kiri dan kanan', () => {
    const state = stateWith({ frontRow: front });
    expect(previewBattle(state, content, 1)).toEqual({
      main: { slot: 1, monsterId: 'serigala' },
      reinforcements: [
        { slot: 0, monsterId: 'tikus' },
        { slot: 2, monsterId: 'beruang' },
      ],
    });
  });

  test('kolom tepi: hanya satu tetangga', () => {
    const state = stateWith({ frontRow: front });
    expect(previewBattle(state, content, 0)).toEqual({
      main: { slot: 0, monsterId: 'tikus' },
      reinforcements: [{ slot: 1, monsterId: 'serigala' }],
    });
    expect(previewBattle(state, content, 2)).toEqual({
      main: { slot: 2, monsterId: 'beruang' },
      reinforcements: [{ slot: 1, monsterId: 'serigala' }],
    });
  });

  test('tetangga yang bukan monster tidak ikut, dan monster di baris lain tidak terhitung', () => {
    const state = stateWith({
      rows: [
        ['koin', 'm_serigala', 'ramuan'],
        ['m_tikus', 'm_tikus', 'm_tikus'],
        ['m_tikus', 'm_tikus', 'm_tikus'],
      ],
    });
    expect(previewBattle(state, content, 1)).toEqual({
      main: { slot: 1, monsterId: 'serigala' },
      reinforcements: [],
    });
  });

  test('kartu yang bukan monster atau kolom kosong tidak punya pratinjau', () => {
    const state = stateWith({ frontRow: ['koin', 'm_serigala', 'ramuan'] });
    expect(previewBattle(state, content, 0)).toBeNull();
    expect(previewBattle(state, content, 2)).toBeNull();
    expect(
      previewBattle(stateWith({ rows: [[null, 'm_raja', null]], deck: [] }), content, 0),
    ).toBeNull();
  });

  test('boss selalu sendirian', () => {
    const state = stateWith({ rows: [[null, 'm_raja', null]], deck: [] });
    expect(previewBattle(state, content, 1)).toEqual({
      main: { slot: 1, monsterId: 'raja' },
      reinforcements: [],
    });
  });

  test('pratinjau tidak mengubah state', () => {
    const state = stateWith({ frontRow: front });
    const before = JSON.stringify(state);
    previewBattle(state, content, 1);
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe('bala bantuan di battle (#17)', () => {
  const flanked = ['m_tikus', 'm_serigala', 'm_tikus'];

  test('monster sendirian dan monster yang diapit dua monster menghasilkan battle yang berbeda', () => {
    const alone = enter(
      content,
      ['koin', 'm_serigala', 'koin'],
      { hp: 99, maxHp: 99 },
      1,
      'banding',
    );
    const crowded = enter(content, flanked, { hp: 99, maxHp: 99 }, 1, 'banding');

    expect(alone.state.battle?.reinforcements).toEqual([]);
    expect(crowded.state.battle?.reinforcements).toEqual([
      { slot: 0, monsterId: 'tikus' },
      { slot: 2, monsterId: 'tikus' },
    ]);
    // Di ronde 1 keduanya hanya melawan serigala...
    expect(alone.state.battle?.enemies).toEqual(crowded.state.battle?.enemies);

    // ...tetapi di ronde 2 yang diapit melawan tiga musuh.
    const aloneRound2 = mustApply(alone.state, endTurn, content).state;
    const crowdedRound2 = mustApply(crowded.state, endTurn, content).state;
    expect(aloneRound2.battle?.enemies).toHaveLength(1);
    expect(crowdedRound2.battle?.enemies.map((enemy) => enemy.slot)).toEqual([0, 1, 2]);
    expect(crowdedRound2.battle?.reinforcements).toEqual([]);

    // Bala bantuan ikut menyerang di ronde 2, sehingga hero kehilangan lebih banyak HP.
    const aloneRound3 = mustApply(aloneRound2, endTurn, content).state;
    const crowdedRound3 = mustApply(crowdedRound2, endTurn, content).state;
    expect(crowdedRound3.hero.hp).toBeLessThan(aloneRound3.hero.hp);
  });

  test('bala bantuan masuk di awal ronde ke-2 dengan niatnya langsung terlihat', () => {
    const { state } = enter(content, flanked, { hp: 99, maxHp: 99 });
    const { events } = mustApply(state, endTurn, content);
    const afterRound = events.slice(events.findIndex((event) => event.type === 'roundStarted'));
    expect(types(afterRound)).toEqual([
      'roundStarted',
      'enemyJoined',
      'intentChosen',
      'enemyJoined',
      'intentChosen',
      'turnStarted',
    ]);
    expect(only(afterRound, 'roundStarted')).toEqual([{ type: 'roundStarted', round: 2 }]);
    expect(only(afterRound, 'enemyJoined')).toEqual([
      { type: 'enemyJoined', slot: 0, monsterId: 'tikus', cause: 'reinforcement' },
      { type: 'enemyJoined', slot: 2, monsterId: 'tikus', cause: 'reinforcement' },
    ]);
  });

  test('bala bantuan sudah bergerak di ronde yang sama dengan masuknya, menurut urutan slot', () => {
    const { state } = enter(content, flanked, { hp: 99, maxHp: 99 });
    const round2 = mustApply(state, endTurn, content).state;
    const { events } = mustApply(round2, endTurn, content);
    expect(only(events, 'enemyActed').map((event) => event.slot)).toEqual([0, 1, 2]);
  });

  test('semua musuh bisa dipilih sebagai target dengan slot kolomnya, dan hanya yang ditarget terkena', () => {
    const { state } = enter(content, ['m_dummy', 'm_dummy', 'm_dummy'], { hp: 99, maxHp: 99 });
    const round2 = mustApply(state, endTurn, content).state;
    expect(legalActions(round2, content).filter((action) => action.type === 'attack')).toEqual([
      attack(0),
      attack(1),
      attack(2),
    ]);

    const { events, state: next } = mustApply(round2, attack(2), content);
    expect(only(events, 'enemyDamaged').map((event) => event.slot)).toEqual([2]);
    expect(next.battle?.enemies.map((enemy) => enemy.hp < 300)).toEqual([false, false, true]);
  });

  test('di ronde 1 hanya musuh utama yang bisa ditarget', () => {
    const { state } = enter(content, ['m_dummy', 'm_dummy', 'm_dummy'], { hp: 99, maxHp: 99 });
    expect(legalActions(state, content).filter((action) => action.type === 'attack')).toEqual([
      attack(1),
    ]);
    const result = applyAction(state, attack(0), content);
    expect(result.ok).toBe(false);
  });

  test('satu battle memuat paling banyak 3 musuh', () => {
    for (let i = 0; i < 40; i++) {
      let { state } = enter(
        content,
        ['m_dummy', 'm_dummy', 'm_dummy'],
        { hp: 99, maxHp: 99 },
        1,
        `maks-${i}`,
      );
      for (let step = 0; step < 6; step++) {
        expect(state.battle?.enemies.length ?? 0).toBeLessThanOrEqual(3);
        state = mustApply(state, endTurn, content).state;
      }
    }
  });

  test('bala bantuan yang dikalahkan ikut memberi hadiahnya', () => {
    // Tikus: 2 koin dan 3 XP; serigala: 3 koin dan 5 XP.
    const { state } = enter(content, flanked, { hp: 99, maxHp: 99, coins: 0, xp: 0 });
    let current = state;
    for (let step = 0; current.phase === 'battle' && step < 80; step++) {
      const target = current.battle?.enemies[0]?.slot;
      current = mustApply(current, target === undefined ? endTurn : attack(target), content).state;
    }
    expect(current.phase).toBe('exploring');
    expect(current.hero).toMatchObject({ coins: 2 + 3 + 2, xp: 3 + 5 + 3 });
    expect(current.stats.monstersDefeated).toBe(3);
  });

  test('battle belum selesai sebelum bala bantuan datang dan dikalahkan, walau musuh utama sudah kalah', () => {
    const { state } = enter(content, ['m_tikus', 'm_serigala', 'm_tikus'], { hp: 99, maxHp: 99 });
    const weakened = tweak(state, (draft) => {
      const enemy = draft.battle?.enemies[0];
      if (enemy) enemy.hp = 1;
    });
    // Musuh utama kalah di aksi pertama; battle masih berlangsung karena bala bantuan menunggu.
    const killed = mustApply(weakened, attack(1), content);
    expect(only(killed.events, 'enemyDefeated')).toHaveLength(1);
    expect(killed.state.phase).toBe('battle');
    expect(killed.state.battle?.enemies).toEqual([]);
    expect(killed.state.battle?.reinforcements).toHaveLength(2);
    // Tidak ada yang bisa diserang, tetapi giliran bisa diakhiri.
    expect(legalActions(killed.state, content).some((action) => action.type === 'attack')).toBe(
      false,
    );
    expect(legalActions(killed.state, content)).toContainEqual(endTurn);

    const round2 = mustApply(killed.state, endTurn, content);
    expect(round2.state.battle?.enemies.map((enemy) => enemy.slot)).toEqual([0, 2]);
    expect(only(round2.events, 'enemyActed')).toEqual([]);
  });

  test('hero pindah ke kolom kartu yang dipilih setelah menang, bukan ke kolom tetangga', () => {
    for (const column of [0, 1, 2]) {
      const { state } = enter(
        content,
        ['m_tikus', 'm_tikus', 'm_tikus'],
        { hp: 99, maxHp: 99, column },
        column,
      );
      let current = state;
      for (let step = 0; current.phase === 'battle' && step < 80; step++) {
        const target = current.battle?.enemies[0]?.slot;
        current = mustApply(
          current,
          target === undefined ? endTurn : attack(target),
          content,
        ).state;
      }
      expect(current.hero.column).toBe(column);
      expect(current.depth).toBe(1);
    }
  });
});

describe('pratinjau selalu cocok dengan isi battle sebenarnya (#17)', () => {
  test('di 600 papan yang dihasilkan generator, untuk tiap monster di baris terdepan', () => {
    let checked = 0;
    for (let i = 0; i < 600; i++) {
      const base = createGame(
        { seed: `cocok-${i}`, regionId: i % 2 === 0 ? 'hutan' : 'sarang' },
        fixture,
      );
      for (const column of [0, 1, 2]) {
        const cardId = base.board.rows[0]?.[column];
        if (!cardId || fixture.card(cardId).kind !== 'monster') continue;
        const preview = previewBattle(base, fixture, column);
        expect(preview).not.toBeNull();
        if (!preview) continue;

        // Hero di kolom tengah menjangkau semua kolom, jadi battle di kolom mana pun bisa dimulai.
        const started = applyAction(base, { type: 'pickCard', column }, fixture);
        if (!started.ok) throw new Error(started.error.message);
        const [begun] = only(started.events, 'battleStarted');
        expect(begun).toEqual({
          type: 'battleStarted',
          column,
          enemies: [preview.main],
          reinforcements: [...preview.reinforcements],
        });
        expect(started.state.battle?.enemies.map((enemy) => [enemy.slot, enemy.monsterId])).toEqual(
          [[preview.main.slot, preview.main.monsterId]],
        );
        expect(started.state.battle?.reinforcements).toEqual([...preview.reinforcements]);

        // Dan di ronde 2 persis itulah yang menyusul.
        const second = applyAction(started.state, { type: 'endTurn' }, fixture);
        if (!second.ok) throw new Error(second.error.message);
        if (second.state.phase === 'battle') {
          const joined = only(second.events, 'enemyJoined').map((event) => ({
            slot: event.slot,
            monsterId: event.monsterId,
          }));
          expect(joined).toEqual([...preview.reinforcements]);
        }
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(300);
  });
});
