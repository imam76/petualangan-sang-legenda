import type { Action, ActionError, ActionResult, GameEvent } from './actions';
import {
  checkBattleAction,
  isQuickWin,
  performBattleAction,
  resolveQuickWin,
  startBattle,
} from './battle';
import { placeStoryRow } from './beats';
import {
  addCoins,
  gainShield,
  grantItem,
  HERO_REF,
  healCombatant,
  type MutableState,
} from './combat';
import { type CardDef, type ContentIndex, slotOf } from './content';
import { generateRegionDeck } from './deck';
import { cloneAsDraft } from './draft';
import { runTriggers } from './effect-runner';
import type { Occurrence } from './effects';
import { advanceBoard, endRun } from './flow';
import { heroSkills } from './hero';
import {
  checkInventoryAction,
  cursedCarried,
  isInventoryAction,
  performInventoryAction,
} from './inventory';
import { checkChoosePerk, performChoosePerk, settlePerkOffer } from './perks';
import { createRng, nextInt } from './rng';
import {
  BOARD_COLUMNS,
  CENTER_COLUMN,
  DEFAULT_HERO_NAME,
  EQUIP_SLOTS,
  HERO_BASE_MAX_HP,
  HERO_BASE_STATS,
  HERO_NAME_MAX_LENGTH,
  INVENTORY_LIMIT,
  PORTRAIT_LAYERS,
  VISIBLE_ROWS,
} from './rules';
import { checkShopAction, isShopAction, openShop, performShopAction } from './shop';
import type { Equipment, GameState, HeroStats, Portrait } from './state';
import {
  checkEventAction,
  isEventAction,
  openEvent,
  performEventAction,
  resumeEventAfterBattle,
} from './story';

/**
 * Bekal awal hero. Tanpa `classId`, hero memakai stat dasar dan tangan kosong;
 * dengan kelas, bekalnya berasal dari kelas lalu latar belakang. Isian yang
 * ditulis di sini selalu menang atas kelas, jadi test bisa menimpa seperlunya.
 */
export interface HeroStart {
  /** Nama hero; kosong atau tidak ditulis berarti `DEFAULT_HERO_NAME`. */
  readonly name?: string;
  readonly classId?: string;
  /** Bonus stat latar belakang ditambahkan ke stat awal. */
  readonly backgroundId?: string;
  /** Pilihan tiap lapis portrait; semua lapis harus ada. */
  readonly portrait?: Portrait;
  /** Stat yang berbeda dari kelas (atau dari `HERO_BASE_STATS` kalau tanpa kelas). */
  readonly stats?: Partial<HeroStats>;
  readonly maxHp?: number;
  /** Item habis pakai di inventory, paling banyak `INVENTORY_LIMIT`. */
  readonly consumables?: readonly string[];
  /** Skill dasar yang dikuasai. */
  readonly skills?: readonly string[];
  /** Equipment awal per slot. */
  readonly equipment?: { readonly [K in keyof Equipment]?: string };
}

export interface GameConfig {
  /**
   * Seed run. Core tidak boleh membuat keacakan sendiri, jadi seed selalu
   * datang dari luar (layar judul, simulator, atau host co-op).
   */
  readonly seed: string;
  /** Wilayah yang dimainkan. */
  readonly regionId: string;
  /** Bekal awal hero; tanpa ini hero membawa stat dasar dan tangan kosong. */
  readonly hero?: HeroStart;
}

/** Nama yang sah: dirapikan spasinya, dibatasi panjangnya, dan tidak pernah kosong. */
export function cleanHeroName(name: string | undefined): string {
  const cleaned = (name ?? '').replace(/\s+/g, ' ').trim().slice(0, HERO_NAME_MAX_LENGTH).trim();
  return cleaned === '' ? DEFAULT_HERO_NAME : cleaned;
}

function buildPortrait(portrait: Portrait | undefined, content: ContentIndex): Portrait | null {
  if (!portrait) return null;
  const result = {} as { -readonly [K in keyof Portrait]: string };
  for (const layer of PORTRAIT_LAYERS) {
    const partId = portrait[layer];
    if (typeof partId !== 'string' || content.portraitPart(partId).layer !== layer) {
      throw new Error(`Portrait: pilihan lapis "${layer}" tidak sah (${String(partId)})`);
    }
    result[layer] = partId;
  }
  return result;
}

/**
 * State awal sebuah run baru: dek wilayah disusun, tiga baris pertama dibuka,
 * dan alur cerita wilayah diperiksa (cerita pembuka langsung menjadi baris terdepan).
 */
