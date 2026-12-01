import { describe, expect, test } from 'bun:test';
import { formatContentIssues, indexContent, validateContent } from '../core/content';
import { findDeckViolations, generateRegionDeck } from '../core/deck';
import { cloneAsDraft } from '../core/draft';
import { createGame } from '../core/engine';
import { newHeroProfile } from '../core/profile';
import { villageRegions } from '../core/region';
import { createRng } from '../core/rng';
import { parseProfile, parseSave, serializeProfile, serializeSave } from '../core/save';
import { contentDb, heroStart } from './index';

test('konten game di src/data sah', () => {
  const issues = validateContent(contentDb);
  // Pesan kegagalan langsung menunjuk entri yang bermasalah.
  expect(formatContentIssues(issues)).toBe('');
});

test('cincin Nenek hanya dari misi Nenek: profil lama yang sudah membawanya tidak ditawari cincin kedua', () => {
  const content = indexContent(contentDb);
  const hero = { ...newHeroProfile(heroStart, content), items: ['cincin_nenek'] };
  const envelope = JSON.parse(
    serializeProfile({ hero, endings: [], quests: [], storage: { materials: {} } }),
  );
  envelope.version = 1;
  delete envelope.profile.quests;
  const result = parseProfile(JSON.stringify(envelope), content);
  expect(result.ok && result.profile.quests).toEqual(['mimpi_besar', 'misi_nenek']);
});

test('desa punya tujuan: minimal satu wilayah bisa dipilih, dan tiap pilihan punya keterangan', () => {
  const choices = villageRegions(contentDb.regions);
  expect(choices.length).toBeGreaterThan(0);
  for (const region of choices) expect(region.description).toBeTruthy();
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

    // Di wilayah yang monsternya sangat jarang (Hutan Luar), yang naik seiring kedalaman
    // adalah kelangkaan bahan; itu diuji di bawah.
    const deckWeight = region.deck.reduce((sum, entry) => sum + entry.weight, 0);
    const monsterWeight = region.deck
      .filter((entry) => content.card(entry.cardId).kind === 'monster')
      .reduce((sum, entry) => sum + entry.weight, 0);
    if (monsterWeight / deckWeight < 0.1) continue;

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

  describe('Hutan Luar (#69)', () => {
    const region = content.region('hutan_luar');
    const decks = Array.from({ length: 1000 }, (_, i) =>
      deckFor(region.id, `luar-${i}`).slice(0, region.length),
    );

    test('kebanyakan kartu bahan, dan monster sangat jarang', () => {
      const cards = decks.flat(2).map((cardId) => content.card(cardId as string));
      const share = (kind: string) =>
        cards.filter((card) => card.kind === kind).length / cards.length;
      expect(share('material')).toBeGreaterThan(0.8);
      expect(share('monster')).toBeLessThan(0.03);
    });

    test('bahan langka tidak pernah muncul sebelum baris yang ditulis di data', () => {
      const rare = region.deck.filter((entry) => {
        const card = content.card(entry.cardId);
        return card.kind === 'material' && content.material(card.materialId).rarity !== 'common';
      });
      expect(rare.map((entry) => entry.cardId).sort()).toEqual([
        'bahan_batu',
        'bahan_sarang_telur',
        'bahan_tanaman_obat',
      ]);
      for (const entry of rare) {
        const rows = decks.map((rows) => rows.findIndex((row) => row.includes(entry.cardId)));
        expect(entry.fromRow ?? 0).toBeGreaterThan(0);
        expect(Math.min(...rows.filter((row) => row >= 0))).toBe(entry.fromRow ?? 0);
      }
    });
  });
});

test('run tersimpan di Hutan Awal (save versi 4) berlanjut di Hutan Luar, tanpa bahan', () => {
  const content = indexContent(contentDb);
  const state = createGame({ seed: 'lama', regionId: 'hutan_luar', hero: heroStart }, content);
  const envelope = JSON.parse(serializeSave(state));
  envelope.version = 4;
  envelope.state.regionId = 'hutan_awal';
  delete envelope.state.hero.materials;
  const result = parseSave(JSON.stringify(envelope), content);
  expect(result).toEqual({ ok: true, state, migratedFrom: 4 });
});
