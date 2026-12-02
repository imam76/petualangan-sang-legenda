import {
  type Action,
  applyAction,
  type ContentIndex,
  createGame,
  describeChoice,
  diceRange,
  displacedBy,
  type GameEvent,
  type GameState,
  type HeroStart,
  type ItemDef,
  intentDamage,
  legalActions,
  parseDice,
  passingAttacks,
  previewBattle,
  slotsOf,
  stockPrice,
} from '../src/core';

/**
 * Bot dan pengukur tempo untuk menyetel angka (#19). Bot bermain seperti
 * pemain yang wajar tetapi tidak jenius: mengobati diri saat HP rendah, memilih
 * kartu yang tidak terlalu berbahaya, bertahan kalau serangan musuh bisa
 * mematikan, dan memakai skill yang cocok. Hasilnya patokan kasar, bukan
 * pengganti playtest dengan manusia.
 */

/** Perkiraan detik yang dihabiskan pemain untuk satu keputusan (berpikir dan menekan tombol). */
export const THINK_SECONDS = { boardPick: 4, battleAction: 2.5 };

/**
 * Perkiraan lama animasi tiap event dalam detik, mengikuti `scenes/battle.ts`
 * (tanpa mempercepat). Event yang tidak tercantum dianggap seketika.
 */
const ANIMATION_SECONDS: Partial<Record<GameEvent['type'], number>> = {
  diceRolled: 1.0,
  passingAttack: 0.45,
  heroAttacked: 0.11,
  enemyDamaged: 0.3,
  heroDamaged: 0.3,
  heroHealed: 0.24,
  shieldGained: 0.22,
  tempShieldGained: 0.22,
  enemyShieldGained: 0.22,
  enemyDefeated: 0.34,
  enemyActed: 0.23,
  enemyJoined: 0.3,
  statusApplied: 0.22,
  statusResisted: 0.2,
  coinsGained: 0.16,
  xpGained: 0.16,
  skillUsed: 0.11,
  itemUsed: 0.11,
  defended: 0.11,
  turnSkipped: 0.98,
  battleEnded: 1.2,
};

export function animationSeconds(events: readonly GameEvent[]): number {
  let total = 0;
  for (const event of events) {
    total += ANIMATION_SECONDS[event.type] ?? 0;
    // Spanduk "Ronde N" tampil mulai ronde ke-2.
    if (event.type === 'roundStarted' && event.round >= 2) total += 0.8;
  }
  return total;
}

function must(state: GameState, action: Action, content: ContentIndex) {
  const result = applyAction(state, action, content);
  if (!result.ok) throw new Error(`Bot memilih action yang ditolak: ${result.error.message}`);
  return result;
}

/** Seberapa menarik kartu di `column` untuk pemain yang berhati-hati. Makin tinggi makin baik. */
function scoreCard(state: GameState, content: ContentIndex, column: number): number {
  const cardId = state.board.rows[0]?.[column];
  if (!cardId) return Number.NEGATIVE_INFINITY;
  const card = content.card(cardId);
  const hpRatio = state.hero.hp / state.hero.maxHp;
  switch (card.kind) {
    case 'potion':
      return hpRatio < 0.5 ? 9 : hpRatio < 0.8 ? 4 : 1;
    case 'shield':
      return 3;
    case 'coin':
      return 2;
    case 'material':
      // Bahan langka lebih dicari daripada bahan biasa.
      return content.material(card.materialId).rarity === 'common' ? 2 : 3;
    case 'merchant':
      // Pedagang hanya berguna kalau ada koin untuk dibelanjakan.
      return state.hero.coins >= 15 ? 4 : 1;
    case 'treasure':
      return 3.5;
    case 'event':
      // Cerita tidak pernah merugikan dengan pasti, dan sering memberi sesuatu.
      return 4;
    case 'monster': {
      const preview = previewBattle(state, content, column);
      if (!preview) return Number.NEGATIVE_INFINITY;
      const enemies = [preview.main, ...preview.reinforcements].map((enemy) =>
        content.monster(enemy.monsterId),
      );
      // Perkiraan HP yang hilang: tiap musuh memukul sekitar dua kali sebelum kalah, elite lebih lama.
      const danger = enemies.reduce(
        (sum, monster) => sum + monster.attack * (monster.tier === 'normal' ? 2 : 3),
        0,
      );
      // Pemain yang sehat mau bertarung demi hadiah; yang terluka menghindar.
      return 3 + 1.5 * enemies.length - danger * (1.45 - hpRatio);
    }
  }
}

