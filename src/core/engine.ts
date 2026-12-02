import type { Action, ActionError, ActionResult, GameEvent } from './actions';
import {
  checkBattleAction,
  isQuickWin,
  passingAttacks,
  performBattleAction,
  resolveQuickWin,
  startBattle,
} from './battle';
import { placeStoryRow } from './beats';
import {
  addCoins,
  addMaterial,
  dealDamage,
  gainShield,
  grantItem,
  HERO_REF,
  healCombatant,
  type MutableState,
} from './combat';
import { type CardDef, type ContentIndex, slotsOf } from './content';
import { generateRegionDeck } from './deck';
import { cloneAsDraft } from './draft';
import { runEffects, runTriggers } from './effect-runner';
import type { Occurrence } from './effects';
import { advanceBoard, endRun } from './flow';
import { heroSkills } from './hero';
import {
  checkInventoryAction,
  checkUseOutsideBattle,
  consumeCarried,
  cursedCarried,
  isInventoryAction,
  performInventoryAction,
} from './inventory';
import { checkChoosePerk, performChoosePerk, settlePerkOffer } from './perks';
import { type HeroStart, heroFromProfile, newHeroProfile } from './profile';
import { noteQuestCard, placeQuestCards } from './quest';
import { createRng, nextInt } from './rng';
import { BOARD_COLUMNS, EQUIP_SLOTS, VISIBLE_ROWS } from './rules';
import { checkShopAction, isShopAction, openShop, performShopAction } from './shop';
import type { GameState, ProfileHero } from './state';
import {
  checkEventAction,
  isEventAction,
  openEvent,
  performEventAction,
  resumeEventAfterBattle,
} from './story';

export interface GameConfig {
  /**
   * Seed run. Core tidak boleh membuat keacakan sendiri, jadi seed selalu
   * datang dari luar (layar judul, simulator, atau host co-op).
   */
  readonly seed: string;
  /** Wilayah yang dimainkan. */
  readonly regionId: string;
  /** Hero dari profil, untuk run berikutnya. Menang atas `hero`. */
  readonly profile?: ProfileHero;
  /** Bekal hero baru (level 1); dipakai kalau tidak ada `profile`. Tanpa keduanya, hero membawa stat dasar dan tangan kosong. */
  readonly hero?: HeroStart;
  /** Quest yang sudah selesai (dari profil); quest itu tidak muncul lagi. */
  readonly questsDone?: readonly string[];
}

/**
 * State awal sebuah run baru: dek wilayah disusun, tiga baris pertama dibuka,
 * dan alur cerita wilayah diperiksa (cerita pembuka langsung menjadi baris terdepan).
 */
export function createGame(config: GameConfig, content: ContentIndex): GameState {
  const region = content.region(config.regionId);
  const rng = cloneAsDraft(createRng(config.seed));
  const departing = config.profile ?? newHeroProfile(config.hero ?? {}, content);
  const hero = heroFromProfile(departing);
  const deck = generateRegionDeck(region, content, rng);
  placeQuestCards(deck, region, content, rng, hero, config.questsDone ?? []);
  const rows = deck.splice(0, VISIBLE_ROWS);

  const state: MutableState = {
    seed: config.seed,
    rng,
    phase: 'exploring',
    outcome: null,
    regionId: region.id,
    depth: 0,
    hero,
    departure: { hero: cloneAsDraft(departing), coinsSpent: 0, used: {} },
    board: { rows, deck, storyRow: null },
    battle: null,
    shop: null,
    event: null,
    flags: {},
    quests: {},
    beats: [],
    ending: null,
    perkOffer: null,
    stats: { cardsTaken: 0, monstersDefeated: 0 },
  };
  // Alur cerita: cerita pembuka (kalau ada) langsung menjadi baris terdepan.
  placeStoryRow(state, content, []);
  // Poin perk yang belum dipilih di run sebelumnya langsung ditawarkan.
  settlePerkOffer(state, content, []);
  return state;
}

