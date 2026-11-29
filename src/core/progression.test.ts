import { describe, expect, test } from 'bun:test';
import { isQuickWin } from './battle';
import { addXp } from './combat';
import type { PerkDef, ProgressionDef } from './content';
import { applyAction, checkAction, legalActions } from './engine';
import { heroStat } from './hero';
import { enter, makeContent, mon, mustApply, only, play, tweak } from './test-kit';

/**
 * XP, level, dan perk (#20), serta lewati cepat (#21). Monster uji `kecil` mati
 * sekali serang dan memberi 5 XP, jadi satu serangan sama dengan satu hadiah.
 */

const progression: ProgressionDef = {
  xpToLevel: [5, 12, 20],
  hpPerLevel: 5,
  perkChoices: 3,
  quickWinLevelGap: 3,
  quickWinXpPercent: 50,
};

const perk = (id: string, rarity: PerkDef['rarity'], extra: Partial<PerkDef> = {}): PerkDef => ({
  id,
  name: id,
  description: `Perk ${id}.`,
  rarity,
  ...extra,
});

const perks: PerkDef[] = [
  perk('p_koin', 'common', {
    rules: [{ on: 'cardTaken', cardKind: 'coin', effects: [{ type: 'gainCoins', amount: 2 }] }],
  }),
  perk('p_nyawa', 'rare', { gain: [{ type: 'modifyStat', stat: 'maxHp', delta: 8 }] }),
  perk('p_kuat', 'common', { bonuses: { strength: 2 } }),
  perk('p_akal', 'common', { bonuses: { wit: 1 } }),
  perk('p_pelajar', 'common', { gain: [{ type: 'gainXp', amount: 7 }] }),
  perk('p_kelas', 'rare', { classId: 'kelas_uji', bonuses: { agility: 1 } }),
];

const SKILLS = ['s1', 's2', 's3', 's4'].map((id) => ({
  id,
  name: id,
  description: 'Skill uji.',
  actionCost: 1,
  cooldown: 0,
  target: 'self' as const,
  effects: [{ type: 'gainTempShield' as const, amount: 1 }],
}));

const content = makeContent({
  monsters: [
    mon('kecil', { maxHp: 1, xp: 5, coins: 0 }),
    mon('lemah', { maxHp: 4, xp: 10, coins: 3, level: 1 }),
    mon('sedang', { maxHp: 4, xp: 10, coins: 3, level: 2 }),
    mon('elite_kecil', { tier: 'elite', maxHp: 4, xp: 10, coins: 3, level: 1 }),
  ],
  skills: SKILLS,
  classes: [
    {
      id: 'kelas_uji',
      name: 'Kelas Uji',
      description: 'Kelas untuk test.',
      maxHp: 30,
      stats: { strength: 2 },
      equipment: {},
      skills: ['s1', 's2', 's3', 's4'],
    },
  ],
  perks,
  progression,
});

const attack = (target = 1) => ({ type: 'attack' as const, target });
const KILL_ROW = ['koin', 'm_kecil', 'koin'];

/** State tepat setelah hero membunuh `m_kecil` (5 XP); battle sudah selesai. */
function afterKill(hero: Parameters<typeof enter>[2] = {}, seed = 'level') {
  const entered = enter(content, KILL_ROW, hero, 1, seed);
  return play(entered.state, content, attack());
}