const RARITY_RANK = { common: 1, rare: 2, legendary: 3 } as const;

/** Nilai kasar sebuah item untuk bot: rata-rata dadu untuk senjata, kelangkaan untuk lainnya. */
function gearScore(content: ContentIndex, itemId: string): number {
  const item: ItemDef = content.item(itemId);
  if (item.cursed) return -10;
  if (item.kind === 'weapon' && item.weaponDice) {
    const { min, max } = diceRange(parseDice(item.weaponDice));
    return (min + max) / 2;
  }
  const bonus = Object.values(item.bonuses ?? {}).reduce((sum, value) => sum + value, 0);
  return RARITY_RANK[item.rarity] * 2 + bonus + (item.rules ? 1 : 0);
}

/**
 * Slot terlemah untuk item `kind`: kosong dulu, lalu yang isinya bernilai paling
 * rendah. Slot berisi barang terkutuk dilewati. `null` kalau tidak ada.
 */
function weakestSlot(state: GameState, content: ContentIndex, itemId: string) {
  const slots = slotsOf(content.item(itemId).kind).flatMap((slot) => {
    const current = state.hero.equipment[slot];
    if (current !== null && content.item(current).cursed) return [];
    return [{ slot, score: current === null ? -Infinity : gearScore(content, current) }];
  });
  return slots.sort((a, b) => a.score - b.score)[0] ?? null;
}

/**
 * Pasang perlengkapan di tas yang lebih baik dari yang terpasang. Barang yang akan
 * menurunkan barang lain (senjata dua tangan dan tameng) dilewati, supaya bot tidak
 * bolak-balik menukar keduanya.
 */
function chooseGearAction(state: GameState, content: ContentIndex): Action | null {
  for (const itemId of state.hero.bag) {
    if (displacedBy(state.hero, content, itemId) !== null) continue;
    const target = weakestSlot(state, content, itemId);
    if (target && gearScore(content, itemId) > target.score) {
      return { type: 'equip', itemId, slot: target.slot };
    }
  }
  return null;
}

/** Perk: yang paling langka dulu; selebihnya menurut urutan tawaran. */
function choosePerkAction(state: GameState, content: ContentIndex): Action {
  const choices = state.perkOffer ?? [];
  const best = choices.reduce((a, b) =>
    RARITY_RANK[content.perk(b).rarity] > RARITY_RANK[content.perk(a).rarity] ? b : a,
  );
  return { type: 'choosePerk', perkId: best };
}

/**
 * Toko: pulihkan HP kalau terluka, beli equipment dan jimat terbaik yang
 * terjangkau, simpan koin untuk ramuan kalau persediaan menipis, lalu pergi.
 */
function chooseShopAction(state: GameState, content: ContentIndex): Action {
  const legal = legalActions(state, content);
  const { hero } = state;
  const has = (type: Action['type']) => legal.find((action) => action.type === type);

  const heal = has('buyHeal');
  if (heal && hero.hp <= hero.maxHp * 0.6) return heal;

  const gear = chooseGearAction(state, content);
  if (gear) return gear;

  let best: { action: Action; score: number } | null = null;
  for (const action of legal) {
    if (action.type !== 'buy') continue;
    const entry = state.shop?.stock[action.index];
    if (!entry) continue;
    const item = content.item(entry.itemId);
    let score = gearScore(content, item.id);
    if (item.kind === 'consumable') score = hero.consumables.length < 2 ? 5 : 0;
    else if (slotsOf(item.kind).length > 0) {
      // Hanya beli perlengkapan yang benar-benar lebih baik dari yang terpasang.
      const target = weakestSlot(state, content, item.id);
      if (!target || gearScore(content, item.id) <= target.score) score = 0;
    }
    if (score > 0 && (!best || score > best.score)) best = { action, score };
  }
  if (best) return best.action;
  if (heal && hero.hp < hero.maxHp && hero.coins >= (stockPrice(state, content, 0) ?? 0) + 40) {
    return heal;
  }
  return has('leaveShop') ?? (legal[0] as Action);
}