function checkPickCard(
  state: GameState,
  action: Extract<Action, { type: 'pickCard' }>,
): ActionError | null {
  const column: unknown = action.column;
  if (
    typeof column !== 'number' ||
    !Number.isInteger(column) ||
    column < 0 ||
    column >= BOARD_COLUMNS
  ) {
    return {
      code: 'invalid_column',
      message: `Kolom harus bilangan bulat 0 sampai ${BOARD_COLUMNS - 1}, tetapi nilainya ${String(column)}.`,
    };
  }
  if (!state.board.rows[0]?.[column]) {
    return {
      code: 'empty_slot',
      message: `Tidak ada kartu di kolom ${column} pada baris terdepan.`,
    };
  }
  if (Math.abs(column - state.hero.column) > 1) {
    return {
      code: 'out_of_reach',
      message: `Kolom ${column} tidak terjangkau dari kolom ${state.hero.column}; hero hanya bisa memilih kolomnya sendiri atau kolom di sebelahnya.`,
    };
  }
  return null;
}

/** Jenis action yang dikenal, dikelompokkan menurut kapan sah. */
const BATTLE_ACTIONS: readonly Action['type'][] = [
  'attack',
  'defend',
  'useItem',
  'useSkill',
  'endTurn',
];
const SHOP_ACTIONS: readonly Action['type'][] = ['buy', 'buyHeal', 'buyUncurse', 'leaveShop'];
const BAG_ACTIONS: readonly Action['type'][] = ['equip', 'unequip', 'discard'];
const EVENT_ACTIONS: readonly Action['type'][] = ['chooseEvent', 'leaveEvent'];
const KNOWN_ACTIONS: readonly Action['type'][] = [
  'pickCard',
  'choosePerk',
  ...BATTLE_ACTIONS,
  ...SHOP_ACTIONS,
  ...BAG_ACTIONS,
  ...EVENT_ACTIONS,
];

/**
 * Periksa apakah `action` sah pada `state`. Mengembalikan `null` kalau sah,
 * atau alasan penolakannya. Action bisa datang dari jaringan, jadi bentuknya
 * ikut diperiksa saat berjalan dan tidak hanya mengandalkan tipe.
 */
export function checkAction(
  state: GameState,
  action: Action,
  content: ContentIndex,
): ActionError | null {
  const raw: unknown = action;
  if (typeof raw !== 'object' || raw === null || typeof (raw as Action).type !== 'string') {
    return {
      code: 'malformed_action',
      message: 'Action harus berupa objek dengan `type` bertipe string.',
    };
  }
  if (!KNOWN_ACTIONS.includes(action.type)) {
    return {
      code: 'unknown_action',
      message: `Jenis action tidak dikenal: "${(raw as { type: string }).type}".`,
    };
  }

  if (state.phase === 'ended') {
    return {
      code: 'run_ended',
      message: 'Run sudah berakhir; tidak ada action yang bisa dilakukan lagi.',
    };
  }

  // Tawaran perk menahan semuanya sampai pemain memilih.
  if (state.perkOffer !== null) {
    return action.type === 'choosePerk'
      ? checkChoosePerk(state, action)
      : {
          code: 'perk_pending',
          message: 'Naik level! Pilih satu perk dulu sebelum melanjutkan.',
        };
  }
  if (action.type === 'choosePerk') return checkChoosePerk(state, action);

  if (state.phase === 'battle') {
    if (!BATTLE_ACTIONS.includes(action.type) && action.type !== 'pickCard') {
      return {
        code: 'in_battle',
        message: 'Battle sedang berlangsung; selesaikan dulu sebelum melakukan itu.',
      };
    }
    return checkBattleAction(state, action, content);
  }

  // Item habis pakai juga boleh dipakai dari tas di luar battle, di mana pun tas bisa dibuka.
  if (action.type === 'useItem') return checkUseOutsideBattle(state, action.itemId, content);
  if (BATTLE_ACTIONS.includes(action.type)) {
    return {
      code: 'not_in_battle',
      message: `Action "${action.type}" hanya bisa dipakai saat battle; sekarang hero sedang menjelajah.`,
    };
  }

  // Selama kartu event terbuka, hanya pilihan cerita dan mengatur tas yang sah. Tas boleh
  // dibuka supaya pemain bisa memberi tempat untuk pemberian cerita.
  if (state.phase === 'event') {
    if (isEventAction(action)) return checkEventAction(state, action, content);
    if (isInventoryAction(action)) return checkInventoryAction(state, action, content);
    return {
      code: 'in_event',
      message: 'Hero sedang di tengah cerita; selesaikan dulu sebelum melakukan itu.',
    };
  }
  if (isEventAction(action)) {
    return { code: 'not_in_event', message: 'Tidak ada kartu event yang sedang dibuka.' };
  }
  if (isInventoryAction(action)) return checkInventoryAction(state, action, content);

  if (state.phase === 'shop') {
    if (isShopAction(action)) return checkShopAction(state, action, content);
    return {
      code: 'in_shop',
      message: 'Hero sedang di toko; tinggalkan toko dulu sebelum memilih kartu.',
    };
  }

  if (isShopAction(action)) {
    return { code: 'not_in_shop', message: 'Toko tidak sedang dibuka.' };
  }
  return checkPickCard(state, action as Extract<Action, { type: 'pickCard' }>);
}

