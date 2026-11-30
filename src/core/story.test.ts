import { describe, expect, test } from 'bun:test';
import type { Action } from './actions';
import { parseCondition } from './condition';
import { applyAction, createGame, legalActions } from './engine';
import { heroStat } from './hero';
import { parseSave, serializeSave } from './save';
import type { GameState } from './state';
import { parseChoiceTags } from './story';
import { fakeRunner, fakeStory } from './story-kit';
import { enter, makeContent, mon, mustApply, play, tweak, types } from './test-kit';

/**
 * Cerita di core, dengan naskah tiruan (`story-kit.ts`): jalannya kartu event,
 * alur beat di papan, dan benda cerita. Naskah Ink yang asli ikut dimainkan test
 * run penuh di `tests/`.
 */
const content = makeContent({
  storyRunner: fakeRunner,
  monsters: [mon('penjaga', { maxHp: 3, attack: 1, xp: 2, coins: 1 })],
  items: [
    {
      id: 'cincin',
      name: 'Cincin Uji',
      kind: 'relic',
      rarity: 'common',
      price: 0,
      keepsake: true,
      activeWhen: { minLevel: 2 },
      bonuses: { strength: 3 },
    },
    { id: 'jimat', name: 'Jimat', kind: 'relic', rarity: 'common', price: 5, bonuses: { wit: 1 } },
  ],
  endings: [{ id: 'damai', name: 'Damai', description: 'Semua pulang dengan selamat.' }],
  stories: [
    fakeStory(
      'gerbang',
      {
        mulai: {
          lines: ['Sebuah gerbang tua.', { text: '"Siapa?"', tags: ['pembicara: Penjaga'] }],
          choices: [
            { text: 'Sapa', to: 'sapa' },
            { text: 'Pakai cincin', tags: ['syarat: item=cincin'], to: 'akhir' },
            { text: 'Bujuk', tags: ['uji: karisma 10'], to: 'bujuk' },
            { text: 'Dobrak', tags: ['syarat: muat=cincin', 'lawan: penjaga'], to: 'hadiah' },
          ],
        },
        sapa: {
          calls: [
            ['set_flag', 'bertemu', 1],
            ['beri_koin', 5],
          ],
          lines: ['Ia mengangguk.'],
          choices: [{ text: 'Pamit', to: 'akhir' }],
        },
        bujuk: { branch: { call: ['lolos'], yes: 'luluh', no: 'ditolak' } },
        luluh: { lines: ['Ia luluh.'] },
        ditolak: { calls: [['luka', 3]], lines: ['Ia mendorongmu.'] },
        hadiah: { calls: [['beri_item', 'cincin']], lines: ['Gerbang terbuka.'] },
        akhir: { calls: [['tamat', 'damai']], lines: ['Kamu pulang.'] },
      },
      { flagsWritten: ['bertemu'] },
    ),
    fakeStory('singkat', { mulai: { lines: ['Lewat saja.'] } }),
  ],
  cards: [
    { id: 'c_gerbang', name: 'Gerbang Tua', kind: 'event', storyId: 'gerbang' },
    { id: 'c_singkat', name: 'Singkat', kind: 'event', storyId: 'singkat' },
  ],
  regions: [
    {
      id: 'kisah',
      name: 'Kisah',
      length: 6,
      acts: [
        { id: 'siang', name: 'Siang', fromRow: 0 },
        { id: 'senja', name: 'Senja', fromRow: 3, mood: 'senja' },
      ],
      deck: [
        { cardId: 'koin', weight: 3 },
        { cardId: 'ramuan', weight: 1 },
      ],
      beats: [
        { id: 'pembuka', cardId: 'c_singkat' },
        { id: 'senja', cardId: 'c_gerbang', when: { act: 'senja' } },
        { id: 'naik', cardId: 'c_singkat', when: { flags: { bertemu: true }, minLevel: 2 } },
      ],
      finalCardId: 'c_singkat',
    },
  ],
});

const choose = (index: number): Action => ({ type: 'chooseEvent', index });
const leave: Action = { type: 'leaveEvent' };
const openGate = (hero = {}, seed?: string) =>
  enter(content, ['koin', 'c_gerbang', 'koin'], hero, 1, seed);
