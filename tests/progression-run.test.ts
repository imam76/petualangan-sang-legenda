import { describe, expect, test } from 'bun:test';
import { applyAction, createGame, type GameState, parseSave, serializeSave } from '../src/core';
import { heroStart } from '../src/data';
import { loadGameContent } from '../src/story';
import { chooseAction } from './sim';

/**
 * Run penuh dengan konten asli lewat bot (tests/sim.ts): hero berkelas Petarung
 * dimainkan dari level 1 sampai selesai. Tiap langkahnya juga disimpan dan
 * dimuat ulang, karena save harus memuat state di titik mana pun.
 */
const content = loadGameContent();
// Hutan Dalam adalah wilayah untuk naik level; misi Nenek terlalu pendek untuk itu.
const LEVELING = 'hutan_dalam';

interface Trace {
  readonly final: GameState;
  readonly maxLevel: number;
  readonly phases: ReadonlySet<string>;
  readonly offers: number;
}

function play(seed: string, checkSave: boolean, regionId = LEVELING): Trace {
  let state = createGame({ seed, regionId, hero: heroStart }, content);
  const phases = new Set<string>();
  let offers = 0;
  for (let step = 0; step < 3000 && state.phase !== 'ended'; step++) {
    const result = applyAction(state, chooseAction(state, content), content);
    if (!result.ok) throw new Error(`${seed}: ${result.error.message}`);
    state = result.state;
    phases.add(state.phase);
    if (result.events.some((event) => event.type === 'perkOffered')) offers += 1;
    if (checkSave) {
      const loaded = parseSave(serializeSave(state), content);
      if (!loaded.ok) throw new Error(`${seed} langkah ${step}: ${loaded.message}`);
      expect(loaded.state).toEqual(state);
    }
  }
  return { final: state, maxLevel: state.hero.level, phases, offers };
}

describe('run penuh dengan kelas Petarung (#24)', () => {
  const traces = Array.from({ length: 40 }, (_, i) => play(`penuh-${i}`, false));

  test('run bisa dimainkan dari level 1 sampai boss, dan bisa menang', () => {
    expect(traces.every((trace) => trace.final.phase === 'ended')).toBe(true);
    expect(traces.some((trace) => trace.final.outcome === 'won')).toBe(true);
    for (const trace of traces) expect(trace.final.hero.classId).toBe('petarung');
  });

  test('hero naik level dan mendapat tawaran perk sepanjang run', () => {
    expect(traces.some((trace) => trace.maxLevel >= 4)).toBe(true);
    expect(traces.every((trace) => trace.maxLevel >= 2)).toBe(true);
    expect(traces.some((trace) => trace.offers >= 2)).toBe(true);
  });

  test('toko dikunjungi dan tas diisi di sebagian run', () => {
    expect(traces.some((trace) => trace.phases.has('shop'))).toBe(true);
  });

  test('batas inventory dan HP terjaga di tiap langkah', () => {
    for (let i = 0; i < 15; i++) {
      let state = createGame({ seed: `batas-${i}`, regionId: LEVELING, hero: heroStart }, content);
      for (let step = 0; step < 3000 && state.phase !== 'ended'; step++) {
        const result = applyAction(state, chooseAction(state, content), content);
        if (!result.ok) throw new Error(result.error.message);
        state = result.state;
        const { hero } = state;
        expect(hero.hp).toBeLessThanOrEqual(hero.maxHp);
        expect(hero.hp).toBeGreaterThanOrEqual(0);
        expect(hero.coins).toBeGreaterThanOrEqual(0);
        expect(hero.consumables.length).toBeLessThanOrEqual(3);
        expect(hero.items.length).toBeLessThanOrEqual(4);
        expect(hero.bag.length).toBeLessThanOrEqual(3);
        expect(hero.level).toBeLessThanOrEqual(content.db.progression.xpToLevel.length + 1);
        expect(new Set(hero.perks).size).toBe(hero.perks.length);
      }
    }
  });
});

describe('save di titik mana pun dalam run (#26)', () => {
  const regionIds = content.db.regions.map((region) => region.id);

  test('state tiap langkah disimpan dan dimuat sama persis', () => {
    for (const regionId of regionIds) {
      for (let i = 0; i < 3; i++) play(`simpan-${i}`, true, regionId);
    }
  });

  test('melanjutkan dari save menghasilkan run yang persis sama dengan tanpa henti', () => {
    const straight = (seed: string, regionId: string) => play(seed, false, regionId).final;
    for (let i = 0; i < 6; i++) {
      const seed = `lanjut-${i}`;
      const regionId = regionIds[i % regionIds.length] ?? LEVELING;
      let state = createGame({ seed, regionId, hero: heroStart }, content);
      // Tutup dan buka lagi game setelah setiap langkah.
      for (let step = 0; step < 3000 && state.phase !== 'ended'; step++) {
        const loaded = parseSave(serializeSave(state), content);
        if (!loaded.ok) throw new Error(loaded.message);
        const result = applyAction(loaded.state, chooseAction(loaded.state, content), content);
        if (!result.ok) throw new Error(result.error.message);
        state = result.state;
      }
      expect(state).toEqual(straight(seed, regionId));
    }
  });
});
