import { describe, expect, test } from 'bun:test';
import type { Action, GameEvent } from './actions';
import type { SkillDef } from './content';
import { applyAction, legalActions } from './engine';
import type { GameState } from './state';
import { enter, makeContent, mon, mustApply, only, play, tweak, types } from './test-kit';

const skill = (
  id: string,
  def: Pick<SkillDef, 'target' | 'effects'> & Partial<SkillDef>,
): SkillDef => ({
  id,
  name: id,
  description: id,
  actionCost: 1,
  cooldown: 0,
  ...def,
});

const content = makeContent({
  monsters: [
    mon('dummy', { maxHp: 500, attack: 1, coins: 0, xp: 0 }),
    mon('lemah_hati', { maxHp: 500, attack: 6, coins: 0, xp: 0 }),
    // Selalu mencoba membuat hero pingsan.
    mon('pembius', {
      maxHp: 500,
      attack: 1,
      coins: 0,
      xp: 0,
      patterns: [{ sequence: [{ kind: 'applyStatus', status: 'pingsan' }] }],
    }),
    // Memasang Lemah satu giliran ke hero, lalu menyerang.
    mon('pelemah', {
      maxHp: 500,
      attack: 1,
      coins: 0,
      xp: 0,
      patterns: [
        {
          sequence: [{ kind: 'applyStatus', status: 'lemah', duration: 1 }, { kind: 'attack' }],
        },
      ],
    }),
    mon('rapuh', { maxHp: 3, attack: 1, coins: 5, xp: 7 }),
  ],
  skills: [
    skill('tebas', {
      cooldown: 2,
      target: 'enemy',
      effects: [
        { type: 'damage', target: 'foe', amount: { dice: '2d6', stat: 'strength' }, attack: true },
      ],
    }),
    skill('ledakan', {
      actionCost: 2,
      target: 'all_enemies',
      effects: [{ type: 'damage', target: 'allFoes', amount: 3, attack: true }],
    }),
    skill('tusuk_racun', {
      target: 'enemy',
      effects: [
        { type: 'damage', target: 'foe', amount: 1, attack: true },
        { type: 'applyStatus', target: 'foe', status: 'racun', potency: 2, duration: 3 },
      ],
    }),
    skill('pelumpuh', {
      target: 'enemy',
      effects: [{ type: 'applyStatus', target: 'foe', status: 'pingsan' }],
    }),
    skill('raungan', {
      cooldown: 3,
      target: 'all_enemies',
      effects: [{ type: 'applyStatus', target: 'allFoes', status: 'lemah', duration: 2 }],
    }),
    skill('bidik', {
      target: 'enemy',
      effects: [{ type: 'applyStatus', target: 'foe', status: 'rentan', duration: 2 }],
    }),
    skill('siaga', {
      actionCost: 0,
      cooldown: 1,
      target: 'self',
      effects: [{ type: 'gainTempShield', amount: 4 }],
    }),
  ],
});

const hardy = { hp: 99, maxHp: 99 };
const solo = (card: string) => ['koin', `m_${card}`, 'koin'];
const attack = (target: number): Action => ({ type: 'attack', target });
const endTurn: Action = { type: 'endTurn' };
const useSkill = (skillId: string, target?: number): Action =>
  target === undefined ? { type: 'useSkill', skillId } : { type: 'useSkill', skillId, target };

const allSkills = ['tebas', 'ledakan', 'tusuk_racun', 'pelumpuh', 'raungan', 'bidik', 'siaga'];

function rejection(state: GameState, action: Action) {
  const result = applyAction(state, action, content);
  if (result.ok) throw new Error('Action seharusnya ditolak');
  return result.error;
}

const enemyStatuses = (state: GameState, slot = 1) =>
  state.battle?.enemies.find((enemy) => enemy.slot === slot)?.statuses ?? [];