/**
 * Nilai kartu dikurangi serangan monster yang dilewati: damage-nya pasti, jadi
 * ditimbang seperti bahaya battle, makin berat saat HP makin rendah.
 */
function scorePick(state: GameState, content: ContentIndex, column: number): number {
  const passing = passingAttacks(state, content, column).reduce(
    (sum, attack) => sum + attack.damage,
    0,
  );
  const hpRatio = state.hero.hp / state.hero.maxHp;
  // Serangan yang menumbangkan hero tidak pernah dipilih kalau ada jalan lain.
  if (passing >= state.hero.hp + state.hero.shield) return Number.NEGATIVE_INFINITY;
  return scoreCard(state, content, column) - passing * (1.45 - hpRatio);
}

function chooseBoardAction(state: GameState, content: ContentIndex): Action {
  const gear = chooseGearAction(state, content);
  if (gear) return gear;
  const picks = legalActions(state, content).flatMap((action) =>
    action.type === 'pickCard' ? [action] : [],
  );
  const best = picks.reduce((a, b) =>
    scorePick(state, content, b.column) > scorePick(state, content, a.column) ? b : a,
  );
  return best;
}

function chooseBattleAction(state: GameState, content: ContentIndex): Action {
  const battle = state.battle;
  const legal = legalActions(state, content);
  if (!battle) return legal[0] as Action;
  const { hero } = state;
  const has = (predicate: (action: Action) => boolean) => legal.find(predicate);

  // Serangan yang akan datang di giliran musuh berikutnya. Musuh pingsan tidak menyerang.
  const incoming = battle.enemies.reduce((sum, enemy) => {
    const stunned = enemy.statuses.some((status) => content.status(status.id).skipsTurn === true);
    return sum + (stunned ? 0 : (intentDamage(content, hero, enemy) ?? 0));
  }, 0);
  const cover = hero.shield + battle.tempShield;

  const potion = has((action) => action.type === 'useItem');
  if (potion && (hero.hp <= 10 || (hero.hp + cover <= incoming + 2 && hero.hp <= 15)))
    return potion;

  const defend = has((action) => action.type === 'defend');
  if (defend && incoming - cover >= hero.hp - 2) return defend;

  const target = [...battle.enemies].sort((a, b) => a.hp - b.hp || a.slot - b.slot)[0];
  const skill = (id: string, slot?: number) =>
    has(
      (action) =>
        action.type === 'useSkill' &&
        action.skillId === id &&
        (slot === undefined || action.target === slot),
    );
  const threat = [...battle.enemies].sort(
    (a, b) => (intentDamage(content, hero, b) ?? 0) - (intentDamage(content, hero, a) ?? 0),
  )[0];

  const stunTarget =
    threat &&
    (intentDamage(content, hero, threat) ?? 0) >= 5 &&
    !threat.statuses.some((status) => status.id === 'pingsan' || status.id === 'tegar');
  if (stunTarget && threat) {
    const stun = skill('hantaman_perisai', threat.slot);
    if (stun) return stun;
  }
  if (battle.enemies.length >= 2) {
    const roar = skill('raungan_perang');
    if (roar && battle.enemies.some((enemy) => !enemy.statuses.some((s) => s.id === 'lemah'))) {
      return roar;
    }
  }
  if (target) {
    const slash = skill('tebasan_kuat', target.slot);
    if (slash && target.hp > 6) return slash;
    const venom = skill('tusukan_berbisa', target.slot);
    if (venom && target.hp > 10 && !target.statuses.some((status) => status.id === 'racun')) {
      return venom;
    }
    const strike = has((action) => action.type === 'attack' && action.target === target.slot);
    if (strike) return strike;
  }
  return has((action) => action.type === 'endTurn') ?? (legal[0] as Action);
}

