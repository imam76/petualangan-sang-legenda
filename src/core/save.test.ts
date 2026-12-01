import { describe, expect, test } from 'bun:test';
import { applyAction } from './engine';
import { newHeroProfile } from './profile';
import { PROFILE_VERSION, SAVE_VERSION } from './rules';
import {
  AutoSaver,
  findStateProblem,
  MemorySaveStore,
  migrateSave,
  parseProfile,
  parseSave,
  SAVE_MIGRATIONS,
  type SaveMigration,
  type SaveStore,
  serializeProfile,
  serializeSave,
} from './save';
import { GameSession } from './session';
import type { GameState } from './state';
import { enter, makeContent, mon, mustApply, play, tweak } from './test-kit';

/** Simpan dan lanjutkan run (#26). */

const content = makeContent({
  monsters: [mon('alot', { maxHp: 60, attack: 2 })],
  cards: [{ id: 'pedagang', name: 'Pedagang', kind: 'merchant' }],
  items: [
    {
      id: 'tombak',
      name: 'Tombak',
      kind: 'weapon',
      rarity: 'common',
      price: 10,
      weaponDice: '1d8',
    },
    { id: 'cincin', name: 'Cincin', kind: 'accessory', rarity: 'common', price: 10 },
  ],
});

const roundTrip = (state: GameState) => {
  const result = parseSave(serializeSave(state), content);
  if (!result.ok) throw new Error(result.message);
  return result.state;
};

describe('simpan dan muat', () => {
  test('state yang disimpan lalu dimuat sama persis, di semua fase', () => {
    const exploring = enter(content, ['koin', 'koin', 'koin']).state;
    const battle = enter(content, ['koin', 'm_alot', 'koin'], {}, 1).state;
    const shop = enter(content, ['koin', 'pedagang', 'koin'], { coins: 30 }, 1).state;
    const offering = tweak(exploring, (draft) => {
      draft.perkOffer = [];
    });
    for (const state of [exploring, battle, shop, offering]) {
      expect(roundTrip(state)).toEqual(state);
    }
    expect(battle.phase).toBe('battle');
    expect(shop.phase).toBe('shop');
  });

  test('menutup tab di tengah battle lalu membukanya melanjutkan di giliran yang sama', () => {
    const entered = enter(content, ['koin', 'm_alot', 'koin'], {}, 1, 'tengah').state;
    // Satu aksi sudah dipakai: tinggal satu aksi di giliran ini.
    const midTurn = mustApply(entered, { type: 'attack', target: 1 }, content).state;
    expect(midTurn.battle?.actionsLeft).toBe(1);

    const restored = roundTrip(midTurn);
    expect(restored.battle?.round).toBe(midTurn.battle?.round);
    expect(restored.battle?.actionsLeft).toBe(1);

    // Meneruskan dari save menghasilkan hal yang persis sama dengan tanpa menutup tab,
    // termasuk lemparan dadu (state RNG ikut tersimpan).
    const next = [
      { type: 'attack' as const, target: 1 },
      { type: 'defend' as const },
      { type: 'endTurn' as const },
    ];
    const live = play(midTurn, content, ...next);
    const reloaded = play(restored, content, ...next);
    expect(reloaded.state).toEqual(live.state);
    expect(reloaded.events).toEqual(live.events);
  });

  test('toko yang sedang dibuka dilanjutkan dengan stok yang sama', () => {
    const shop = enter(content, ['koin', 'pedagang', 'koin'], { coins: 99 }, 1, 'toko').state;
    expect(roundTrip(shop).shop).toEqual(shop.shop);
  });

  test('save berisi nomor versi dan penanda game', () => {
    const parsed = JSON.parse(serializeSave(enter(content, ['koin', 'koin', 'koin']).state));
    expect(parsed).toMatchObject({ game: 'petualangan-sang-legenda', version: SAVE_VERSION });
  });
});