describe('Racun (#16)', () => {
  test('N damage tiap akhir giliran sendiri, menembus Perisai, selama durasinya', () => {
    const { state } = enter(content, solo('dummy'), {
      ...hardy,
      shield: 5,
      statuses: [{ id: 'racun', potency: 2, duration: 3 }],
    });
    let current = state;
    for (let turn = 1; turn <= 4; turn++) {
      const result = mustApply(current, endTurn, content);
      // Racun berjalan lebih dulu di akhir giliran hero dan menembus Perisai; serangan dummy 1 terserap Perisai.
      if (turn <= 3) {
        expect(only(result.events, 'heroDamaged')[0]).toMatchObject({ amount: 2, absorbed: 0 });
      }
      current = result.state;
      if (turn < 3) expect(current.hero.statuses).toHaveLength(1);
      if (turn === 3) {
        expect(current.hero.statuses).toEqual([]);
        expect(only(result.events, 'statusRemoved')).toEqual([
          { type: 'statusRemoved', target: { side: 'hero' }, status: 'racun', reason: 'expired' },
        ]);
      }
      // Giliran keempat: racun sudah habis, jadi damage pertama adalah serangan dummy yang terserap Perisai.
      if (turn === 4) {
        expect(only(result.events, 'heroDamaged')[0]).toMatchObject({ amount: 1, absorbed: 1 });
      }
    }
    // Tiga giliran beracun memberi 2 + 2 + 2 damage; giliran keempat tidak lagi.
    expect(current.hero.hp).toBe(99 - 6);
  });

  test('Rentan dan Lemah tidak mengubah racun: itu bukan serangan', () => {
    const { state } = enter(content, solo('dummy'), {
      ...hardy,
      statuses: [
        { id: 'racun', potency: 2, duration: 3 },
        { id: 'rentan', potency: 1, duration: 3 },
      ],
    });
    const { events } = mustApply(state, endTurn, content);
    expect(only(events, 'heroDamaged')[0]?.amount).toBe(2);
  });

  test('menumpuk: potensi dijumlahkan, durasi memakai yang terpanjang', () => {
    const { state } = enter(content, solo('dummy'), {
      ...hardy,
      skills: ['tusuk_racun'],
    });
    const once = mustApply(state, useSkill('tusuk_racun', 1), content);
    expect(enemyStatuses(once.state)).toEqual([{ id: 'racun', potency: 2, duration: 3 }]);

    // Dipasang lagi (potensi 2, durasi 3): potensi menjadi 4, durasi tetap 3 (bukan 6).
    const twice = mustApply(once.state, useSkill('tusuk_racun', 1), content);
    expect(only(twice.events, 'statusApplied')[0]).toMatchObject({ potency: 4, duration: 3 });
    // Aksi kedua mengakhiri giliran hero, jadi musuh sudah bergiliran: durasinya berkurang satu.
    expect(enemyStatuses(twice.state)).toEqual([{ id: 'racun', potency: 4, duration: 2 }]);
  });

  test('menumpuk dengan durasi lebih pendek tidak memperpendek, dan lebih panjang memperpanjang', () => {
    const { state } = enter(content, solo('dummy'), { ...hardy, skills: ['tusuk_racun'] });
    const withRacun = (potency: number, duration: number): GameState =>
      tweak(state, (draft) => {
        draft.battle?.enemies[0]?.statuses.push({ id: 'racun', potency, duration });
      });
    // Skill memasang potensi 2 dan durasi 3.
    const shorter = mustApply(withRacun(1, 5), useSkill('tusuk_racun', 1), content);
    expect(enemyStatuses(shorter.state)).toEqual([{ id: 'racun', potency: 3, duration: 5 }]);
    const longer = mustApply(withRacun(1, 1), useSkill('tusuk_racun', 1), content);
    expect(enemyStatuses(longer.state)).toEqual([{ id: 'racun', potency: 3, duration: 3 }]);
  });

  test('pada musuh: kena di akhir giliran musuh itu, dan racun bisa menumbangkannya dengan hadiahnya', () => {
    const { state } = enter(content, solo('rapuh'), {
      ...hardy,
      skills: ['tusuk_racun'],
      coins: 0,
      xp: 0,
    });
    // Rapuh punya 3 HP; tusukan 1 damage meninggalkan 2, lalu racun 2 menumbangkannya di akhir giliran musuh.
    const stabbed = mustApply(state, useSkill('tusuk_racun', 1), content);
    expect(stabbed.state.battle?.enemies[0]?.hp).toBe(2);
    const ended = mustApply(stabbed.state, endTurn, content);
    const types_ = types(ended.events);
    expect(types_).toContain('enemyDefeated');
    expect(ended.state.phase).toBe('exploring');
    expect(ended.state.hero).toMatchObject({ coins: 5, xp: 7 });
    expect(types_.indexOf('enemyActed')).toBeLessThan(types_.indexOf('enemyDefeated'));
  });
});

