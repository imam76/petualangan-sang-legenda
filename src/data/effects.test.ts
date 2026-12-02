import { describe, expect, test } from 'bun:test';
import type { GameEvent } from '../core/actions';
import { cloneAsDraft } from '../core/draft';
import { runTriggers } from '../core/effect-runner';
import { applyAction, createGame } from '../core/engine';
import type { GameState } from '../core/state';
import { loadContent } from './index';

const content = loadContent();
const [firstRegion] = content.db.regions;
if (!firstRegion) throw new Error('Konten tanpa wilayah');
const regionId = firstRegion.id;

/** State awal wilayah pertama dengan baris terdepan dan hero diganti. */
function startWith(frontRow: readonly string[], hero: Partial<GameState['hero']>): GameState {
  const base = createGame({ seed: 'efek', regionId }, content);
  return {
    ...base,
    hero: { ...base.hero, ...hero },
    board: { ...base.board, rows: [frontRow, ...base.board.rows.slice(1)] },
  };
}

describe('contoh efek pada konten game yang sebenarnya', () => {
  test('Dompet Bertuah: pulih 1 HP tiap mengambil kartu koin', () => {
    const hero = { hp: 10, items: ['dompet_bertuah'] };
    // Tanpa monster di jangkauan, supaya tidak ada serangan saat lewat.
    const state = startWith(['koin_segenggam', 'potion_kecil', 'perisai_kayu'], hero);

    const coin = applyAction(state, { type: 'pickCard', column: 0 }, content);
    if (!coin.ok) throw new Error(coin.error.message);
    expect(coin.state.hero).toMatchObject({ hp: 11, coins: 5 });

    // Kartu ramuan hanya memulihkan sebanyak ramuannya; kartu monster hanya melukai.
    const potion = applyAction(state, { type: 'pickCard', column: 1 }, content);
    if (!potion.ok) throw new Error(potion.error.message);
    expect(potion.state.hero.hp).toBe(15);

    // Kartu monster membuka battle: tidak menyembuhkan dan, sebelum ada pukulan, tidak melukai.
    const withMonster = startWith(['koin_segenggam', 'potion_kecil', 'monster_tikus_gua'], hero);
    const monster = applyAction(withMonster, { type: 'pickCard', column: 2 }, content);
    if (!monster.ok) throw new Error(monster.error.message);
    expect(monster.state.phase).toBe('battle');
    expect(monster.state.hero.hp).toBe(10);
  });

  test('Racun: 2 damage tiap akhir giliran, menembus Perisai', () => {
    const state = startWith(['koin_segenggam', 'koin_segenggam', 'koin_segenggam'], {
      hp: 20,
      shield: 6,
      statuses: [{ id: 'racun', potency: 2, duration: 3 }],
    });
    const draft = cloneAsDraft(state);
    const events: GameEvent[] = [];

    runTriggers(draft, [{ type: 'turnEnd' }], content, events);

    expect(draft.hero).toMatchObject({ hp: 18, shield: 6 });
    expect(events.map((event) => event.type)).toEqual(['ruleTriggered', 'heroDamaged']);
  });
});