/**
 * Semua action yang sah saat ini. Kosong kalau run sudah berakhir. Action yang
 * melanjutkan permainan (memilih kartu, meninggalkan toko, menutup event) selalu
 * di depan, jadi pemain otomatis yang memilih yang pertama tidak terjebak mengatur tas.
 */
export function legalActions(state: GameState, content: ContentIndex): Action[] {
  const candidates: Action[] = [];
  const bagCandidates = (): Action[] => {
    const { hero } = state;
    return [
      // Satu kandidat per slot tujuan, supaya aksesori bisa dipasang di slot mana pun.
      ...[...new Set(hero.bag)].flatMap((itemId) =>
        slotsOf(content.item(itemId).kind).map((slot): Action => ({ type: 'equip', itemId, slot })),
      ),
      ...EQUIP_SLOTS.map((slot): Action => ({ type: 'unequip', slot })),
      ...[...new Set([...hero.bag, ...hero.items, ...hero.consumables])].map(
        (itemId): Action => ({ type: 'discard', itemId }),
      ),
      ...[...new Set(hero.consumables)].map((itemId): Action => ({ type: 'useItem', itemId })),
    ];
  };

  if (state.perkOffer !== null) {
    for (const perkId of state.perkOffer) candidates.push({ type: 'choosePerk', perkId });
  } else if (state.phase === 'exploring') {
    for (let column = 0; column < BOARD_COLUMNS; column++) {
      candidates.push({ type: 'pickCard', column });
    }
    candidates.push(...bagCandidates());
  } else if (state.phase === 'shop' && state.shop) {
    candidates.push({ type: 'leaveShop' });
    for (let index = 0; index < state.shop.stock.length; index++) {
      candidates.push({ type: 'buy', index });
    }
    candidates.push({ type: 'buyHeal' });
    for (const itemId of cursedCarried(state.hero, content)) {
      candidates.push({ type: 'buyUncurse', itemId });
    }
    candidates.push(...bagCandidates());
  } else if (state.phase === 'event' && state.event) {
    candidates.push({ type: 'leaveEvent' });
    for (const choice of state.event.choices) {
      candidates.push({ type: 'chooseEvent', index: choice.index });
    }
    candidates.push(...bagCandidates());
  } else if (state.phase === 'battle' && state.battle) {
    const slots = state.battle.enemies.filter((enemy) => enemy.hp > 0).map((enemy) => enemy.slot);
    for (const target of slots) candidates.push({ type: 'attack', target });
    candidates.push({ type: 'defend' });
    for (const itemId of new Set(state.hero.consumables)) {
      candidates.push({ type: 'useItem', itemId });
    }
    for (const skillId of heroSkills(state.hero, content)) {
      if (content.skill(skillId).target === 'enemy') {
        for (const target of slots) candidates.push({ type: 'useSkill', skillId, target });
      } else {
        candidates.push({ type: 'useSkill', skillId });
      }
    }
    candidates.push({ type: 'endTurn' });
  }
  return candidates.filter((action) => checkAction(state, action, content) === null);
}

/**
 * Satu-satunya jalan untuk mengubah state. `state` masukan tidak disentuh;
 * hasilnya state baru beserta daftar event, atau penolakan dengan alasannya.
 */