describe('Pingsan (#16)', () => {
  const hero = { ...hardy, skills: ['pelumpuh'] };

  test('musuh melewatkan gilirannya, lalu kebal Pingsan satu giliran', () => {
    const { state } = enter(content, solo('lemah_hati'), hero);
    // Giliran 1: pingsankan musuh, lalu akhiri giliran. Musuh tidak menyerang.
    const first = play(state, content, useSkill('pelumpuh', 1), endTurn);
    expect(only(first.events, 'enemyActed')).toEqual([]);
    expect(types(first.events)).toContain('turnSkipped');
    expect(first.state.hero.hp).toBe(99);
    // Pingsan lepas dan digantikan Tegar.
    expect(enemyStatuses(first.state)).toEqual([{ id: 'tegar', potency: 1, duration: 1 }]);

    // Giliran 2: memingsankan lagi gagal karena musuh sedang Tegar.
    const second = mustApply(first.state, useSkill('pelumpuh', 1), content);
    expect(only(second.events, 'statusResisted')).toEqual([
      { type: 'statusResisted', target: { side: 'enemy', slot: 1 }, status: 'pingsan' },
    ]);
    expect(enemyStatuses(second.state)).toEqual([{ id: 'tegar', potency: 1, duration: 1 }]);
    const third = mustApply(second.state, endTurn, content);
    // Musuh bergerak normal di giliran ini, dan Tegarnya habis di akhir gilirannya.
    expect(only(third.events, 'enemyActed')).toHaveLength(1);
    expect(enemyStatuses(third.state)).toEqual([]);

    // Giliran 3: sekarang bisa dipingsankan lagi.
    const fourth = mustApply(third.state, useSkill('pelumpuh', 1), content);
    expect(enemyStatuses(fourth.state)).toEqual([{ id: 'pingsan', potency: 1, duration: 1 }]);
  });

  test('tidak menumpuk: dipasang dua kali tetap satu status dan satu giliran terlewat', () => {
    const { state } = enter(content, solo('dummy'), hero);
    const once = mustApply(state, useSkill('pelumpuh', 1), content);
    expect(enemyStatuses(once.state)).toEqual([{ id: 'pingsan', potency: 1, duration: 1 }]);

    // Pemasangan kedua menghabiskan aksi terakhir sehingga musuh langsung bergiliran.
    const twice = mustApply(once.state, useSkill('pelumpuh', 1), content);
    expect(only(twice.events, 'statusApplied')[0]).toMatchObject({
      status: 'pingsan',
      potency: 1,
      duration: 1,
    });
    expect(only(twice.events, 'turnSkipped')).toHaveLength(1);
    expect(only(twice.events, 'enemyActed')).toEqual([]);
  });

  test('hero yang dipingsankan melewatkan gilirannya, lalu kebal Pingsan satu giliran', () => {
    const { state, events } = enter(content, solo('dummy'), {
      ...hardy,
      statuses: [{ id: 'pingsan', potency: 1, duration: 1 }],
    });
    // Giliran pertama hero terlewat; musuh bergerak sekali, lalu hero mendapat giliran di ronde 2.
    expect(only(events, 'turnSkipped')).toEqual([{ type: 'turnSkipped', actor: { side: 'hero' } }]);
    expect(only(events, 'enemyActed')).toHaveLength(1);
    expect(state.battle).toMatchObject({ round: 2, actionsLeft: 2 });
    expect(state.hero.statuses).toEqual([{ id: 'tegar', potency: 1, duration: 1 }]);
  });

  test('musuh yang terus mencoba tidak bisa mengunci hero: hero bergerak tiap dua giliran', () => {
    let { state } = enter(content, solo('pembius'), hardy);
    const skipped: number[] = [];
    let acted = 0;
    // Ronde 1: hero bergerak, lalu musuh membuatnya pingsan.
    for (let guard = 0; guard < 10 && (state.battle?.round ?? 99) <= 7; guard++) {
      const round = state.battle?.round ?? 0;
      const result = mustApply(state, endTurn, content);
      acted += 1;
      for (const event of result.events) {
        if (event.type === 'turnSkipped' && event.actor.side === 'hero') skipped.push(round + 1);
      }
      state = result.state;
    }
    // Hero hanya sempat bergerak di ronde ganjil; ronde genap dilewati.
    expect(skipped.slice(0, 3)).toEqual([2, 4, 6]);
    expect(acted).toBeGreaterThan(0);
    expect(state.hero.hp).toBe(99);
  });

  test('musuh yang pingsan tetap terkena akibat akhir gilirannya', () => {
    const { state } = enter(content, solo('dummy'), {
      ...hero,
      skills: ['pelumpuh', 'tusuk_racun'],
    });
    const result = play(state, content, useSkill('tusuk_racun', 1), useSkill('pelumpuh', 1));
    // Musuh pingsan, tetapi racunnya tetap bekerja di akhir gilirannya yang terlewat.
    expect(only(result.events, 'enemyActed')).toEqual([]);
    expect(result.state.battle?.enemies[0]?.hp).toBe(500 - 1 - 2);
  });
});