const errorOf = (state: GameState, action: Action) => {
  const result = applyAction(state, action, content);
  return result.ok ? null : result.error;
};

describe('kartu event', () => {
  test('cerita berjalan sampai pilihan pertama; papan menunggu, dan pilihan terkunci ditolak dengan alasannya', () => {
    const { state, events } = openGate();
    expect(state.phase).toBe('event');
    expect(state.depth).toBe(0);
    expect(state.event?.lines).toEqual([
      { text: 'Sebuah gerbang tua.', tags: [] },
      { text: '"Siapa?"', tags: ['pembicara: Penjaga'] },
    ]);
    expect(types(events)).toEqual(['cardPicked', 'eventStarted', 'eventText', 'eventText']);
    // Yang sah hanya pilihan yang terbuka; memilih kartu atau menutup event belum boleh.
    expect(legalActions(state, content)).toEqual([choose(0), choose(2), choose(3)]);
    expect(errorOf(state, choose(1))).toMatchObject({
      code: 'choice_locked',
      message: 'Pilihan itu terkunci: Perlu Cincin Uji.',
    });
    expect(errorOf(state, { type: 'pickCard', column: 1 })?.code).toBe('in_event');
    expect(errorOf(state, leave)?.code).toBe('event_not_ended');
  });

  test('pilihan mengubah game lewat naskah, dan menutup event yang tamat memajukan papan', () => {
    const told = play(openGate().state, content, choose(0));
    expect(told.state.flags).toEqual({ bertemu: 1 });
    expect(told.state.hero.coins).toBe(5);
    expect(told.state.event?.lines.at(-1)?.text).toBe('Ia mengangguk.');

    // Pilihan "Pamit" memanggil tamat(): menutup event mengakhiri run dengan akhir cerita itu.
    const { state, events } = play(told.state, content, choose(0), leave);
    expect(state).toMatchObject({ phase: 'ended', outcome: 'won', ending: 'damai', event: null });
    expect(types(events).slice(-3)).toEqual(['eventClosed', 'endingReached', 'runEnded']);
  });

  test('uji: dadu menentukan cabang; gagal tetap lanjut, dengan harga yang menembus Perisai', () => {
    const tries = Array.from({ length: 40 }, (_, index) =>
      play(openGate({ shield: 5 }, `uji-${index}`).state, content, choose(2)),
    );
    const passed = tries.find(({ state }) => state.event?.lastCheck === true);
    const failed = tries.find(({ state }) => state.event?.lastCheck === false);
    if (!passed || !failed) throw new Error('40 seed seharusnya memuat berhasil dan gagal');
    expect(types(passed.events)).toContain('skillCheckResolved');
    expect(passed.state.event?.lines.at(-1)?.text).toBe('Ia luluh.');
    expect(failed.state.event?.lines.at(-1)?.text).toBe('Ia mendorongmu.');
    expect(failed.state.hero).toMatchObject({ hp: 27, shield: 5 });
    expect(mustApply(failed.state, leave, content).state.phase).toBe('exploring');
  });

  test('lawan: battle dulu; naskah lanjut sesudah menang, dan papan baru maju saat event ditutup', () => {
    let state = play(openGate().state, content, choose(3)).state;
    expect(state.battle).toMatchObject({ origin: 'event', column: 1 });
    expect(state.event?.pendingChoice).toBe(3);
    for (let guard = 0; guard < 40 && state.phase === 'battle'; guard++) {
      state = mustApply(state, { type: 'attack', target: 1 }, content).state;
    }
    expect(state.phase).toBe('event');
    expect(state.depth).toBe(0);
    expect(state.event).toMatchObject({ pendingChoice: null, ended: true });
    expect(state.hero.items).toEqual(['cincin']);
    expect(mustApply(state, leave, content).state.depth).toBe(1);
  });

  test('save di tengah event dan di tengah battle dari event termuat sama persis', () => {
    const inEvent = play(openGate().state, content, choose(0)).state;
    const inBattle = play(openGate().state, content, choose(3)).state;
    for (const state of [inEvent, inBattle]) {
      const loaded = parseSave(serializeSave(state), content);
      expect(loaded.ok && loaded.state).toEqual(state);
    }
  });

  test('salah tulis di tag dan syarat ditolak saat dibaca', () => {
    expect(parseCondition('level>=5, flag:bertemu, item=cincin')).toEqual({
      minLevel: 5,
      flags: { bertemu: true },
      items: ['cincin'],
    });
    expect(() => parseCondition('akal>3')).toThrow('tidak dikenal');
    expect(() => parseChoiceTags(['uji: pintar sulit'])).toThrow('stat tidak dikenal');
    expect(() => parseChoiceTags(['lawan: Tikus Besar'])).toThrow('id monster');
  });
});