/**
 * Kartu event: bot mengambil pilihan pertama yang terbuka dan tidak memulai battle,
 * seperti pemain yang berhati-hati; kalau hanya ada pilihan bertarung, ia bertarung.
 */
function chooseEventAction(state: GameState, content: ContentIndex): Action {
  const legal = legalActions(state, content);
  const peaceful = legal.find((action) => {
    if (action.type !== 'chooseEvent') return action.type === 'leaveEvent';
    const choice = state.event?.choices.find((one) => one.index === action.index);
    return choice !== undefined && describeChoice(state, content, choice).battle === null;
  });
  return peaceful ?? (legal[0] as Action);
}

export function chooseAction(state: GameState, content: ContentIndex): Action {
  if (state.perkOffer !== null) return choosePerkAction(state, content);
  if (state.phase === 'battle') return chooseBattleAction(state, content);
  if (state.phase === 'shop') return chooseShopAction(state, content);
  if (state.phase === 'event') return chooseEventAction(state, content);
  return chooseBoardAction(state, content);
}

export interface BattleReport {
  /** Tingkat musuh utama. */
  readonly tier: 'normal' | 'elite' | 'boss';
  /** Jumlah musuh yang akhirnya terlibat (utama dan bala bantuan). */
  readonly enemies: number;
  /** Ronde terakhir battle: sama dengan jumlah giliran hero. */
  readonly rounds: number;
  readonly heroActions: number;
  readonly hpLost: number;
  readonly won: boolean;
  /** Perkiraan lama dalam detik (animasi ditambah waktu berpikir). */
  readonly seconds: number;
}

export interface RunReport {
  readonly outcome: 'won' | 'lost';
  readonly battles: readonly BattleReport[];
  readonly boardPicks: number;
  readonly seconds: number;
  readonly finalHp: number;
  /** Level hero di akhir run. */
  readonly finalLevel: number;
  /** Monster yang dilewati cepat (#21). */
  readonly quickWins: number;
  readonly perks: number;
  /** Item yang didapat sepanjang run (termasuk yang dibeli). */
  readonly itemsGained: number;
  readonly shopVisits: number;
  readonly coinsSpent: number;
  /** Jumlah bahan yang dikumpulkan (#69). */
  readonly materialsGained: number;
}

/** Mainkan satu run sampai selesai dan catat tiap battle. */
export function playRun(
  seed: string,
  content: ContentIndex,
  regionId: string,
  hero?: HeroStart,
): RunReport {
  let state = createGame({ seed, regionId, ...(hero ? { hero } : {}) }, content);
  const battles: BattleReport[] = [];
  let boardPicks = 0;
  let seconds = 0;
  let quickWins = 0;
  let itemsGained = 0;
  let shopVisits = 0;
  let coinsSpent = 0;
  let materialsGained = 0;
  let current: {
    tier: BattleReport['tier'];
    enemies: number;
    rounds: number;
    actions: number;
    startHp: number;
    seconds: number;
  } | null = null;

  for (let step = 0; state.phase !== 'ended' && step < 2000; step++) {
    const action = chooseAction(state, content);
    const beforePhase = state.phase;
    const result = must(state, action, content);
    const time = animationSeconds(result.events);

    for (const event of result.events) {
      if (event.type === 'battleSkipped') quickWins += 1;
      if (event.type === 'itemGained') itemsGained += 1;
      if (event.type === 'shopOpened') shopVisits += 1;
      if (event.type === 'coinsSpent') coinsSpent += event.amount;
      if (event.type === 'materialGained') materialsGained += event.amount;
      if (event.type === 'battleStarted') {
        const main = content.monster(event.enemies[0]?.monsterId ?? '');
        current = {
          tier: main.tier,
          enemies: event.enemies.length + event.reinforcements.length,
          rounds: 1,
          actions: 0,
          startHp: state.hero.hp,
          seconds: 0,
        };
      }
      if (current && event.type === 'roundStarted')
        current.rounds = Math.max(current.rounds, event.round);
      if (current && event.type === 'enemyJoined' && event.cause === 'summon') current.enemies += 1;
    }

    if (action.type === 'pickCard') {
      boardPicks += 1;
      seconds += THINK_SECONDS.boardPick;
    } else if (current) {
      current.actions += 1;
      current.seconds += THINK_SECONDS.battleAction + time;
    } else {
      // Memilih perk, belanja, dan mengatur tas juga butuh waktu berpikir.
      seconds += THINK_SECONDS.boardPick;
    }
    seconds += time;

    const next = result.state;
    if (current && beforePhase === 'battle' && next.phase !== 'battle') {
      const won = result.events.some(
        (event) => event.type === 'battleEnded' && event.outcome === 'won',
      );
      battles.push({
        tier: current.tier,
        enemies: current.enemies,
        rounds: current.rounds,
        heroActions: current.actions,
        hpLost: Math.max(0, current.startHp - next.hero.hp),
        won,
        seconds: current.seconds,
      });
      seconds += current.seconds - time;
      current = null;
    } else if (current && next.phase === 'battle') {
      // Waktu battle dihitung per langkah di atas.
    }
    state = next;
  }

  return {
    outcome: state.outcome === 'won' ? 'won' : 'lost',
    battles,
    boardPicks,
    seconds: Math.round(seconds),
    finalHp: state.hero.hp,
    finalLevel: state.hero.level,
    quickWins,
    perks: state.hero.perks.length,
    itemsGained,
    shopVisits,
    coinsSpent,
    materialsGained,
  };
}