describe('save yang rusak ditangani tanpa crash', () => {
  const valid = serializeSave(enter(content, ['koin', 'koin', 'koin']).state);
  const problem = (raw: string | null) => {
    const result = parseSave(raw, content);
    return result.ok ? 'ok' : result.problem;
  };

  test('kosong, bukan JSON, terpotong, atau bukan save game ini', () => {
    expect(problem(null)).toBe('empty');
    expect(problem('')).toBe('empty');
    expect(problem('{bukan json')).toBe('corrupt');
    expect(problem(valid.slice(0, valid.length - 20))).toBe('corrupt');
    expect(problem('[1,2,3]')).toBe('corrupt');
    expect(problem('{"version":1,"state":{}}')).toBe('corrupt');
    expect(problem(JSON.stringify({ game: 'lain', version: 1, state: {} }))).toBe('corrupt');
  });

  const withState = (change: (draft: Record<string, unknown>) => void) => {
    const parsed = JSON.parse(valid) as { state: Record<string, unknown> };
    change(parsed.state);
    return JSON.stringify(parsed);
  };

  test('state yang bentuknya salah ditolak sebagai tidak sah, dengan alasan yang jelas', () => {
    expect(problem(withState((state) => delete state.hero))).toBe('invalid');
    expect(problem(withState((state) => (state.hero = 'hero')))).toBe('invalid');
    expect(problem(withState((state) => (state.phase = 'melayang')))).toBe('invalid');
    expect(problem(withState((state) => (state.rng = { a: 1 })))).toBe('invalid');
    const result = parseSave(
      withState((state) => (state.phase = 'melayang')),
      content,
    );
    expect(result.ok ? '' : result.message).toContain('melayang');
  });

  test('rujukan ke konten yang sudah tidak ada ditolak', () => {
    const hero = (state: Record<string, unknown>) => state.hero as Record<string, unknown>;
    expect(problem(withState((state) => (hero(state).consumables = ['hantu'])))).toBe('invalid');
    expect(problem(withState((state) => (hero(state).perks = ['hantu'])))).toBe('invalid');
    expect(problem(withState((state) => (hero(state).classId = 'hantu')))).toBe('invalid');
    expect(problem(withState((state) => (state.regionId = 'hantu')))).toBe('invalid');
    expect(
      problem(
        withState((state) => {
          (state.board as { rows: unknown[] }).rows = [['hantu', null, null]];
        }),
      ),
    ).toBe('invalid');
  });

  test('fase dan isinya harus cocok', () => {
    expect(problem(withState((state) => (state.phase = 'battle')))).toBe('invalid');
    expect(problem(withState((state) => (state.phase = 'shop')))).toBe('invalid');
    expect(problem(withState((state) => (state.phase = 'ended')))).toBe('invalid');
  });

  test('HP di luar batas ditolak', () => {
    const hero = (state: Record<string, unknown>) => state.hero as Record<string, unknown>;
    expect(problem(withState((state) => (hero(state).hp = 999)))).toBe('invalid');
    expect(problem(withState((state) => (hero(state).hp = -1)))).toBe('invalid');
    expect(problem(withState((state) => (hero(state).hp = 1.5)))).toBe('invalid');
  });

  test('pemeriksa tidak pernah melempar error, apa pun masukannya', () => {
    for (const junk of [null, undefined, 0, 'x', [], {}, { hero: null }, { board: [] }]) {
      expect(() => findStateProblem(junk, content)).not.toThrow();
      expect(findStateProblem(junk, content)).not.toBeNull();
    }
  });
});

