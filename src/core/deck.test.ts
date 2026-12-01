import { describe, expect, test } from 'bun:test';
import { findDeckViolations, generateRegionDeck } from './deck';
import { cloneAsDraft } from './draft';
import { createRng } from './rng';
import type { BoardRow } from './state';
import { fixture } from './test-fixtures';
import { makeContent } from './test-kit';

function deckFor(regionId: string, seed: string): BoardRow[] {
  return generateRegionDeck(fixture.region(regionId), fixture, cloneAsDraft(createRng(seed)));
}

describe('generateRegionDeck (#9)', () => {
  test('1.000 dek dari seed berbeda semuanya memenuhi aturan keadilan', () => {
    for (const regionId of ['hutan', 'padang', 'sarang']) {
      const region = fixture.region(regionId);
      for (let i = 0; i < 1000; i++) {
        const violations = findDeckViolations(deckFor(regionId, `adil-${i}`), region, fixture);
        if (violations.length > 0) {
          throw new Error(`Wilayah ${regionId}, seed adil-${i}:\n${violations.join('\n')}`);
        }
      }
    }
  });

  test('seed yang sama menghasilkan dek yang sama', () => {
    for (const seed of ['a', 'legenda', '42']) {
      expect(deckFor('hutan', seed)).toStrictEqual(deckFor('hutan', seed));
    }
  });

  test('seed yang berbeda menghasilkan dek yang berbeda', () => {
    const decks = new Set(
      Array.from({ length: 50 }, (_, i) => JSON.stringify(deckFor('hutan', `beda-${i}`))),
    );
    expect(decks.size).toBe(50);
  });

  test('panjang tetap dan ditutup baris boss di kolom tengah', () => {
    const deck = deckFor('hutan', 'bentuk');
    expect(deck).toHaveLength(11);
    expect(deck.at(-1)).toEqual([null, 'm_raja', null]);
    for (const row of deck.slice(0, -1)) {
      expect(row).toHaveLength(3);
      expect(row.includes(null)).toBe(false);
    }
  });

  test('kartu baru muncul mulai baris fromRow-nya', () => {
    const firstSeen = new Map<string, number>();
    for (let i = 0; i < 300; i++) {
      deckFor('hutan', `kedalaman-${i}`).forEach((row, rowIndex) => {
        for (const cardId of row) {
          if (cardId === null) continue;
          firstSeen.set(cardId, Math.min(firstSeen.get(cardId) ?? rowIndex, rowIndex));
        }
      });
    }
    // Dalam 300 dek, tiap kartu pasti sempat muncul di baris pertamanya yang diizinkan.
    expect(firstSeen.get('m_tikus')).toBe(0);
    expect(firstSeen.get('m_serigala')).toBe(2);
    expect(firstSeen.get('m_beruang')).toBe(5);
    expect(firstSeen.get('m_raja')).toBe(10);
  });

  test('bobot menentukan seberapa sering kartu muncul', () => {
    const counts = new Map<string, number>();
    for (let i = 0; i < 2000; i++) {
      for (const row of deckFor('hutan', `bobot-${i}`).slice(0, 2)) {
        for (const cardId of row) {
          if (cardId) counts.set(cardId, (counts.get(cardId) ?? 0) + 1);
        }
      }
    }
    // Di dua baris pertama: tikus 5, ramuan 2, perisai 2, koin 4 (total 13).
    const total = 2000 * 2 * 3;
    const share = (cardId: string) => (counts.get(cardId) ?? 0) / total;
    expect(share('m_tikus')).toBeCloseTo(5 / 13, 1);
    expect(share('koin')).toBeCloseTo(4 / 13, 1);
    expect(share('ramuan')).toBeCloseTo(2 / 13, 1);
    expect(share('perisai')).toBeCloseTo(2 / 13, 1);
    expect(counts.has('m_serigala')).toBe(false);
  });

  test('dek tanpa potion tidak dipaksa memuat potion (#69)', () => {
    const content = makeContent({
      regions: [{ id: 'ladang', name: 'Ladang', length: 8, deck: [{ cardId: 'kayu', weight: 1 }] }],
    });
    const region = content.region('ladang');
    const rows = generateRegionDeck(region, content, cloneAsDraft(createRng('ladang')));
    expect(rows.flat().every((cardId) => cardId === 'kayu')).toBe(true);
    expect(findDeckViolations(rows, region, content)).toEqual([]);
  });

  test('potion tetap muncul tiap 4 baris walau bobotnya sangat kecil', () => {
    const deck = deckFor('sarang', 'langka');
    const potionRows = deck
      .map((row, index) => (row.includes('ramuan') ? index : -1))
      .filter((index) => index >= 0);
    expect(potionRows.length).toBeGreaterThanOrEqual(3);
  });
});