export interface Summary {
  readonly runs: number;
  readonly winRate: number;
  readonly normal: {
    count: number;
    meanRounds: number;
    p90Rounds: number;
    meanSeconds: number;
    p95Seconds: number;
    maxSeconds: number;
  };
  readonly elite: { count: number; meanRounds: number; meanSeconds: number };
  readonly boss: { count: number; meanRounds: number; meanSeconds: number };
  readonly meanBattlesPerRun: number;
  readonly meanRunSeconds: number;
  readonly meanFinalLevel: number;
  readonly meanQuickWins: number;
  readonly meanPerks: number;
  readonly meanItemsGained: number;
  readonly meanShopVisits: number;
  readonly meanCoinsSpent: number;
  readonly meanMaterialsGained: number;
}

const mean = (values: readonly number[]) =>
  values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length;

function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ?? 0;
}

export function summarize(reports: readonly RunReport[]): Summary {
  const all = reports.flatMap((report) => report.battles);
  const of = (tier: BattleReport['tier']) => all.filter((battle) => battle.tier === tier);
  const normal = of('normal');
  const elite = of('elite');
  const boss = of('boss');
  return {
    runs: reports.length,
    winRate: reports.filter((report) => report.outcome === 'won').length / reports.length,
    normal: {
      count: normal.length,
      meanRounds: mean(normal.map((b) => b.rounds)),
      p90Rounds: percentile(
        normal.map((b) => b.rounds),
        0.9,
      ),
      meanSeconds: mean(normal.map((b) => b.seconds)),
      p95Seconds: percentile(
        normal.map((b) => b.seconds),
        0.95,
      ),
      maxSeconds: Math.max(0, ...normal.map((b) => b.seconds)),
    },
    elite: {
      count: elite.length,
      meanRounds: mean(elite.map((b) => b.rounds)),
      meanSeconds: mean(elite.map((b) => b.seconds)),
    },
    boss: {
      count: boss.length,
      meanRounds: mean(boss.map((b) => b.rounds)),
      meanSeconds: mean(boss.map((b) => b.seconds)),
    },
    meanBattlesPerRun: mean(reports.map((report) => report.battles.length)),
    meanRunSeconds: mean(reports.map((report) => report.seconds)),
    meanFinalLevel: mean(reports.map((report) => report.finalLevel)),
    meanQuickWins: mean(reports.map((report) => report.quickWins)),
    meanPerks: mean(reports.map((report) => report.perks)),
    meanItemsGained: mean(reports.map((report) => report.itemsGained)),
    meanShopVisits: mean(reports.map((report) => report.shopVisits)),
    meanCoinsSpent: mean(reports.map((report) => report.coinsSpent)),
    meanMaterialsGained: mean(reports.map((report) => report.materialsGained)),
  };
}