describe('Lemah dan Rentan (#16)', () => {
  test('Lemah mengurangi damage serangan setengah (perubahan dibulatkan ke atas), dan durasinya dijumlahkan', () => {
    const { state } = enter(content, solo('lemah_hati'), { ...hardy, skills: ['raungan'] });
    const weakened = mustApply(state, useSkill('raungan'), content);
    expect(enemyStatuses(weakened.state)).toEqual([{ id: 'lemah', potency: 1, duration: 2 }]);

    // Dua serangan musuh berikutnya (6) hanya 3, lalu Lemah habis dan serangannya kembali 6.
    const hits: number[] = [];
    let current = weakened.state;
    for (let i = 0; i < 3; i++) {
      const result = mustApply(current, endTurn, content);
      hits.push(only(result.events, 'heroDamaged')[0]?.amount ?? 0);
      current = result.state;
    }
    expect(hits).toEqual([3, 3, 6]);
  });

  test('Lemah dipasang lagi menjumlahkan durasi', () => {
    const { state } = enter(content, solo('lemah_hati'), { ...hardy, skills: ['raungan'] });
    const first = mustApply(state, useSkill('raungan'), content);
    const ready = tweak(first.state, (draft) => {
      if (draft.battle) draft.battle.cooldowns = {};
    });
    const second = mustApply(ready, useSkill('raungan'), content);
    expect(only(second.events, 'statusApplied')[0]).toMatchObject({ status: 'lemah', duration: 4 });
  });

  test('Lemah pada hero mengurangi damage Serang hero, dengan minimal 1', () => {
    const plain = enter(content, solo('dummy'), hardy, 1, 'lemah-hero');
    const weak = enter(
      content,
      solo('dummy'),
      { ...hardy, statuses: [{ id: 'lemah', potency: 1, duration: 3 }] },
      1,
      'lemah-hero',
    );
    const full =
      only(mustApply(plain.state, attack(1), content).events, 'enemyDamaged')[0]?.amount ?? 0;
    const halved =
      only(mustApply(weak.state, attack(1), content).events, 'enemyDamaged')[0]?.amount ?? 0;
    expect(halved).toBe(Math.max(1, full - Math.ceil(full / 2)));
  });

  test('Rentan menambah damage serangan yang diterima setengah (dibulatkan ke atas)', () => {
    const { state } = enter(content, solo('lemah_hati'), {
      ...hardy,
      statuses: [{ id: 'rentan', potency: 1, duration: 2 }],
    });
    // Serangan 6 menjadi 6 + 3 = 9. Hero bergerak lebih dulu dan durasinya berkurang di akhir
    // gilirannya sendiri, jadi Rentan berdurasi 2 hanya sempat mengenai satu serangan musuh.
    const hits: number[] = [];
    let current = state;
    for (let i = 0; i < 3; i++) {
      const result = mustApply(current, endTurn, content);
      hits.push(only(result.events, 'heroDamaged')[0]?.amount ?? 0);
      current = result.state;
    }
    expect(hits).toEqual([9, 6, 6]);
  });

  test('Rentan pada musuh memperbesar serangan hero', () => {
    const base = enter(content, solo('dummy'), { ...hardy, skills: ['bidik'] }, 1, 'rentan-musuh');
    const exposed = mustApply(base.state, useSkill('bidik', 1), content);
    const plain = enter(content, solo('dummy'), hardy, 1, 'rentan-musuh');
    // Dadu pertama berbeda karena `bidik` tidak melempar; samakan dengan RNG yang sama lewat state.
    const aligned = tweak(exposed.state, (draft) => {
      draft.rng = plain.state.rng;
    });
    const boosted =
      only(mustApply(aligned, attack(1), content).events, 'enemyDamaged')[0]?.amount ?? 0;
    const normal =
      only(mustApply(plain.state, attack(1), content).events, 'enemyDamaged')[0]?.amount ?? 0;
    expect(boosted).toBe(normal + Math.ceil(normal / 2));
  });

  test('Lemah di penyerang dan Rentan di sasaran dihitung berurutan: keluar dulu, lalu masuk', () => {
    const { state } = enter(content, solo('lemah_hati'), {
      ...hardy,
      statuses: [{ id: 'rentan', potency: 1, duration: 5 }],
    });
    const prepared = tweak(state, (draft) => {
      draft.battle?.enemies[0]?.statuses.push({ id: 'lemah', potency: 1, duration: 5 });
    });
    // 6 dilemahkan menjadi 3, lalu diperparah Rentan menjadi 3 + 2 = 5.
    const { events } = mustApply(prepared, endTurn, content);
    expect(only(events, 'heroDamaged')[0]?.amount).toBe(5);
  });

  test('durasi berkurang di akhir giliran pemiliknya: status dari musuh bertahan sampai giliran hero berlalu', () => {
    const { state } = enter(content, solo('pelemah'), hardy, 1, 'durasi');
    // Giliran musuh pertama: memasang Lemah (durasi 1) ke hero.
    const afterEnemy = mustApply(state, endTurn, content);
    expect(afterEnemy.state.hero.statuses).toEqual([{ id: 'lemah', potency: 1, duration: 1 }]);

    // Giliran hero berikutnya masih Lemah; durasi habis di akhir gilirannya.
    const weakened =
      only(mustApply(afterEnemy.state, attack(1), content).events, 'enemyDamaged')[0]?.amount ?? 0;
    const normalState = tweak(afterEnemy.state, (draft) => {
      draft.hero.statuses = [];
    });
    const normal =
      only(mustApply(normalState, attack(1), content).events, 'enemyDamaged')[0]?.amount ?? 0;
    expect(weakened).toBe(Math.max(1, normal - Math.ceil(normal / 2)));

    const ended = mustApply(afterEnemy.state, endTurn, content);
    expect(only(ended.events, 'statusRemoved')[0]).toMatchObject({
      status: 'lemah',
      reason: 'expired',
    });
    expect(ended.state.hero.statuses).toEqual([]);
  });
});

