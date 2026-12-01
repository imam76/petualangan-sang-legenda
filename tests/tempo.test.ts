import { describe, expect, test } from 'bun:test';
import { heroStart } from '../src/data';
import { loadGameContent } from '../src/story';
import { playRun, summarize } from './sim';

/**
 * Penjaga tempo (#19): angka konten di `src/data` tidak boleh diam-diam
 * melanggar target di docs/gdd.md. Yang diukur adalah bot (tests/sim.ts), jadi
 * ini patokan kasar; keputusan akhir tetap pada playtest dengan manusia.
 *
 * Lama dalam detik adalah perkiraan: animasi dihitung dari tabel durasi dan
 * waktu berpikir diasumsikan, bukan diukur dari pemain sungguhan.
 */
const content = loadGameContent();

const RUNS = 250;
const play = (regionId: string, runs: number) =>
  Array.from({ length: runs }, (_, i) => playRun(`tempo-${i}`, content, regionId, heroStart));
// Hutan Dalam adalah wilayah untuk naik level, jadi tempo battle diukur di sana.
const reports = play('hutan_dalam', RUNS);
const summary = summarize(reports);

describe('tempo battle (#19, target di #3)', () => {
  test('battle biasa rata-rata 2 sampai 4 giliran dan 9 dari 10 selesai dalam 5 giliran', () => {
    expect(summary.normal.count).toBeGreaterThan(1000);
    expect(summary.normal.meanRounds).toBeGreaterThanOrEqual(2);
    expect(summary.normal.meanRounds).toBeLessThanOrEqual(4);
    expect(summary.normal.p90Rounds).toBeLessThanOrEqual(5);
  });

  test('battle biasa di bawah 60 detik: rata-rata jauh di bawahnya, dan 95 persen di bawahnya', () => {
    expect(summary.normal.meanSeconds).toBeLessThan(40);
    expect(summary.normal.p95Seconds).toBeLessThan(60);
  });

  test('elite lebih panjang dari battle biasa tetapi tidak berlarut-larut', () => {
    // Prolog tidak punya boss; penutupnya kartu cerita.
    expect(summary.elite.meanRounds).toBeGreaterThan(summary.normal.meanRounds);
    expect(summary.elite.meanRounds).toBeLessThanOrEqual(6);
  });
});

describe('beban satu wilayah (#19)', () => {
  test('pemain yang bermain wajar bertarung berkali-kali di satu wilayah', () => {
    expect(summary.meanBattlesPerRun).toBeGreaterThanOrEqual(5);
  });

  test('Hutan Dalam ramah tetapi targetnya nyata: hampir semua run selamat, dan level 5 tidak selalu tercapai', () => {
    expect(summary.winRate).toBeGreaterThanOrEqual(0.85);
    // Level 5 membangunkan cincin Nenek (item, bukan cerita): bisa dicapai, tetapi tidak di tiap run.
    const reached = reports.filter((report) => report.finalLevel >= 5).length / reports.length;
    expect(reached).toBeGreaterThanOrEqual(0.4);
    expect(reached).toBeLessThanOrEqual(0.85);
  });

  test('hero bisa mati di battle biasa, bukan hanya di boss', () => {
    const lostAt = reports.flatMap((report) => report.battles.filter((battle) => !battle.won));
    expect(lostAt.some((battle) => battle.tier === 'normal' || battle.tier === 'elite')).toBe(true);
  });
});

describe('Hutan Luar, hutan dekat desa (#69)', () => {
  const luar = summarize(play('hutan_luar', 100));

  test('tempat mencari bahan: battle rata-rata di bawah 1 per run, dan tiap run membawa bahan', () => {
    expect(luar.meanBattlesPerRun).toBeLessThan(1);
    expect(luar.meanMaterialsGained).toBeGreaterThanOrEqual(10);
  });

  test('misi Nenek di hutan dekat desa: sepi, pendek, dan hampir pasti selamat', () => {
    expect(luar.winRate).toBeGreaterThanOrEqual(0.95);
    expect(luar.meanBattlesPerRun).toBeLessThanOrEqual(3);
  });
});

describe('progresi sepanjang wilayah (M3)', () => {
  test('hero naik beberapa level dalam satu wilayah, tanpa langsung mencapai level tertinggi', () => {
    const maxLevel = content.db.progression.xpToLevel.length + 1;
    expect(summary.meanFinalLevel).toBeGreaterThanOrEqual(3);
    expect(summary.meanFinalLevel).toBeLessThan(maxLevel - 2);
  });

  test('item mengalir lewat peti, drop, dan toko, dan koin ada gunanya', () => {
    expect(summary.meanItemsGained).toBeGreaterThanOrEqual(2);
    expect(summary.meanShopVisits).toBeGreaterThan(0.2);
    expect(summary.meanCoinsSpent).toBeGreaterThan(0);
  });

  test('lewati cepat jarang terjadi di wilayah pertama: hero tidak melampaui monsternya terlalu cepat', () => {
    expect(summary.meanQuickWins).toBeLessThan(1);
  });
});