describe('versi skema dan migrasi', () => {
  /** Skema "lama" menyimpan koin sebagai `hero.gold`; skema baru menamainya `hero.coins`. */
  const renameGold: SaveMigration = {
    from: 1,
    migrate: (state) => {
      const copy = JSON.parse(JSON.stringify(state)) as { hero: Record<string, unknown> };
      copy.hero.coins = copy.hero.gold;
      delete copy.hero.gold;
      return copy;
    },
  };
  /** Skema berikutnya menambah satu hal lagi, supaya rantai dua langkah bisa diuji. */
  const addThird: SaveMigration = {
    from: 2,
    migrate: (state) => ({ ...(state as object), migratedTwice: true }),
  };

  const COINS = enter(content, ['koin', 'koin', 'koin'], { coins: 17 }).state.hero.coins;
  const oldSave = (version: number) => {
    const state = enter(content, ['koin', 'koin', 'koin'], { coins: 17 }).state;
    const parsed = JSON.parse(serializeSave(state)) as {
      version: number;
      state: { hero: Record<string, unknown> };
    };
    parsed.version = version;
    parsed.state.hero.gold = parsed.state.hero.coins;
    delete parsed.state.hero.coins;
    return JSON.stringify(parsed);
  };

  test('save versi lama dinaikkan ke versi berikutnya lewat migrasinya', () => {
    const result = parseSave(oldSave(1), content, [renameGold], 2);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.migratedFrom).toBe(1);
    expect(result.state.hero.coins).toBe(COINS);
    expect('gold' in result.state.hero).toBe(false);
  });

  test('migrasi berantai dijalankan berurutan sampai versi tujuan', () => {
    const migrated = migrateSave(1, { hero: { gold: 5 } }, content, [renameGold, addThird], 3);
    expect(migrated).toEqual({
      ok: true,
      state: { hero: { coins: 5 }, migratedTwice: true },
    });
  });

  test('save yang sudah versi terbaru tidak dimigrasikan', () => {
    const result = parseSave(
      serializeSave(enter(content, ['koin', 'koin', 'koin']).state),
      content,
    );
    expect(result.ok && result.migratedFrom).toBeNull();
  });

  test('tanpa migrasi yang diperlukan, save ditolak dengan alasan yang jelas', () => {
    const result = parseSave(oldSave(1), content, [], 2);
    expect(result).toMatchObject({ ok: false, problem: 'no_migration' });
    expect(result.ok ? '' : result.message).toContain('1');
  });

  test('save dari versi game yang lebih baru ditolak, bukan ditebak', () => {
    const raw = JSON.parse(serializeSave(enter(content, ['koin', 'koin', 'koin']).state));
    raw.version = SAVE_VERSION + 1;
    expect(parseSave(JSON.stringify(raw), content)).toMatchObject({
      ok: false,
      problem: 'too_new',
    });
  });

  test('nomor versi yang tidak sah ditolak', () => {
    for (const version of [0, -1, 1.5, '1', null]) {
      const raw = JSON.parse(serializeSave(enter(content, ['koin', 'koin', 'koin']).state));
      raw.version = version;
      expect(parseSave(JSON.stringify(raw), content)).toMatchObject({
        ok: false,
        problem: 'corrupt',
      });
    }
  });

  test('save versi 2 (sebelum hero dibawa terus) dimuat dengan keberangkatan dari bekal awal hero', () => {
    // Run lama selalu dimulai dari hero baru, jadi kalah di run itu kembali ke bekal awalnya.
    const state = enter(content, ['koin', 'koin', 'koin'], { level: 3, coins: 40 }).state;
    const raw = JSON.parse(serializeSave(state));
    raw.version = 2;
    delete raw.state.departure;
    const result = parseSave(JSON.stringify(raw), content);
    if (!result.ok) throw new Error(result.message);
    expect(result.migratedFrom).toBe(2);
    expect(result.state.hero).toEqual(state.hero);
    expect(result.state.departure).toEqual({
      hero: newHeroProfile({ name: state.hero.name }, content),
      coinsSpent: 0,
      used: {},
    });
  });

  test('save versi 5 (tiga slot perlengkapan) dimuat dengan tujuh slot; aksesori pindah ke aksesori 1', () => {
    const state = tweak(enter(content, ['koin', 'koin', 'koin']).state, (draft) => {
      draft.hero.equipment.weapon = 'tombak';
      draft.hero.equipment.accessory1 = 'cincin';
    });
    const raw = JSON.parse(serializeSave(state));
    raw.version = 5;
    for (const hero of [raw.state.hero, raw.state.departure.hero]) {
      const { weapon, armor, accessory1 } = hero.equipment;
      hero.equipment = { weapon, armor, accessory: accessory1 };
    }
    const result = parseSave(JSON.stringify(raw), content);
    if (!result.ok) throw new Error(result.message);
    expect(result.migratedFrom).toBe(5);
    expect(result.state.hero.equipment).toEqual(state.hero.equipment);
    expect(result.state.departure.hero.equipment).toEqual(state.departure.hero.equipment);
  });

  test('versi terkini adalah 6, dan tiap versi lama punya migrasi ke versi berikutnya', () => {
    // Saat skema berubah, naikkan SAVE_VERSION dan tambahkan migrasinya; test ini menunjuk kewajiban itu.
    expect(SAVE_VERSION).toBe(6);
    for (let version = 1; version < SAVE_VERSION; version++) {
      expect(SAVE_MIGRATIONS.some((migration) => migration.from === version)).toBe(true);
    }
  });
});

describe('profil hero (#67)', () => {
  test('profil disimpan lalu dibaca sama persis; yang rusak, terlalu baru, atau tidak cocok dilaporkan tanpa crash', () => {
    const profile = {
      hero: newHeroProfile({ name: 'Ayu' }, content),
      endings: [],
      quests: [],
      storage: { materials: {} },
    };
    const raw = serializeProfile(profile);
    expect(parseProfile(raw, content)).toEqual({ ok: true, profile, migratedFrom: null });

    const problem = (text: string | null) => {
      const result = parseProfile(text, content);
      return result.ok ? 'ok' : result.problem;
    };
    const edited = (change: (envelope: { version: number; profile: { hero: object } }) => void) => {
      const envelope = JSON.parse(raw);
      change(envelope);
      return JSON.stringify(envelope);
    };
    expect(problem(null)).toBe('empty');
    expect(problem('{rusak')).toBe('corrupt');
    // Save run dan profil tidak bisa tertukar.
    expect(problem(serializeSave(enter(content, ['koin', 'koin', 'koin']).state))).toBe('corrupt');
    expect(parseSave(raw, content)).toMatchObject({ ok: false, problem: 'corrupt' });
    expect(problem(edited((envelope) => (envelope.version = PROFILE_VERSION + 1)))).toBe('too_new');
    // Profil versi 1 (sebelum quest dan gudang) dimuat dengan daftar quest dan gudang yang masih kosong.
    const oldProfile = parseProfile(
      edited((envelope) => {
        envelope.version = 1;
        delete (envelope.profile as { quests?: unknown }).quests;
      }),
      content,
    );
    expect(oldProfile).toMatchObject({
      ok: true,
      profile: { quests: [], storage: { materials: {} } },
      migratedFrom: 1,
    });
    expect(
      problem(edited((envelope) => Object.assign(envelope.profile.hero, { perks: ['hantu'] }))),
    ).toBe('invalid');
  });
});