describe('XP dan level (#20)', () => {
  test('XP dari battle ditambahkan, dan melewati ambang menaikkan level', () => {
    const { state, events } = afterKill();
    expect(only(events, 'xpGained')).toEqual([{ type: 'xpGained', amount: 5, xp: 5 }]);
    expect(only(events, 'levelUp')).toEqual([{ type: 'levelUp', level: 2, maxHp: 35, hp: 35 }]);
    expect(state.hero).toMatchObject({ level: 2, xp: 5, maxHp: 35, hp: 35, perkPoints: 1 });
  });

  test('di bawah ambang, level tetap', () => {
    let { state } = enter(content, ['koin', 'm_tikus', 'koin'], {}, 1);
    for (let i = 0; i < 10 && state.phase === 'battle'; i++) {
      state = mustApply(state, attack(), content).state;
    }
    expect(state.phase).toBe('exploring');
    expect(state.hero.level).toBe(1);
    // Tikus memberi 3 XP, di bawah ambang pertama (5).
    expect(state.hero.xp).toBe(3);
    expect(state.perkOffer).toBeNull();
  });

  test('HP maksimum dan HP naik bersama, sehingga HP yang berkurang tetap berkurang', () => {
    const { state } = afterKill({ hp: 12 });
    expect(state.hero).toMatchObject({ hp: 17, maxHp: 35 });
  });

  test('XP besar menaikkan beberapa level sekaligus, tiap level memberi satu poin perk', () => {
    const state = tweak(enter(content, KILL_ROW).state, (draft) => {
      draft.hero.xp = 10;
    });
    const result = play(state, content, attack());
    // 10 + 5 = 15 XP: melewati ambang 5 dan 12.
    expect(only(result.events, 'levelUp').map((event) => event.level)).toEqual([2, 3]);
    expect(result.state.hero).toMatchObject({ level: 3, maxHp: 40, perkPoints: 2 });
  });

  test('level tertinggi mengikuti jumlah ambang, dan XP berlebih tidak menaikkannya lagi', () => {
    const state = tweak(enter(content, KILL_ROW).state, (draft) => {
      draft.hero.xp = 500;
      draft.hero.level = 4;
    });
    const result = play(state, content, attack());
    expect(result.state.hero.level).toBe(4);
    expect(only(result.events, 'levelUp')).toHaveLength(0);
  });

  test('hero yang sudah tumbang tidak hidup lagi karena naik level', () => {
    const state = tweak(enter(content, ['koin', 'koin', 'koin']).state, (draft) => {
      draft.hero.hp = 0;
      addXp(draft, content, 5, []);
    });
    expect(state.hero).toMatchObject({ level: 2, maxHp: 35, hp: 0 });
  });

  test('efek gainXp menambah XP dan menaikkan level seperti XP dari battle', () => {
    const state = enter(content, ['koin', 'koin', 'koin'], { perks: [] }).state;
    const withPerk = tweak(state, (draft) => {
      draft.perkOffer = ['p_pelajar'];
      draft.hero.perkPoints = 1;
    });
    const { state: after, events } = play(withPerk, content, {
      type: 'choosePerk',
      perkId: 'p_pelajar',
    });
    expect(only(events, 'xpGained')).toEqual([{ type: 'xpGained', amount: 7, xp: 7 }]);
    expect(after.hero.level).toBe(2);
  });
});