describe('Skill hero (#16)', () => {
  const hero = { ...hardy, skills: allSkills };

  test('skill menjalankan efek datanya: dadu dicatat dengan tujuan skill, dan memakai biaya aksinya', () => {
    const { state } = enter(content, solo('dummy'), hero);
    const { state: next, events } = mustApply(state, useSkill('tebas', 1), content);
    expect(types(events)).toEqual(['skillUsed', 'diceRolled', 'heroAttacked', 'enemyDamaged']);
    expect(events[0]).toEqual({ type: 'skillUsed', skillId: 'tebas', target: 1, cooldown: 2 });
    const [roll] = only(events, 'diceRolled');
    expect(roll).toMatchObject({ purpose: 'skill', dice: '2d6', modifier: 2 });
    expect(roll?.rolls).toHaveLength(2);
    expect(only(events, 'enemyDamaged')[0]?.amount).toBe(roll?.total);
    expect(next.battle?.actionsLeft).toBe(1);
  });

  test('cooldown: tidak bisa dipakai lagi sampai sekian giliran hero berlalu', () => {
    const { state } = enter(content, solo('dummy'), hero);
    const used = mustApply(state, useSkill('tebas', 1), content).state;
    expect(used.battle?.cooldowns).toEqual({ tebas: 2 });

    // Masih giliran yang sama dan giliran berikutnya: ditolak, dan pesannya menyebut sisa giliran.
    expect(rejection(used, useSkill('tebas', 1))).toMatchObject({ code: 'skill_on_cooldown' });
    const round2 = mustApply(used, endTurn, content).state;
    expect(round2.battle).toMatchObject({ round: 2, cooldowns: { tebas: 1 } });
    const error = rejection(round2, useSkill('tebas', 1));
    expect(error.code).toBe('skill_on_cooldown');
    expect(error.message).toContain('tebas masih cooldown 1 giliran lagi');

    // Giliran ke-3: siap lagi (cooldown 2 berarti dipakai di giliran 1, siap di giliran 3).
    const round3 = mustApply(round2, endTurn, content).state;
    expect(round3.battle).toMatchObject({ round: 3, cooldowns: {} });
    expect(applyAction(round3, useSkill('tebas', 1), content).ok).toBe(true);
  });

  test('skill yang sedang cooldown tidak muncul di legalActions, dan muncul lagi setelah siap', () => {
    const { state } = enter(content, solo('dummy'), hero);
    const skillsIn = (current: GameState) =>
      legalActions(current, content)
        .filter((action) => action.type === 'useSkill')
        .map((action) => (action.type === 'useSkill' ? action.skillId : ''));
    expect(skillsIn(state)).toContain('tebas');
    const used = mustApply(state, useSkill('tebas', 1), content).state;
    expect(skillsIn(used)).not.toContain('tebas');
    const later = play(used, content, endTurn, endTurn).state;
    expect(skillsIn(later)).toContain('tebas');
  });

  test('cooldown 0 bisa dipakai berulang dalam satu giliran selama aksinya cukup', () => {
    const { state } = enter(content, solo('dummy'), hero);
    const twice = play(state, content, useSkill('tusuk_racun', 1), useSkill('tusuk_racun', 1));
    expect(only(twice.events, 'skillUsed')).toHaveLength(2);
    expect(twice.state.battle?.cooldowns).toEqual({});
  });

  test('skill berbiaya 0 aksi tidak menghabiskan aksi, dan tetap kena cooldown', () => {
    const { state } = enter(content, solo('dummy'), hero);
    const used = mustApply(state, useSkill('siaga'), content);
    expect(used.state.battle).toMatchObject({
      actionsLeft: 2,
      tempShield: 4,
      cooldowns: { siaga: 1 },
    });
    expect(rejection(used.state, useSkill('siaga')).code).toBe('skill_on_cooldown');
  });

  test('skill berbiaya 2 aksi butuh dua aksi tersisa dan menghabiskan giliran', () => {
    const { state } = enter(content, solo('dummy'), hero);
    const spent = mustApply(state, attack(1), content).state;
    const error = rejection(spent, useSkill('ledakan'));
    expect(error.code).toBe('not_enough_actions');
    expect(error.message).toContain('butuh 2 aksi, sisa 1');
    expect(
      legalActions(spent, content).some(
        (action) => action.type === 'useSkill' && action.skillId === 'ledakan',
      ),
    ).toBe(false);

    const { state: next, events } = mustApply(state, useSkill('ledakan'), content);
    // Kedua aksi habis, jadi giliran musuh langsung berjalan.
    expect(types(events)).toContain('enemyActed');
    expect(next.battle?.round).toBe(2);
  });

  test('skill bertarget musuh butuh target yang sah; skill tanpa target mengabaikannya', () => {
    const { state } = enter(content, solo('dummy'), hero);
    for (const target of [undefined, 0, 2, 5, Number.NaN, '1']) {
      expect(rejection(state, useSkill('tebas', target as number)).code).toBe('invalid_target');
    }
    expect(applyAction(state, useSkill('raungan', 7), content).ok).toBe(true);
    expect(applyAction(state, useSkill('siaga', 7), content).ok).toBe(true);
  });

  test('skill yang tidak dikuasai atau tidak dikenal ditolak', () => {
    const { state } = enter(content, solo('dummy'), { ...hardy, skills: ['tebas'] });
    expect(rejection(state, useSkill('ledakan')).code).toBe('unknown_skill');
    expect(rejection(state, useSkill('tak_ada')).code).toBe('unknown_skill');
    expect(rejection(state, { type: 'useSkill', skillId: 5 as unknown as string }).code).toBe(
      'unknown_skill',
    );
  });

  test('skill untuk semua musuh mengenai tiap musuh yang hadir', () => {
    const { state } = enter(content, ['m_dummy', 'm_dummy', 'm_dummy'], hero);
    // Ronde 1: hanya satu musuh. Ronde 2: ketiganya hadir.
    const round2 = mustApply(state, endTurn, content).state;
    expect(round2.battle?.enemies).toHaveLength(3);
    const { events, state: next } = mustApply(round2, useSkill('raungan'), content);
    expect(only(events, 'statusApplied').map((event) => event.target)).toEqual([
      { side: 'enemy', slot: 0 },
      { side: 'enemy', slot: 1 },
      { side: 'enemy', slot: 2 },
    ]);
    for (const enemy of next.battle?.enemies ?? []) {
      expect(enemy.statuses).toEqual([{ id: 'lemah', potency: 1, duration: 2 }]);
    }
  });

  test('cooldown dihitung per battle: battle baru mulai tanpa cooldown', () => {
    const { state } = enter(content, solo('rapuh'), { ...hero, skills: ['tebas'] });
    const killed = mustApply(state, useSkill('tebas', 1), content).state;
    expect(killed.battle).toBeNull();
    const next = mustApply(
      tweak(killed, (draft) => {
        draft.board.rows[0] = ['koin', 'm_dummy', 'koin'];
      }),
      { type: 'pickCard', column: 1 },
      content,
    ).state;
    expect(next.battle?.cooldowns).toEqual({});
  });

  test('cooldown tetap berjalan saat giliran hero dilewati', () => {
    // Pembius memingsankan hero di akhir ronde 1, jadi giliran hero di ronde 2 terlewat.
    const { state } = enter(content, solo('pembius'), { ...hardy, skills: ['tebas'] });
    const used = play(state, content, useSkill('tebas', 1), endTurn);
    expect(types(used.events)).toContain('turnSkipped');
    // Dipakai di giliran 1, terlewat di giliran 2, siap lagi di giliran 3.
    expect(used.state.battle).toMatchObject({ round: 3, cooldowns: {} });
    expect(applyAction(used.state, useSkill('tebas', 1), content).ok).toBe(true);
  });
});

function collect(events: readonly GameEvent[], type: GameEvent['type']) {
  return events.filter((event) => event.type === type);
}

describe('ringkasan penyimpanan', () => {
  test('status berdurasi tersimpan dalam JSON dan tetap berjalan sesudah dimuat', () => {
    const { state } = enter(content, solo('dummy'), {
      ...hardy,
      statuses: [{ id: 'racun', potency: 2, duration: 3 }],
    });
    const revived = JSON.parse(JSON.stringify(state)) as GameState;
    const a = mustApply(state, endTurn, content);
    const b = mustApply(revived, endTurn, content);
    expect(b.state).toStrictEqual(a.state);
    expect(collect(a.events, 'statusRemoved')).toHaveLength(0);
  });
});