describe('simpan otomatis', () => {
  const newSession = () =>
    new GameSession(content, enter(content, ['koin', 'm_alot', 'koin'], {}, 1).state);

  test('tiap action yang diterima menyimpan state terbarunya', async () => {
    const store = new MemorySaveStore();
    const saver = new AutoSaver(store);
    const session = newSession();
    saver.attach(session);
    session.dispatch({ type: 'attack', target: 1 });
    await saver.flush();
    expect(roundTripRaw(store.data)).toEqual(session.state);
    session.dispatch({ type: 'defend' });
    await saver.flush();
    expect(roundTripRaw(store.data)).toEqual(session.state);
  });

  test('action yang ditolak tidak menyimpan apa pun', async () => {
    const store = new MemorySaveStore();
    const saver = new AutoSaver(store);
    const session = newSession();
    saver.attach(session);
    const result = session.dispatch({ type: 'pickCard', column: 0 });
    await saver.flush();
    expect(result.ok).toBe(false);
    expect(store.data).toBeNull();
  });

  test('run yang berakhir menghapus save, jadi "Lanjutkan" tidak menawarkan run yang sudah selesai', async () => {
    const store = new MemorySaveStore('save lama');
    const saver = new AutoSaver(store);
    const lost = tweak(enter(content, ['koin', 'm_alot', 'koin'], {}, 1).state, (draft) => {
      draft.hero.hp = 1;
    });
    const session = new GameSession(content, lost);
    saver.attach(session);
    for (let i = 0; i < 50 && session.state.phase !== 'ended'; i++) {
      session.dispatch({ type: 'endTurn' });
    }
    await saver.flush();
    expect(session.state.phase).toBe('ended');
    expect(store.data).toBeNull();
  });

  test('penyimpanan yang lambat: penulisan berurutan dan yang terbaru menang', async () => {
    const writes: string[] = [];
    let release: (() => void) | null = null;
    const slow: SaveStore = {
      read: async () => null,
      clear: async () => {},
      write: (data) =>
        new Promise<void>((resolve) => {
          writes.push(data);
          release = resolve;
        }),
    };
    const saver = new AutoSaver(slow);
    const session = newSession();
    saver.attach(session);
    session.dispatch({ type: 'attack', target: 1 });
    session.dispatch({ type: 'defend' });
    session.dispatch({ type: 'endTurn' });
    // Hanya satu penulisan berjalan; dua sisanya melebur menjadi yang terbaru.
    expect(writes).toHaveLength(1);
    (release as (() => void) | null)?.();
    await Promise.resolve();
    await Promise.resolve();
    expect(writes).toHaveLength(2);
    (release as (() => void) | null)?.();
    await saver.flush();
    expect(roundTripRaw(writes.at(-1) ?? null)).toEqual(session.state);
  });

  test('penyimpanan yang gagal dilaporkan dan tidak menjatuhkan permainan', async () => {
    const errors: unknown[] = [];
    const broken: SaveStore = {
      read: async () => null,
      clear: async () => {},
      write: async () => {
        throw new Error('disk penuh');
      },
    };
    const saver = new AutoSaver(broken, (error) => errors.push(error));
    const session = newSession();
    saver.attach(session);
    expect(session.dispatch({ type: 'attack', target: 1 }).ok).toBe(true);
    await saver.flush();
    expect(errors).toHaveLength(1);
    expect(session.dispatch({ type: 'defend' }).ok).toBe(true);
  });

  test('penulisan pertama terjadi seketika (sinkron), supaya tab yang langsung ditutup tidak kehilangan langkah', () => {
    let written = false;
    const store: SaveStore = {
      read: async () => null,
      clear: async () => {},
      write: async () => {
        written = true;
      },
    };
    const saver = new AutoSaver(store);
    saver.save(enter(content, ['koin', 'koin', 'koin']).state);
    expect(written).toBe(true);
  });

  test('state yang dimuat bisa langsung dilanjutkan memakai action', () => {
    const state = roundTrip(enter(content, ['koin', 'm_alot', 'koin'], {}, 1).state);
    expect(applyAction(state, { type: 'attack', target: 1 }, content).ok).toBe(true);
  });
});

function roundTripRaw(raw: string | null): GameState {
  const result = parseSave(raw, content);
  if (!result.ok) throw new Error(result.message);
  return result.state;
}