describe('tawaran perk (#20)', () => {
  test('naik level menawarkan 3 perk begitu hero kembali ke papan, dan menahan semua action lain', () => {
    const { state, events } = afterKill();
    expect(state.phase).toBe('exploring');
    expect(state.perkOffer).toHaveLength(3);
    expect(new Set(state.perkOffer).size).toBe(3);
    expect(only(events, 'perkOffered')).toHaveLength(1);
    expect(legalActions(state, content).map((action) => action.type)).toEqual([
      'choosePerk',
      'choosePerk',
      'choosePerk',
    ]);
    const blocked = applyAction(state, { type: 'pickCard', column: 1 }, content);
    expect(blocked.ok ? null : blocked.error.code).toBe('perk_pending');
  });

  test('tawaran tidak muncul di tengah battle, hanya setelah battle selesai', () => {
    const entered = enter(content, ['m_kecil', 'm_lemah', 'koin'], {}, 0, 'tengah');
    expect(entered.state.phase).toBe('battle');
    const fought = play(entered.state, content, attack(0));
    // Musuh utama kalah dan naik level, tetapi masih ada bala bantuan yang menunggu.
    expect(fought.state.phase).toBe('battle');
    expect(fought.state.hero.perkPoints).toBe(1);
    expect(fought.state.perkOffer).toBeNull();
  });

  test('tawaran tidak memuat perk yang sudah dimiliki atau perk kelas lain', () => {
    for (let i = 0; i < 40; i++) {
      const { state } = afterKill({ perks: ['p_koin'] }, `tawar-${i}`);
      expect(state.perkOffer).not.toContain('p_koin');
      expect(state.perkOffer).not.toContain('p_kelas');
    }
  });

  test('perk khusus kelas hanya ditawarkan kepada kelasnya', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const { state } = afterKill({ classId: 'kelas_uji' }, `kelas-${i}`);
      for (const id of state.perkOffer ?? []) seen.add(id);
    }
    expect(seen.has('p_kelas')).toBe(true);
  });

  test('tawaran ditentukan seed: state dan seed yang sama menawarkan hal yang sama', () => {
    const a = afterKill({}, 'sama');
    const b = afterKill({}, 'sama');
    expect(a.state.perkOffer).toEqual(b.state.perkOffer);
    const others = new Set(
      Array.from({ length: 30 }, (_, i) => afterKill({}, `beda-${i}`).state.perkOffer?.join()),
    );
    expect(others.size).toBeGreaterThan(1);
  });

  test('perk yang lebih langka lebih jarang ditawarkan', () => {
    let common = 0;
    let rare = 0;
    for (let i = 0; i < 400; i++) {
      for (const id of afterKill({}, `langka-${i}`).state.perkOffer ?? []) {
        const rarity = content.perk(id).rarity;
        if (rarity === 'common') common += 1;
        if (rarity === 'rare') rare += 1;
      }
    }
    // 4 perk biasa dan 1 perk langka umum (p_kelas tersaring): peluang per perk langka lebih kecil.
    expect(common / 4).toBeGreaterThan(rare / 1);
  });

  test('kalau perk yang bisa ditawarkan lebih sedikit dari 3, semuanya ditawarkan', () => {
    const all = perks.filter((p) => p.classId === undefined).map((p) => p.id);
    const { state } = afterKill({ perks: all.slice(0, all.length - 2) });
    expect(state.perkOffer).toHaveLength(2);
  });

  test('kalau tidak ada perk yang tersisa, poinnya hangus dan tidak ada tawaran', () => {
    const everything = perks.map((p) => p.id);
    const { state } = afterKill({ perks: everything });
    expect(state.perkOffer).toBeNull();
    expect(state.hero.perkPoints).toBe(0);
    expect(legalActions(state, content).some((action) => action.type === 'pickCard')).toBe(true);
  });
});

