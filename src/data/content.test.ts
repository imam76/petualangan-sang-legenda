import { describe, expect, test } from 'bun:test';
import { formatContentIssues, indexContent, validateContent } from '../core/content';
import { findDeckViolations, generateRegionDeck } from '../core/deck';
import { cloneAsDraft } from '../core/draft';
import { createRng } from '../core/rng';
import { contentDb } from './index';

test('konten game di src/data sah', () => {
  const issues = validateContent(contentDb);
  // Pesan kegagalan langsung menunjuk entri yang bermasalah.
  expect(formatContentIssues(issues)).toBe('');
});

describe('dek tiap wilayah', () => {
  const content = indexContent(contentDb);
  const deckFor = (regionId: string, seed: string) =>
    generateRegionDeck(content.region(regionId), content, cloneAsDraft(createRng(seed)));

  /** Jumlah attack semua monster di satu baris: ukuran kasar seberapa berbahaya baris itu. */
  const threat = (row: readonly (string | null)[]) =>
    row.reduce((sum, cardId) => {
      const card = cardId ? content.card(cardId) : null;
      return sum + (card?.kind === 'monster' ? content.monster(card.monsterId).attack : 0);
    }, 0);

  for (const region of contentDb.regions) {
    test(`${region.id}: 1.000 dek dari seed berbeda memenuhi aturan keadilan`, () => {
      for (let i = 0; i < 1000; i++) {
        const violations = findDeckViolations(deckFor(region.id, `data-${i}`), region, content);
        if (violations.length > 0) {
          throw new Error(`Seed data-${i}:\n${violations.join('\n')}`);
        }
      }
    });

    test(`${region.id}: baris awal lebih ringan dan kesulitan naik seiring kedalaman`, () => {
      const third = Math.floor(region.length / 3);
      let early = 0;
      let middle = 0;
      let late = 0;
      for (let i = 0; i < 1000; i++) {
        const rows = deckFor(region.id, `naik-${i}`).slice(0, region.length);
        for (const row of rows.slice(0, third)) early += threat(row);
        for (const row of rows.slice(third, region.length - third)) middle += threat(row);
        for (const row of rows.slice(region.length - third)) late += threat(row);
      }
      const perRow = (total: number, rowCount: number) => total / (1000 * rowCount);
      const earlyAverage = perRow(early, third);
      const middleAverage = perRow(middle, region.length - 2 * third);
      const lateAverage = perRow(late, third);
      expect(earlyAverage).toBeLessThan(middleAverage);
      expect(middleAverage).toBeLessThan(lateAverage);
    });
  }
});
