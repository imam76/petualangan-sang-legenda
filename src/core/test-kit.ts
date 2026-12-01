import type { Action, GameEvent } from './actions';
import { type ContentDb, type ContentIndex, indexContent, type MonsterDef } from './content';
import { cloneAsDraft, type Draft } from './draft';
import { applyAction } from './engine';
import { createRng } from './rng';
import type { BoardRow, Equipment, GameState, HeroState } from './state';
import type { StoryRunner } from './story';
import { fixtureDb, stateWith } from './test-fixtures';

/**
 * Perangkat bantu untuk test battle: konten tambahan, memulai battle di titik
 * tertentu, dan menjalankan action berturut-turut. Tidak dipakai game.
 */

/** Semua slot perlengkapan kosong; sebar lalu timpa slot yang perlu diisi. */
export const NO_GEAR: Equipment = {
  weapon: null,
  offhand: null,
  head: null,
  armor: null,
  feet: null,
  accessory1: null,
  accessory2: null,
};

/** Monster uji: tahan lama dan menyerang lemah kecuali ditimpa. */
export const mon = (id: string, over: Partial<MonsterDef> = {}): MonsterDef => ({
  id,
  name: id,
  tier: 'normal',
  level: 1,
  maxHp: 10,
  attack: 2,
  xp: 1,
  coins: 1,
  patterns: [{ sequence: [{ kind: 'attack' }] }],
  ...over,
});

export interface DbExtras {
  readonly monsters?: readonly MonsterDef[];
  readonly skills?: ContentDb['skills'];
  readonly items?: ContentDb['items'];
  readonly materials?: ContentDb['materials'];
  readonly statuses?: ContentDb['statuses'];
  readonly cards?: ContentDb['cards'];
  readonly perks?: ContentDb['perks'];
  readonly classes?: ContentDb['classes'];
  readonly backgrounds?: ContentDb['backgrounds'];
  readonly progression?: ContentDb['progression'];
  readonly shop?: ContentDb['shop'];
  readonly stories?: ContentDb['stories'];
  readonly endings?: ContentDb['endings'];
  readonly quests?: ContentDb['quests'];
  /** Wilayah tambahan, misalnya yang punya babak atau alur cerita. */
  readonly regions?: ContentDb['regions'];
  /** Penjalan naskah; test cerita memakai `fakeRunner` dari `story-kit.ts`. */
  readonly storyRunner?: StoryRunner;
}

/** Konten fixture ditambah `extras`; tiap monster tambahan otomatis punya kartu `m_<id>`. */
export function makeContent(extras: DbExtras = {}): ContentIndex {
  const monsters = extras.monsters ?? [];
  const db: ContentDb = {
    ...fixtureDb,
    monsters: [...fixtureDb.monsters, ...monsters],
    cards: [
      ...fixtureDb.cards,
      ...monsters.map((monster) => ({
        id: `m_${monster.id}`,
        name: monster.name,
        kind: 'monster' as const,
        monsterId: monster.id,
      })),
      ...(extras.cards ?? []),
    ],
    skills: [...fixtureDb.skills, ...(extras.skills ?? [])],
    items: [...fixtureDb.items, ...(extras.items ?? [])],
    materials: [...fixtureDb.materials, ...(extras.materials ?? [])],
    statuses: [...fixtureDb.statuses, ...(extras.statuses ?? [])],
    perks: [...fixtureDb.perks, ...(extras.perks ?? [])],
    classes: [...fixtureDb.classes, ...(extras.classes ?? [])],
    backgrounds: [...fixtureDb.backgrounds, ...(extras.backgrounds ?? [])],
    progression: extras.progression ?? fixtureDb.progression,
    shop: extras.shop ?? fixtureDb.shop,
    stories: [...fixtureDb.stories, ...(extras.stories ?? [])],
    endings: [...fixtureDb.endings, ...(extras.endings ?? [])],
    quests: [...fixtureDb.quests, ...(extras.quests ?? [])],
    regions: [...fixtureDb.regions, ...(extras.regions ?? [])],
  };
  return indexContent(db, extras.storyRunner ?? null);
}

export function mustApply(state: GameState, action: Action, content: ContentIndex) {
  const result = applyAction(state, action, content);
  if (!result.ok) throw new Error(`Action ditolak (${result.error.code}): ${result.error.message}`);
  return result;
}

/** Jalankan beberapa action berturut-turut; mengembalikan state akhir dan semua event-nya. */
export function play(state: GameState, content: ContentIndex, ...actions: Action[]) {
  let current = state;
  const events: GameEvent[] = [];
  for (const action of actions) {
    const result = mustApply(current, action, content);
    current = result.state;
    events.push(...result.events);
  }
  return { state: current, events };
}

/** Salin `state`, ubah salinannya lewat `change`, dan kembalikan hasilnya. */
export function tweak(state: GameState, change: (draft: Draft<GameState>) => void): GameState {
  const draft = cloneAsDraft(state);
  change(draft);
  return draft as GameState;
}

/**
 * State tepat setelah kartu di kolom `column` dipilih, dengan `frontRow` sebagai
 * baris terdepan. Kalau kartunya monster, battle sudah dimulai.
 */
export function enter(
  content: ContentIndex,
  frontRow: BoardRow,
  hero: Partial<HeroState> = {},
  column = 1,
  seed?: string,
): { state: GameState; events: GameEvent[] } {
  const base = stateWith({ frontRow, hero });
  // Seed lain mengubah semua undian (dadu, pola acak) tanpa mengubah papannya.
  const seeded =
    seed === undefined
      ? base
      : tweak(base, (draft) => {
          draft.rng = cloneAsDraft(createRng(seed));
        });
  const result = mustApply(seeded, { type: 'pickCard', column }, content);
  return { state: result.state, events: [...result.events] };
}

export const types = (events: readonly GameEvent[]) => events.map((event) => event.type);

/** Event bertipe `type`, dengan tipe yang menyempit. */
export function only<T extends GameEvent['type']>(
  events: readonly GameEvent[],
  type: T,
): Extract<GameEvent, { type: T }>[] {
  return events.filter((event): event is Extract<GameEvent, { type: T }> => event.type === type);
}
