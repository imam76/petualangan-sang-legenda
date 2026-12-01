import { describe, expect, test } from 'bun:test';
import { createGame } from './engine';
import { settleProfile } from './profile';
import type { GameState } from './state';
import { makeContent, play, tweak } from './test-kit';

/** Quest: berurutan, muncul dengan peluang, boleh dilewati, selesai sekali (#78). */

const content = makeContent({
  cards: [
    { id: 'q_mulai', name: 'Mulai', kind: 'coin', coins: 1 },
    { id: 'q_tutup', name: 'Tutup', kind: 'coin', coins: 1 },
    { id: 'q_lanjut', name: 'Lanjut', kind: 'coin', coins: 1 },
  ],
  // Wilayah tanpa kartu penutup: selesai begitu baris terakhirnya dilewati.
  regions: [
    {
      id: 'ladang',
      name: 'Ladang',
      length: 6,
      deck: [
        { cardId: 'koin', weight: 3 },
        { cardId: 'perisai', weight: 2 },
        { cardId: 'ramuan', weight: 1 },
      ],
    },
  ],
  quests: [
    {
      id: 'misi',
      name: 'Misi',
      regionId: 'ladang',
      startCardId: 'q_mulai',
      closingCardId: 'q_tutup',
      chance: 50,
      when: { fromRow: 2, toRow: 3 },
    },
    // Quest kedua baru muncul sesudah quest pertama selesai.
    {
      id: 'lanjutan',
      name: 'Lanjutan',
      regionId: 'ladang',
      startCardId: 'q_lanjut',
      chance: 100,
      after: 'misi',
    },
  ],
});

const start = (seed: string, questsDone: string[] = []) =>
  createGame({ seed, regionId: 'ladang', questsDone }, content);
/** Nomor baris (0 = baris pertama) tempat `cardId` berada, di papan dan di dek. */
const rowsWith = (state: GameState, cardId: string) =>
  [...state.board.rows, ...state.board.deck].flatMap((row, index) =>
    row.flatMap((id) => (id === cardId ? [index] : [])),
  );
const SEEDS = Array.from({ length: 400 }, (_, i) => `quest-${i}`);

describe('quest (#78)', () => {
  test('kartu pembuka muncul sesuai peluangnya, hanya di baris yang diizinkan, paling banyak sekali per run', () => {
    let appeared = 0;
    for (const seed of SEEDS) {
      const rows = rowsWith(start(seed), 'q_mulai');
      expect(rows.length).toBeLessThanOrEqual(1);
      for (const row of rows) expect([2, 3]).toContain(row);
      appeared += rows.length;
    }
    expect(appeared / SEEDS.length).toBeGreaterThan(0.4);
    expect(appeared / SEEDS.length).toBeLessThan(0.6);
  });

  test('melewati kartu pembuka tidak memicu apa pun; mengambilnya memulai quest, dan penutupnya menunggu di akhir wilayah', () => {
    const offered = tweak(start('ambil'), (draft) => {
      draft.board.rows[0] = ['q_mulai', 'koin', 'koin'];
    });
    const skipped = play(offered, content, { type: 'pickCard', column: 1 }).state;
    expect(skipped.quests).toEqual({});
    expect(rowsWith(skipped, 'q_tutup')).toEqual([]);

    const taken = play(offered, content, { type: 'pickCard', column: 0 }).state;
    expect(taken.quests).toEqual({ misi: 'started' });
    expect(taken.board.deck.at(-1)).toEqual([null, 'q_tutup', null]);
  });

  test('penutup menyelesaikan quest; selesainya tercatat hanya kalau pulang, lalu quest berikutnya yang muncul', () => {
    const closing = tweak(start('tutup'), (draft) => {
      draft.quests = { misi: 'started' };
      draft.board.rows[0] = [null, 'q_tutup', null];
    });
    const done = play(closing, content, { type: 'pickCard', column: 1 }).state;
    expect(done.quests).toEqual({ misi: 'done' });

    const end = (outcome: 'won' | 'lost') =>
      tweak(done, (draft) => {
        draft.phase = 'ended';
        draft.outcome = outcome;
      });
    expect(settleProfile(null, end('won')).quests).toEqual(['misi']);
    expect(settleProfile(null, end('lost')).quests).toEqual([]);

    for (const seed of SEEDS.slice(0, 100)) {
      // Belum selesai: quest lanjutan tidak pernah muncul.
      expect(rowsWith(start(seed), 'q_lanjut')).toEqual([]);
      // Sudah selesai: misi tidak muncul lagi, dan lanjutan (peluang 100) selalu muncul.
      const after = start(seed, ['misi']);
      expect(rowsWith(after, 'q_mulai')).toEqual([]);
      expect(rowsWith(after, 'q_lanjut')).toHaveLength(1);
    }
  });
});