describe('alur cerita di papan (beat)', () => {
  /** Ambil action sah pertama sampai `stop` terpenuhi; mengembalikan state saat itu. */
  const playUntil = (from: GameState, stop: (state: GameState) => boolean) => {
    let state = from;
    for (let guard = 0; guard < 200 && !stop(state) && state.phase !== 'ended'; guard++) {
      const [action] = legalActions(state, content);
      if (!action) throw new Error('tidak ada action sah');
      state = mustApply(state, action, content).state;
    }
    return state;
  };

  test('beat muncul sebagai baris terdepan begitu syaratnya terpenuhi, sekali saja, tanpa menambah depth', () => {
    const start = createGame({ seed: 'alur', regionId: 'kisah' }, content);
    // Cerita pembuka: sendirian di kolom tengah, di depan tiga baris biasa.
    expect(start.board.rows[0]).toEqual([null, 'c_singkat', null]);
    expect(start.board).toMatchObject({ storyRow: 'pembuka' });
    expect(start.board.rows).toHaveLength(4);

    const afterOpening = playUntil(start, (state) => state.board.storyRow === null);
    expect(afterOpening.depth).toBe(0);
    expect(afterOpening.board.rows).toHaveLength(3);

    // Babak senja mulai di baris 3: di situlah beat berikutnya muncul.
    const dusk = playUntil(afterOpening, (state) => state.board.storyRow !== null);
    expect(dusk).toMatchObject({ depth: 3, board: { storyRow: 'senja' } });

    // Beat ketiga menunggu flag dari cerita senja dan level 2.
    const met = play(dusk, content, { type: 'pickCard', column: 1 }, choose(3)).state;
    const won = playUntil(met, (state) => state.phase !== 'battle');
    const told = tweak(mustApply(won, leave, content).state, (draft) => {
      draft.flags.bertemu = 1;
    });
    expect(told.board.storyRow).toBeNull();
    const leveled = tweak(told, (draft) => {
      draft.hero.level = 2;
    });
    const next = playUntil(leveled, (state) => state.board.storyRow !== null);
    expect(next.board.storyRow).toBe('naik');
    expect(next.depth).toBe(told.depth + 1);

    const end = playUntil(next, () => false);
    expect(end).toMatchObject({ phase: 'ended', outcome: 'won' });
    expect(end.beats).toEqual(['pembuka', 'senja', 'naik']);
  });

  test('benda cerita: memakan slot jimat, tas boleh diatur di tengah cerita, dan kemampuannya tertidur sampai syaratnya terpenuhi', () => {
    const full = tweak(openGate().state, (draft) => {
      draft.hero.items = ['jimat', 'jimat', 'jimat', 'jimat'];
    });
    // Slot penuh: pemberian cerita terkunci sampai pemain membuang sesuatu.
    expect(errorOf(full, choose(3))?.message).toContain('Perlu slot kosong untuk Cincin Uji');
    const roomy = mustApply(full, { type: 'discard', itemId: 'jimat' }, content).state;
    let state = mustApply(roomy, choose(3), content).state;
    for (let guard = 0; guard < 40 && state.phase === 'battle'; guard++) {
      state = mustApply(state, { type: 'attack', target: 1 }, content).state;
    }
    state = mustApply(state, leave, content).state;
    expect(state.hero.items).toEqual(['jimat', 'jimat', 'jimat', 'cincin']);
    // Benda cerita boleh dibuang; cerita yang membutuhkannya ikut tertutup.
    expect(errorOf(state, { type: 'discard', itemId: 'cincin' })).toBeNull();

    const base = heroStat({ ...state.hero, items: [] }, content, 'strength');
    expect(heroStat(state.hero, content, 'strength')).toBe(base);
    expect(heroStat({ ...state.hero, level: 2 }, content, 'strength')).toBe(base + 3);
  });
});