describe('memilih perk (#20)', () => {
  const choose = (perkId: string) => ({ type: 'choosePerk' as const, perkId });

  test('perk yang dipilih langsung berlaku, dan tawaran tertutup', () => {
    const { state } = afterKill({}, 'pilih');
    const offered = state.perkOffer ?? [];
    expect(offered.length).toBeGreaterThan(0);
    const picked = offered[0] as string;
    const result = mustApply(state, choose(picked), content);
    expect(result.state.hero.perks).toEqual([picked]);
    expect(result.state.perkOffer).toBeNull();
    expect(result.state.hero.perkPoints).toBe(0);
    expect(only(result.events, 'perkChosen')).toEqual([{ type: 'perkChosen', perkId: picked }]);
    expect(legalActions(result.state, content).some((a) => a.type === 'pickCard')).toBe(true);
  });

  test('aturan perk menyala: perk koin menambah 2 koin tiap mengambil kartu koin', () => {
    const base = enter(content, ['koin', 'koin', 'koin'], { perks: ['p_koin'] }, 1);
    // Kartu koin fixture bernilai 4; perk menambah 2.
    expect(base.state.hero.coins).toBe(6);
    const without = enter(content, ['koin', 'koin', 'koin'], {}, 1);
    expect(without.state.hero.coins).toBe(4);
  });

  test('perk dengan gain menjalankan efeknya sekali: HP maksimum +8', () => {
    const state = tweak(enter(content, ['koin', 'koin', 'koin']).state, (draft) => {
      draft.perkOffer = ['p_nyawa'];
      draft.hero.perkPoints = 1;
    });
    const { state: after } = play(state, content, choose('p_nyawa'));
    expect(after.hero.maxHp).toBe(38);
    expect(after.hero.hp).toBe(38);
    expect(after.hero.perks).toEqual(['p_nyawa']);
  });

  test('perk dengan bonus stat menambah stat efektif tanpa mengubah stat dasar', () => {
    const state = enter(content, ['koin', 'koin', 'koin'], { perks: ['p_kuat'] }).state;
    expect(state.hero.stats.strength).toBe(2);
    expect(heroStat(state.hero, content, 'strength')).toBe(4);
  });

  test('bonus perk ikut dalam damage serangan', () => {
    const bare = enter(content, KILL_ROW, {}, 1, 'dmg').state;
    const buffed = enter(content, KILL_ROW, { perks: ['p_kuat'] }, 1, 'dmg').state;
    const roll = (state: typeof bare) =>
      only(mustApply(state, attack(), content).events, 'diceRolled')[0];
    expect(roll(buffed)?.modifier).toBe((roll(bare)?.modifier ?? 0) + 2);
  });

  test('perk yang tidak ditawarkan ditolak, begitu pula memilih tanpa tawaran', () => {
    const { state } = afterKill({}, 'tolak');
    const notOffered = ['p_koin', 'p_nyawa', 'p_kuat', 'p_akal', 'p_pelajar'].find(
      (id) => !state.perkOffer?.includes(id),
    );
    expect(notOffered).toBeDefined();
    expect(checkAction(state, choose(notOffered as string), content)?.code).toBe('invalid_perk');

    const none = enter(content, ['koin', 'koin', 'koin']).state;
    expect(checkAction(none, choose('p_koin'), content)?.code).toBe('no_perk_offer');
  });

  test('dua poin perk ditawarkan satu per satu, dan tawaran kedua tidak memuat pilihan pertama', () => {
    const state = tweak(enter(content, KILL_ROW).state, (draft) => {
      draft.hero.xp = 10;
    });
    const first = play(state, content, attack()).state;
    expect(first.hero.perkPoints).toBe(2);
    const firstPick = first.perkOffer?.[0] as string;
    const second = mustApply(first, choose(firstPick), content).state;
    expect(second.perkOffer).not.toBeNull();
    expect(second.perkOffer).not.toContain(firstPick);
    const done = mustApply(second, choose(second.perkOffer?.[0] as string), content).state;
    expect(done.perkOffer).toBeNull();
    expect(done.hero.perks).toHaveLength(2);
  });
});