export function applyAction(state: GameState, action: Action, content: ContentIndex): ActionResult {
  const error = checkAction(state, action, content);
  if (error) return { ok: false, error };

  const draft = cloneAsDraft(state);
  const events: GameEvent[] = [];
  if (action.type === 'pickCard') pickCard(draft, action.column, content, events);
  else if (action.type === 'choosePerk') performChoosePerk(draft, content, action, events);
  else if (isInventoryAction(action)) performInventoryAction(draft, content, action, events);
  else if (isShopAction(action)) performShopAction(draft, content, action, events);
  else if (isEventAction(action)) performEventAction(draft, content, action, events);
  else if (action.type === 'useItem' && draft.phase !== 'battle') {
    useOutsideBattle(draft, content, action.itemId, events);
  } else {
    performBattleAction(draft, content, action, events);
    // Battle yang dimulai sebuah pilihan event baru saja dimenangkan: naskahnya berlanjut.
    if (draft.phase === 'event') resumeEventAfterBattle(draft, content, events);
  }

  // Naik level menyisakan poin perk; tawarannya muncul begitu hero kembali ke papan.
  settlePerkOffer(draft, content, events);
  return { ok: true, state: draft, events };
}

/** Memakai item habis pakai dari tas di luar battle: efeknya saja, tanpa jatah aksi. */
function useOutsideBattle(
  state: MutableState,
  content: ContentIndex,
  itemId: string,
  events: GameEvent[],
): void {
  consumeCarried(state, itemId);
  events.push({ type: 'itemUsed', itemId });
  const produced = runEffects(
    state,
    content,
    content.item(itemId).use ?? [],
    { owner: HERO_REF, potency: 1, foe: null, purpose: 'effect' },
    events,
  );
  runTriggers(state, produced, content, events);
}

function pickCard(
  state: MutableState,
  column: number,
  content: ContentIndex,
  events: GameEvent[],
): void {
  const cardId = state.board.rows[0]?.[column];
  if (!cardId) throw new Error(`pickCard: kolom ${column} kosong padahal sudah lolos pemeriksaan`);
  const card = content.card(cardId);

  events.push({ type: 'cardPicked', column, cardId });
  state.stats.cardsTaken += 1;
  noteQuestCard(state, content, cardId);

  // Monster dalam jangkauan yang dilewati menyerang lebih dulu, saat hero melangkah.
  for (const attack of passingAttacks(state, content, column)) {
    events.push({ type: 'passingAttack', column: attack.column, monsterId: attack.monsterId });
    dealDamage(state, content, HERO_REF, attack.damage, {}, events);
    runTriggers(state, [{ type: 'damageTaken' }], content, events);
    if (state.hero.hp === 0) {
      endRun(state, 'lost', events);
      return;
    }
  }

  // Kartunya selesai lebih dulu; aturan item dan status baru menyala sesudahnya.
  const occurrences = resolveCard(state, card, content, events);
  occurrences.push({ type: 'cardTaken', cardKind: card.kind });
  runTriggers(state, occurrences, content, events);
  if (state.hero.hp === 0) {
    endRun(state, 'lost', events);
    return;
  }

  // Kartu monster membuka battle (atau dilewati cepat); papan baru maju setelah hero menang.
  if (card.kind === 'monster') {
    if (isQuickWin(state, content, column)) resolveQuickWin(state, content, column, events);
    else startBattle(state, content, column, events);
    return;
  }
  // Kartu pedagang membuka toko; papan maju saat toko ditinggalkan.
  if (card.kind === 'merchant') {
    openShop(state, content, column, events);
    return;
  }
  // Kartu event membuka cerita; papan maju saat event ditutup.
  if (card.kind === 'event') {
    openEvent(state, content, column, card.storyId, events);
    return;
  }
  advanceBoard(state, content, column, events);
}

/** Selesaikan kartu non-monster. Mengembalikan kejadian yang dipicunya, untuk dilaporkan ke mesin efek. */
function resolveCard(
  state: MutableState,
  card: CardDef,
  content: ContentIndex,
  events: GameEvent[],
): Occurrence[] {
  switch (card.kind) {
    case 'monster':
      // Monster diselesaikan lewat battle (`startBattle`), bukan di sini.
      return [];
    case 'merchant':
    case 'event':
      // Toko dan cerita dibuka sesudah aturan item dan status menyala; lihat `pickCard`.
      return [];
    case 'potion':
      healCombatant(state, HERO_REF, card.heal, events);
      return [];
    case 'shield':
      gainShield(state, HERO_REF, card.shield, events);
      return [];
    case 'coin':
      addCoins(state, card.coins, events);
      return [];
    case 'material':
      addMaterial(state, card.materialId, card.amount, events);
      return [];
    case 'treasure': {
      const itemId = card.loot[nextInt(state.rng, 0, card.loot.length - 1)];
      if (itemId !== undefined) grantItem(state, content, itemId, events);
      return [];
    }
  }
}
