import { describe, expect, test } from 'bun:test';
import {
  type Action,
  applyAction,
  createGame,
  type GameEvent,
  type GameState,
  type Intent,
  legalActions,
} from '../core';
import { cloneAsDraft } from '../core/draft';
import { createRng } from '../core/rng';
import { loadGameContent } from '../story';
import { heroStart } from './index';

const content = loadGameContent();
const [firstRegion] = content.db.regions;
if (!firstRegion) throw new Error('Konten tanpa wilayah');

const endTurn: Action = { type: 'endTurn' };
const attack = (target: number): Action => ({ type: 'attack', target });
const skill = (skillId: string, target?: number): Action =>
  target === undefined ? { type: 'useSkill', skillId } : { type: 'useSkill', skillId, target };

function must(state: GameState, action: Action) {
  const result = applyAction(state, action, content);
  if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`);
  return result;
}

/** Battle melawan kartu `cardId` di tengah, dengan hero yang tahan banting supaya pola musuh terlihat utuh. */
function fight(
  front: readonly (string | null)[],
  seed = 'data',
  hero: Partial<GameState['hero']> = {},
) {
  const base = createGame({ seed, regionId: firstRegion?.id ?? '', hero: heroStart }, content);
  const state: GameState = {
    ...base,
    hero: { ...base.hero, hp: 999, maxHp: 999, ...hero },
    board: { ...base.board, rows: [front, ...base.board.rows.slice(1)] },
  };
  const result = must(state, { type: 'pickCard', column: 1 });
  return { state: result.state, events: [...result.events] };
}

const solo = (cardId: string) => ['koin_segenggam', cardId, 'koin_segenggam'];

/** Niat yang berturut-turut ditetapkan untuk musuh di kolom tengah selama `turns` giliran musuh. */
function intentsOver(cardId: string, turns: number, seed = 'data'): Intent[] {
  let { state, events } = fight(solo(cardId), seed);
  const intents: Intent[] = [];
  const collect = (list: readonly GameEvent[]) => {
    for (const event of list) {
      if (event.type === 'intentChosen' && event.slot === 1) intents.push(event.intent);
    }
  };
  collect(events);
  for (let i = 0; i < turns; i++) {
    const result = must(state, endTurn);
    state = result.state;
    events = [...result.events];
    collect(events);
  }
  return intents;
}

const kinds = (intents: readonly Intent[]) => intents.map((intent) => intent.kind);

describe('tiga monster contoh terasa berbeda saat dilawan (#15)', () => {
  test('Tikus Gua: acak berbobot, kadang menggigit dengan racun', () => {
    const seen = new Set<string>();
    const sequences = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const intents = intentsOver('monster_tikus_gua', 8, `tikus-${i}`);
      for (const intent of intents) seen.add(intent.kind);
      sequences.add(kinds(intents).join());
    }
    expect([...seen].sort()).toEqual(['applyStatus', 'attack']);
    // Acak: banyak urutan yang berbeda antar seed.
    expect(sequences.size).toBeGreaterThan(15);
    const [first] = intentsOver('monster_tikus_gua', 0);
    expect(first).toBeDefined();
  });

  test('Serigala Hutan: urutan tetap yang bisa dihafal, serang-serang-terkam', () => {
    const wolf = content.monster('serigala_hutan');
    const heavy =
      wolf.patterns[1] && 'sequence' in wolf.patterns[1] ? wolf.patterns[1].sequence[2] : null;
    if (heavy?.kind !== 'heavyAttack') throw new Error('pola serigala berubah bentuk');

    const intents = intentsOver('monster_serigala_hutan', 8);
    expect(kinds(intents)).toEqual([
      'attack',
      'attack',
      'windup',
      'heavyAttack',
      'attack',
      'attack',
      'windup',
      'heavyAttack',
      'attack',
    ]);
    expect(intents[0]).toEqual({ kind: 'attack', damage: wolf.attack });
    expect(intents[2]).toEqual({ kind: 'windup', damage: heavy.damage });
    expect(intents[3]).toEqual({ kind: 'heavyAttack', damage: heavy.damage });
    // Sama untuk semua seed: tidak ada acak.
    expect(kinds(intentsOver('monster_serigala_hutan', 8, 'lain'))).toEqual(kinds(intents));
  });

  test('Serigala Hutan mengamuk di bawah separuh HP dengan serangan yang lebih kuat tiap giliran', () => {
    const wolf = content.monster('serigala_hutan');
    const enraged =
      wolf.patterns[0] && 'sequence' in wolf.patterns[0] ? wolf.patterns[0].sequence[0] : null;
    if (enraged?.kind !== 'attack' || enraged.damage === undefined)
      throw new Error('pola amukan berubah bentuk');
    expect(enraged.damage).toBeGreaterThan(wolf.attack);

    const { state } = fight(solo('monster_serigala_hutan'));
    const lowHp = Math.floor(wolf.maxHp / 2) - 1;
    const hurt: GameState = {
      ...state,
      battle: state.battle && {
        ...state.battle,
        enemies: state.battle.enemies.map((enemy) => ({ ...enemy, hp: lowHp })),
      },
    };
    const next = must(hurt, endTurn);
    const chosen = next.events.filter((event) => event.type === 'intentChosen');
    expect(chosen.at(-1)).toMatchObject({ intent: { kind: 'attack', damage: enraged.damage } });
  });

  test('Beruang Buas: bertahan, membuat hero Rentan, lalu serangan berat', () => {
    const intents = intentsOver('monster_beruang_buas', 6);
    expect(kinds(intents)).toEqual([
      'defend',
      'applyStatus',
      'windup',
      'heavyAttack',
      'attack',
      'defend',
      'applyStatus',
    ]);
    expect(intents[1]).toMatchObject({ kind: 'applyStatus', status: 'rentan', potency: 1 });
  });

  test('ketiganya punya himpunan jenis aksi yang berbeda satu sama lain', () => {
    const profile = (cardId: string) =>
      [...new Set(kinds(intentsOver(cardId, 12)))].sort().join(',');
    const profiles = new Set([
      profile('monster_tikus_gua'),
      profile('monster_serigala_hutan'),
      profile('monster_beruang_buas'),
    ]);
    expect(profiles.size).toBe(3);
  });
});

describe('boss Penjaga Gerbang (#15)', () => {
  const boss = ['koin_segenggam', 'boss_penjaga_gerbang', 'koin_segenggam'];
  const solo = (state: GameState) => state;

  test('boss selalu sendirian, dan menang melawannya memenangkan run', () => {
    const base = createGame(
      { seed: 'boss', regionId: firstRegion?.id ?? '', hero: heroStart },
      content,
    );
    const state: GameState = {
      ...base,
      hero: { ...base.hero, hp: 999, maxHp: 999 },
      board: { rows: [[null, 'boss_penjaga_gerbang', null]], deck: [], storyRow: null },
    };
    let current = must(state, { type: 'pickCard', column: 1 }).state;
    expect(current.battle?.reinforcements).toEqual([]);
    for (let i = 0; i < 100 && current.phase === 'battle'; i++) {
      const target = current.battle?.enemies[0]?.slot;
      current = must(current, target === undefined ? endTurn : attack(target)).state;
    }
    expect(current).toMatchObject({ phase: 'ended', outcome: 'won' });
    expect(solo(current).hero.coins).toBeGreaterThanOrEqual(20);
    // Boss menjatuhkan Ramuan.
    expect(current.hero.consumables).toContain('ramuan_penyembuh');
  });

  test('fase kedua di bawah separuh HP: memanggil tikus ke kolom kosong', () => {
    const { state } = fight(boss.map((cardId, index) => (index === 1 ? cardId : null)));
    const phaseTwo: GameState = {
      ...state,
      battle: state.battle && {
        ...state.battle,
        enemies: state.battle.enemies.map((enemy) => ({ ...enemy, hp: 20 })),
      },
    };
    // Giliran musuh berikutnya memilih niat fase kedua: panggil bantuan lebih dulu.
    const chosen = must(phaseTwo, endTurn);
    expect(chosen.events.filter((event) => event.type === 'intentChosen').at(-1)).toMatchObject({
      intent: { kind: 'summon', monsterId: 'tikus_gua' },
    });
    // Dan giliran sesudahnya benar-benar memanggilnya.
    const summoned = must(chosen.state, endTurn);
    const joined = summoned.events.filter((event) => event.type === 'enemyJoined');
    expect(joined).toEqual([
      { type: 'enemyJoined', slot: 0, monsterId: 'tikus_gua', cause: 'summon' },
    ]);
  });
});

describe('empat skill contoh (#16), kini milik kelas Petarung (#24)', () => {
  const heroSkills = content.class('petarung').skills;

  test('hero memulai dengan empat skill dan satu Ramuan', () => {
    expect(heroSkills).toEqual([
      'tebasan_kuat',
      'hantaman_perisai',
      'raungan_perang',
      'tusukan_berbisa',
    ]);
    expect(content.class('petarung').consumables).toEqual(['ramuan_penyembuh']);
    const state = createGame(
      { seed: 's', regionId: firstRegion?.id ?? '', hero: heroStart },
      content,
    );
    expect(state.hero.skills).toEqual(heroSkills);
    expect(state.hero.consumables).toEqual(['ramuan_penyembuh']);
  });

  test('Ramuan Penyembuh memulihkan 8 HP', () => {
    const { state } = fight(solo('monster_tikus_gua'), 'ramuan', { hp: 10, maxHp: 30 });
    const used = must(state, { type: 'useItem', itemId: 'ramuan_penyembuh' });
    expect(used.state.hero.hp).toBe(18);
    expect(used.state.hero.consumables).toEqual([]);
  });

  test('Tebasan Kuat: 2d6 + Kekuatan, lalu cooldown 2 giliran', () => {
    const { state } = fight(solo('monster_beruang_buas'));
    const used = must(state, skill('tebasan_kuat', 1));
    const roll = used.events.find((event) => event.type === 'diceRolled');
    expect(roll).toMatchObject({ purpose: 'skill', dice: '2d6', modifier: 2 });
    expect(used.state.battle?.cooldowns).toEqual({ tebasan_kuat: 2 });
    const refused = applyAction(used.state, skill('tebasan_kuat', 1), content);
    expect(refused.ok).toBe(false);
  });

  test('Hantaman Perisai: musuh Pingsan, kehilangan satu giliran, lalu kebal sesaat', () => {
    const { state } = fight(solo('monster_serigala_hutan'));
    const stunned = must(state, skill('hantaman_perisai', 1));
    expect(stunned.state.battle?.enemies[0]?.statuses).toEqual([
      { id: 'pingsan', potency: 1, duration: 1 },
    ]);
    const turn = must(stunned.state, endTurn);
    expect(turn.events.some((event) => event.type === 'enemyActed')).toBe(false);
    expect(turn.state.battle?.enemies[0]?.statuses).toEqual([
      { id: 'tegar', potency: 1, duration: 1 },
    ]);
  });

  test('Raungan Perang: semua musuh Lemah dua giliran', () => {
    const { state } = fight(['monster_tikus_gua', 'monster_serigala_hutan', 'monster_tikus_gua']);
    const round2 = must(state, endTurn).state;
    const weakened = must(round2, skill('raungan_perang')).state;
    for (const enemy of weakened.battle?.enemies ?? []) {
      expect(enemy.statuses.find((status) => status.id === 'lemah')).toBeDefined();
    }
    expect(weakened.battle?.enemies).toHaveLength(3);
  });

  test('Tusukan Berbisa: damage lalu Racun 2 per giliran selama 3 giliran, diperkuat Akal', () => {
    const { state } = fight(solo('monster_beruang_buas'));
    const used = must(state, skill('tusukan_berbisa', 1));
    const roll = used.events.find((event) => event.type === 'diceRolled');
    expect(roll).toMatchObject({ purpose: 'skill', dice: '1d4', modifier: 1 });
    expect(used.state.battle?.enemies[0]?.statuses).toEqual([
      { id: 'racun', potency: 2, duration: 3 },
    ]);

    // Racun bekerja di akhir giliran musuh: 2 damage, menembus Perisai yang baru ia pasang.
    const turn = must(used.state, endTurn);
    const poisoned = turn.events.filter((event) => event.type === 'enemyDamaged');
    expect(poisoned.at(-1)).toMatchObject({ amount: 2, absorbed: 0 });
  });
});

describe('pertarungan nyata dengan konten asli', () => {
  /** Bot sederhana: obati kalau HP rendah, bertahan kalau musuh akan memukul keras, selebihnya serang. */
  function pickAction(state: GameState): Action {
    const legal = legalActions(state, content);
    const battle = state.battle;
    const first = legal.find((action) => action.type === 'attack');
    if (!battle || !first || first.type !== 'attack') return legal[0] as Action;
    const potion = legal.find((action) => action.type === 'useItem');
    if (potion && state.hero.hp <= 10) return potion;
    const weakest = battle.enemies.reduce((a, b) => (a.hp <= b.hp ? a : b));
    return attack(weakest.slot);
  }

  test('seribu battle dari seed berbeda selesai tanpa error dan tanpa melanggar aturan dasar', () => {
    let won = 0;
    let lost = 0;
    for (let i = 0; i < 1000; i++) {
      let state = createGame(
        { seed: `nyata-${i}`, regionId: firstRegion?.id ?? '', hero: heroStart },
        content,
      );
      for (let step = 0; state.phase !== 'ended' && step < 600; step++) {
        const result = must(state, pickAction(state));
        state = result.state;
        expect(state.hero.hp).toBeGreaterThanOrEqual(0);
        expect(state.hero.hp).toBeLessThanOrEqual(state.hero.maxHp);
        expect(state.hero.consumables.length).toBeLessThanOrEqual(3);
        expect(state.battle === null).toBe(state.phase !== 'battle');
        for (const enemy of state.battle?.enemies ?? []) {
          expect(enemy.hp).toBeGreaterThan(0);
          expect(enemy.hp).toBeLessThanOrEqual(enemy.maxHp);
        }
      }
      expect(state.phase).toBe('ended');
      if (state.outcome === 'won') won += 1;
      else lost += 1;
    }
    // Run bisa menang dan bisa kalah.
    expect(won).toBeGreaterThan(0);
    expect(lost).toBeGreaterThan(0);
    // Seribu run penuh dengan pemeriksaan di tiap langkah memakan beberapa detik; batas bawaan 5 detik terlalu mepet.
  }, 60_000);

  test('createRng dari seed yang sama tetap dipakai: dua run identik menghasilkan event identik', () => {
    const play = () => {
      let state = createGame(
        { seed: 'identik', regionId: firstRegion?.id ?? '', hero: heroStart },
        content,
      );
      const log: GameEvent[] = [];
      for (let step = 0; state.phase !== 'ended' && step < 600; step++) {
        const result = must(state, pickAction(state));
        state = result.state;
        log.push(...result.events);
      }
      return { state, log };
    };
    expect(play()).toStrictEqual(play());
    expect(cloneAsDraft(createRng('x'))).toEqual(cloneAsDraft(createRng('x')));
  });
});
