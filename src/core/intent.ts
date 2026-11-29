import type { GameEvent } from './actions';
import { attackDamage, type MutableState } from './combat';
import type { ContentIndex, IntentDef, MonsterDef, PatternCondition } from './content';
import type { Draft } from './draft';
import { nextInt } from './rng';
import { BOARD_COLUMNS } from './rules';
import type { EnemyState, HeroState, Intent } from './state';

/**
 * Niat musuh: pola perilaku di data diubah menjadi satu aksi pasti untuk
 * giliran berikutnya. Niat ditetapkan di akhir giliran musuh (dan saat musuh
 * masuk battle) dan disimpan di state, jadi yang tampil ke pemain adalah
 * persis yang akan dijalankan.
 */

/** Kolom battle yang kosong: tidak ditempati musuh dan tidak dipesan bala bantuan. */
export function freeSlot(state: MutableState): number | null {
  const battle = state.battle;
  if (!battle) return null;
  for (let slot = 0; slot < BOARD_COLUMNS; slot++) {
    const taken =
      battle.enemies.some((enemy) => enemy.slot === slot) ||
      battle.reinforcements.some((pending) => pending.slot === slot);
    if (!taken) return slot;
  }
  return null;
}

function conditionMet(
  when: PatternCondition,
  enemy: { readonly hp: number; readonly maxHp: number },
  round: number,
): boolean {
  if (when.hpBelowPercent !== undefined && !(enemy.hp * 100 < when.hpBelowPercent * enemy.maxHp)) {
    return false;
  }
  return when.fromRound === undefined || round >= when.fromRound;
}

/** Ubah aksi di data menjadi niat dengan angka pasti. Serang berat dimulai dengan ancang-ancang. */
function resolveIntent(content: ContentIndex, monster: MonsterDef, def: IntentDef): Intent {
  switch (def.kind) {
    case 'attack':
      return { kind: 'attack', damage: def.damage ?? monster.attack };
    case 'heavyAttack':
      return { kind: 'windup', damage: def.damage };
    case 'defend':
      return { kind: 'defend', shield: def.shield };
    case 'applyStatus':
      return {
        kind: 'applyStatus',
        status: def.status,
        potency: def.potency ?? 1,
        duration: def.duration ?? content.status(def.status).defaultDuration,
      };
    case 'summon':
      return { kind: 'summon', monsterId: def.monsterId };
  }
}

/** Panggil bantuan hanya bisa dipilih kalau masih ada kolom kosong. */
function feasible(state: MutableState, def: IntentDef): boolean {
  return def.kind !== 'summon' || freeSlot(state) !== null;
}

/** Pilih satu aksi dari pola yang aktif. Aksi yang tidak mungkin dilewati; kalau semuanya tidak mungkin, menyerang biasa. */
function pickFromPattern(
  state: MutableState,
  enemy: Draft<EnemyState>,
  pattern: MonsterDef['patterns'][number],
): IntentDef {
  if ('sequence' in pattern) {
    const length = pattern.sequence.length;
    for (let offset = 0; offset < length; offset++) {
      const index = (enemy.step + offset) % length;
      const candidate = pattern.sequence[index];
      if (candidate && feasible(state, candidate)) {
        enemy.step = (index + 1) % length;
        return candidate;
      }
    }
    return { kind: 'attack' };
  }

  const options = pattern.weighted.filter((option) => feasible(state, option.intent));
  const total = options.reduce((sum, option) => sum + option.weight, 0);
  if (total === 0) return { kind: 'attack' };
  // Undian memajukan RNG state, sama seperti lemparan dadu.
  let roll = nextInt(state.rng, 1, total);
  for (const option of options) {
    roll -= option.weight;
    if (roll <= 0) return option.intent;
  }
  return { kind: 'attack' };
}

export interface ChooseOptions {
  /** Ronde tempat niat ini akan dijalankan; dipakai syarat `fromRound`. Niat dipilih di akhir giliran musuh, jadi biasanya ronde berikutnya. */
  readonly round: number;
  /** Musuh baru saja berancang-ancang, jadi niat berikutnya pasti serang berat dan pola tidak disentuh. */
  readonly afterWindup?: boolean;
}

/**
 * Tetapkan niat berikutnya untuk `enemy`. Pola yang dipakai adalah yang pertama
 * syaratnya terpenuhi; berganti pola memulai urutannya dari awal.
 */
export function chooseIntent(
  state: MutableState,
  content: ContentIndex,
  enemy: Draft<EnemyState>,
  events: GameEvent[],
  { round, afterWindup = false }: ChooseOptions,
): void {
  if (afterWindup && enemy.intent.kind === 'windup') {
    enemy.intent = { kind: 'heavyAttack', damage: enemy.intent.damage };
  } else {
    const monster = content.monster(enemy.monsterId);
    // Pola terakhir tidak bersyarat (dijamin validasi konten), jadi selalu ada yang cocok.
    const index = monster.patterns.findIndex(
      (pattern) => pattern.when === undefined || conditionMet(pattern.when, enemy, round),
    );
    const pattern = monster.patterns[index];
    if (!pattern) throw new Error(`Monster "${monster.id}" tidak punya pola yang cocok`);
    if (index !== enemy.patternIndex) {
      enemy.patternIndex = index;
      enemy.step = 0;
    }
    enemy.intent = resolveIntent(content, monster, pickFromPattern(state, enemy, pattern));
  }
  events.push({ type: 'intentChosen', slot: enemy.slot, intent: { ...enemy.intent } });
}

/**
 * Damage yang akan diterima hero dari niat `enemy` saat ini, sudah dipengaruhi
 * Lemah milik musuh dan Rentan milik hero, tetapi sebelum diserap Perisai.
 * `null` kalau niatnya bukan serangan. Dipakai tampilan dan aksi musuh, jadi
 * angka yang terlihat sama dengan yang terjadi.
 */
export function intentDamage(
  content: ContentIndex,
  hero: Pick<HeroState, 'statuses'>,
  enemy: Pick<EnemyState, 'intent' | 'statuses'>,
): number | null {
  const intent = enemy.intent;
  if (intent.kind !== 'attack' && intent.kind !== 'heavyAttack' && intent.kind !== 'windup') {
    return null;
  }
  return attackDamage(content, enemy.statuses, hero.statuses, intent.damage);
}