describe('lewati cepat monster lemah (#21)', () => {
  /** Hero berlevel `level` di depan satu monster saja; kolom lain berisi koin. */
  const front = (cardId: string) => ['koin', cardId, 'koin'];
  const stateAt = (level: number, cardId: string) => {
    const base = tweak(enter(content, ['koin', 'koin', 'koin']).state, (draft) => {
      draft.hero.level = level;
      draft.board.rows[0] = front(cardId);
    });
    return base;
  };

  test('tepat di ambang (selisih 3 level): battle dilewati dan hero langsung menang', () => {
    const state = stateAt(4, 'm_lemah');
    expect(isQuickWin(state, content, 1)).toBe(true);
    const result = mustApply(state, { type: 'pickCard', column: 1 }, content);
    expect(result.state.phase).toBe('exploring');
    expect(result.state.battle).toBeNull();
    expect(only(result.events, 'battleSkipped')).toEqual([
      { type: 'battleSkipped', column: 1, monsterId: 'lemah' },
    ]);
    expect(result.events.some((event) => event.type === 'battleStarted')).toBe(false);
    // Papan maju seperti sesudah battle biasa.
    expect(result.state.depth).toBe(state.depth + 1);
    expect(result.state.hero.column).toBe(1);
    expect(result.state.stats.monstersDefeated).toBe(1);
  });

  test('satu level di bawah ambang (selisih 2): battle biasa', () => {
    const state = stateAt(3, 'm_lemah');
    expect(isQuickWin(state, content, 1)).toBe(false);
    const result = mustApply(state, { type: 'pickCard', column: 1 }, content);
    expect(result.state.phase).toBe('battle');
  });

  test('level monster ikut menentukan: monster level 2 baru dilewati di level hero 5', () => {
    expect(isQuickWin(stateAt(4, 'm_sedang'), content, 1)).toBe(false);
    expect(isQuickWin(stateAt(5, 'm_sedang'), content, 1)).toBe(true);
  });

  test('XP dikurangi untuk kemenangan instan, koin tetap penuh', () => {
    const result = mustApply(stateAt(4, 'm_lemah'), { type: 'pickCard', column: 1 }, content);
    // Monster memberi 10 XP; 50 persennya 5.
    expect(only(result.events, 'xpGained')).toEqual([{ type: 'xpGained', amount: 5, xp: 5 }]);
    expect(only(result.events, 'coinsGained')).toEqual([
      { type: 'coinsGained', amount: 3, coins: stateAt(4, 'm_lemah').hero.coins + 3 },
    ]);
  });

  test('XP dari kemenangan instan tidak pernah di bawah 1 selama monsternya memberi XP', () => {
    const tiny = makeContent({
      monsters: [mon('remeh', { xp: 1, coins: 0 })],
      progression: { ...progression, quickWinXpPercent: 10 },
    });
    const state = tweak(enter(tiny, ['koin', 'koin', 'koin']).state, (draft) => {
      draft.hero.level = 9;
      draft.board.rows[0] = ['koin', 'm_remeh', 'koin'];
    });
    const result = mustApply(state, { type: 'pickCard', column: 1 }, tiny);
    expect(only(result.events, 'xpGained')[0]?.amount).toBe(1);
  });

  test('elite tidak pernah dilewati, berapa pun levelnya', () => {
    const state = stateAt(50, 'm_elite_kecil');
    expect(isQuickWin(state, content, 1)).toBe(false);
    expect(mustApply(state, { type: 'pickCard', column: 1 }, content).state.phase).toBe('battle');
  });

  test('boss tidak pernah dilewati', () => {
    const state = tweak(stateAt(50, 'm_lemah'), (draft) => {
      draft.board.rows[0] = [null, 'm_raja', null];
    });
    expect(isQuickWin(state, content, 1)).toBe(false);
  });

  test('monster dengan bala bantuan tidak dilewati, walau levelnya jauh di bawah', () => {
    const state = tweak(stateAt(50, 'm_lemah'), (draft) => {
      draft.board.rows[0] = ['m_lemah', 'm_lemah', 'koin'];
    });
    expect(isQuickWin(state, content, 1)).toBe(false);
    expect(isQuickWin(state, content, 0)).toBe(false);
    // Tanpa tetangga monster, kartu yang sama dilewati.
    const alone = tweak(state, (draft) => {
      draft.board.rows[0] = ['koin', 'm_lemah', 'koin'];
    });
    expect(isQuickWin(alone, content, 1)).toBe(true);
  });

  test('kartu selain monster tidak pernah dilewati cepat', () => {
    const state = stateAt(50, 'm_lemah');
    expect(isQuickWin(state, content, 0)).toBe(false);
  });

  test('kemenangan instan yang menaikkan level langsung menawarkan perk', () => {
    const wide = makeContent({
      monsters: [mon('lemah', { maxHp: 4, xp: 10, coins: 3 })],
      perks,
      classes: content.db.classes,
      skills: SKILLS,
      progression: { ...progression, xpToLevel: [5, 12, 20, 30], quickWinLevelGap: 1 },
    });
    const state = tweak(enter(wide, ['koin', 'koin', 'koin']).state, (draft) => {
      draft.hero.level = 2;
      draft.hero.xp = 9;
      draft.board.rows[0] = ['koin', 'm_lemah', 'koin'];
    });
    const result = mustApply(state, { type: 'pickCard', column: 1 }, wide);
    // 9 + 5 XP melewati ambang 12.
    expect(result.state.hero.level).toBe(3);
    expect(result.state.perkOffer).not.toBeNull();
  });
});