describe('findDeckViolations', () => {
  const region = fixture.region('hutan');
  const safeRow: BoardRow = ['koin', 'ramuan', 'm_tikus'];
  const validDeck = (): BoardRow[] => [
    ...Array.from({ length: 10 }, () => safeRow),
    [null, 'm_raja', null],
  ];
  const withRow = (index: number, row: BoardRow) => {
    const deck = validDeck();
    deck[index] = row;
    return deck;
  };

  test('dek yang sah tidak punya pelanggaran', () => {
    expect(findDeckViolations(validDeck(), region, fixture)).toEqual([]);
  });

  test('tiga elite dalam satu baris', () => {
    const violations = findDeckViolations(
      withRow(6, ['m_beruang', 'm_beruang', 'm_beruang']),
      region,
      fixture,
    );
    expect(violations).toEqual(['baris 6: seluruh baris berisi elite']);
  });

  test('dua elite dalam satu baris diperbolehkan', () => {
    expect(
      findDeckViolations(withRow(6, ['m_beruang', 'm_beruang', 'koin']), region, fixture),
    ).toEqual([]);
  });

  test('elite di dua baris pertama', () => {
    const violations = findDeckViolations(
      withRow(1, ['m_beruang', 'koin', 'ramuan']),
      region,
      fixture,
    );
    expect(violations).toContain('baris 1: elite muncul di 2 baris pertama');
  });

  test('kartu muncul sebelum baris fromRow-nya', () => {
    expect(
      findDeckViolations(withRow(1, ['m_serigala', 'koin', 'ramuan']), region, fixture),
    ).toEqual(['baris 1: kartu m_serigala baru boleh muncul di baris 2']);
  });

  test('empat baris berurutan tanpa potion', () => {
    const deck = validDeck();
    for (const index of [3, 4, 5, 6]) deck[index] = ['koin', 'koin', 'm_tikus'];
    expect(findDeckViolations(deck, region, fixture)).toEqual([
      'baris 3 sampai 6: tidak ada kartu potion',
    ]);
  });

  test('tiga baris berurutan tanpa potion masih diperbolehkan', () => {
    const deck = validDeck();
    for (const index of [3, 4, 5]) deck[index] = ['koin', 'koin', 'm_tikus'];
    expect(findDeckViolations(deck, region, fixture)).toEqual([]);
  });

  test('jumlah baris salah, baris tidak penuh, kartu asing, dan baris boss salah', () => {
    expect(findDeckViolations(validDeck().slice(1), region, fixture)).toEqual([
      'jumlah baris 10, seharusnya 11 (termasuk penutup)',
    ]);
    expect(findDeckViolations(withRow(4, ['koin', null, 'ramuan']), region, fixture)).toEqual([
      'baris 4: harus berisi 3 kartu',
    ]);
    expect(findDeckViolations(withRow(4, ['koin', 'm_boneka', 'ramuan']), region, fixture)).toEqual(
      ['baris 4: kartu m_boneka bukan bagian dari dek wilayah'],
    );
    expect(findDeckViolations(withRow(10, ['m_raja', null, null]), region, fixture)).toEqual([
      'baris penutup: seharusnya hanya m_raja di kolom tengah',
    ]);
  });
});
