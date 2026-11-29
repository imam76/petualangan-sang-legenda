import type { Action, ActionError, GameEvent } from './actions';
import { HERO_REF, type MutableState } from './combat';
import type { ContentIndex, PerkDef } from './content';
import { runEffects, runTriggers } from './effect-runner';
import { RARITY_WEIGHTS } from './rules';
import { sampleWeighted } from './sampling';
import type { GameState, HeroState } from './state';

/**
 * Perk: kemampuan pasif yang dipilih saat naik level. Naik level menambah satu
 * poin perk; begitu hero kembali ke papan, 3 perk acak ditawarkan dan pemain
 * memilih satu. Selama tawaran terbuka, tidak ada action lain yang sah.
 */

/** Perk yang boleh ditawarkan kepada hero: belum dimiliki, dan cocok dengan kelasnya. */
export function eligiblePerks(
  hero: Pick<HeroState, 'perks' | 'classId'>,
  content: ContentIndex,
): PerkDef[] {
  return content.db.perks.filter(
    (perk) =>
      !hero.perks.includes(perk.id) &&
      (perk.classId === undefined || perk.classId === hero.classId),
  );
}

/**
 * Tawarkan perk kalau ada poin yang belum dipakai dan tidak ada tawaran yang
 * sedang terbuka. Dipanggil di akhir tiap action; tawaran hanya muncul di
 * papan, bukan di tengah battle atau toko. Kalau tidak ada perk yang bisa
 * ditawarkan lagi, poinnya hangus.
 */
export function settlePerkOffer(
  state: MutableState,
  content: ContentIndex,
  events: GameEvent[],
): void {
  const { hero } = state;
  if (state.phase !== 'exploring' || state.perkOffer !== null || hero.perkPoints <= 0) return;

  const pool = eligiblePerks(hero, content);
  if (pool.length === 0) {
    hero.perkPoints = 0;
    return;
  }
  const count = Math.min(content.db.progression.perkChoices, pool.length);
  const choices = sampleWeighted(state.rng, pool, (perk) => RARITY_WEIGHTS[perk.rarity], count).map(
    (perk) => perk.id,
  );
  state.perkOffer = choices;
  events.push({ type: 'perkOffered', choices: [...choices] });
}

export type ChoosePerkAction = Extract<Action, { type: 'choosePerk' }>;

export function checkChoosePerk(state: GameState, action: ChoosePerkAction): ActionError | null {
  if (state.perkOffer === null) {
    return { code: 'no_perk_offer', message: 'Tidak ada perk yang sedang ditawarkan.' };
  }
  if (typeof action.perkId !== 'string' || !state.perkOffer.includes(action.perkId)) {
    return {
      code: 'invalid_perk',
      message: `Perk ${JSON.stringify(action.perkId)} tidak termasuk yang ditawarkan (${state.perkOffer.join(', ')}).`,
    };
  }
  return null;
}

/** Pasang perk yang dipilih: aturannya langsung aktif dan efek `gain`-nya berjalan sekali. */
export function performChoosePerk(
  state: MutableState,
  content: ContentIndex,
  action: ChoosePerkAction,
  events: GameEvent[],
): void {
  const perk = content.perk(action.perkId);
  state.hero.perks.push(perk.id);
  state.hero.perkPoints = Math.max(0, state.hero.perkPoints - 1);
  state.perkOffer = null;
  events.push({ type: 'perkChosen', perkId: perk.id });

  if (perk.gain) {
    const produced = runEffects(
      state,
      content,
      perk.gain,
      { owner: HERO_REF, potency: 1, foe: null, purpose: 'effect' },
      events,
    );
    runTriggers(state, produced, content, events);
  }
}