export function createGame(config: GameConfig, content: ContentIndex): GameState {
  const region = content.region(config.regionId);
  const rng = cloneAsDraft(createRng(config.seed));
  const deck = generateRegionDeck(region, content, rng);
  const rows = deck.splice(0, VISIBLE_ROWS);

  const start = config.hero ?? {};
  const cls = start.classId === undefined ? null : content.class(start.classId);
  const background =
    start.backgroundId === undefined ? null : content.background(start.backgroundId);

  const consumables = [...(start.consumables ?? cls?.consumables ?? [])];
  if (consumables.length > INVENTORY_LIMIT) {
    throw new Error(
      `Hero tidak boleh membawa lebih dari ${INVENTORY_LIMIT} item habis pakai, tetapi bekalnya ${consumables.length}`,
    );
  }
  for (const itemId of consumables) {
    if (content.item(itemId).kind !== 'consumable') {
      throw new Error(`Bekal awal "${itemId}" bukan item habis pakai`);
    }
  }
  const skills = [...(start.skills ?? cls?.skills ?? [])];
  for (const skillId of skills) content.skill(skillId);

  const equipment: { -readonly [K in keyof Equipment]: string | null } = {
    weapon: null,
    armor: null,
    accessory: null,
  };
  const wanted = { ...cls?.equipment, ...start.equipment };
  for (const slot of EQUIP_SLOTS) {
    const itemId = wanted[slot];
    if (itemId === undefined) continue;
    if (slotOf(content.item(itemId).kind) !== slot) {
      throw new Error(`Equipment awal "${itemId}" bukan item ${slot}`);
    }
    equipment[slot] = itemId;
  }

  // Stat awal: dasar (atau kelas), ditimpa bekal, lalu bonus latar belakang.
  const stats: { -readonly [K in keyof HeroStats]: number } = {
    ...(cls ? { strength: 0, agility: 0, wit: 0, charisma: 0, ...cls.stats } : HERO_BASE_STATS),
    ...start.stats,
  };
  for (const [stat, bonus] of Object.entries(background?.bonuses ?? {})) {
    const key = stat as keyof HeroStats;
    stats[key] = Math.max(0, stats[key] + bonus);
  }
  const maxHp = start.maxHp ?? cls?.maxHp ?? HERO_BASE_MAX_HP;

  const state: MutableState = {
    seed: config.seed,
    rng,
    phase: 'exploring',
    outcome: null,
    regionId: region.id,
    depth: 0,
    hero: {
      name: cleanHeroName(start.name),
      classId: cls?.id ?? null,
      backgroundId: background?.id ?? null,
      portrait: buildPortrait(start.portrait, content),
      hp: maxHp,
      maxHp,
      shield: 0,
      coins: 0,
      xp: 0,
      level: 1,
      perkPoints: 0,
      perks: [],
      column: CENTER_COLUMN,
      stats,
      items: [],
      equipment,
      bag: [],
      consumables,
      skills,
      statuses: [],
    },
    board: { rows, deck, storyRow: null },
    battle: null,
    shop: null,
    event: null,
    flags: {},
    beats: [],
    ending: null,
    perkOffer: null,
    stats: { cardsTaken: 0, monstersDefeated: 0 },
  };
  // Alur cerita: cerita pembuka (kalau ada) langsung menjadi baris terdepan.
  placeStoryRow(state, content, []);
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
      ...[...new Set(hero.bag)].map((itemId): Action => ({ type: 'equip', itemId })),
      ...EQUIP_SLOTS.map((slot): Action => ({ type: 'unequip', slot })),
      ...[...new Set([...hero.bag, ...hero.items, ...hero.consumables])].map(
        (itemId): Action => ({ type: 'discard', itemId }),
      ),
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
  else {
    performBattleAction(draft, content, action, events);
    // Battle yang dimulai sebuah pilihan event baru saja dimenangkan: naskahnya berlanjut.
    if (draft.phase === 'event') resumeEventAfterBattle(draft, content, events);
  }

  // Naik level menyisakan poin perk; tawarannya muncul begitu hero kembali ke papan.
  settlePerkOffer(draft, content, events);
  return { ok: true, state: draft, events };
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
    case 'treasure': {
      const itemId = card.loot[nextInt(state.rng, 0, card.loot.length - 1)];
      if (itemId !== undefined) grantItem(state, content, itemId, events);
      return [];
    }
  }
}
