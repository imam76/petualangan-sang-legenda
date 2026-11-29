import type { Draft } from './draft';
import { nextInt, type RngState } from './rng';

/**
 * Dadu `NdS+M`: lempar N dadu bersisi S, jumlahkan, lalu tambah M. Contoh
 * `1d6+2`; N boleh dihilangkan (`d6`), dan M boleh negatif atau dihilangkan.
 */
export interface DiceSpec {
  readonly count: number;
  readonly sides: number;
  readonly modifier: number;
}

/** Batas wajar notasi dadu (keduanya termasuk); tujuannya menangkap salah ketik. */
export const DICE_LIMITS = {
  count: [1, 10],
  sides: [2, 100],
  modifier: [-99, 99],
} as const satisfies Record<keyof DiceSpec, readonly [number, number]>;

const DICE_PATTERN = /^(\d+)?d(\d+)(?:([+-])(\d+))?$/;

function parseParts(text: string): DiceSpec | string {
  const match = DICE_PATTERN.exec(text.trim());
  if (!match) {
    return `notasi dadu ${JSON.stringify(text)} tidak sah; bentuknya NdS+M, misalnya "1d6+2"`;
  }
  const count = match[1] === undefined ? 1 : Number(match[1]);
  const sides = Number(match[2]);
  const modifier = match[3] === undefined ? 0 : Number(match[4]) * (match[3] === '-' ? -1 : 1);

  const parts = [
    { label: 'jumlah dadu', value: count, limits: DICE_LIMITS.count },
    { label: 'sisi dadu', value: sides, limits: DICE_LIMITS.sides },
    { label: 'modifier', value: modifier, limits: DICE_LIMITS.modifier },
  ];
  for (const { label, value, limits } of parts) {
    const [min, max] = limits;
    if (value < min || value > max) {
      return `${label} pada ${JSON.stringify(text)} harus ${min} sampai ${max}, tetapi nilainya ${value}`;
    }
  }
  return { count, sides, modifier };
}

/** Alasan sebuah notasi dadu tidak sah, atau `null` kalau sah. */
export function diceProblem(text: unknown): string | null {
  if (typeof text !== 'string')
    return `notasi dadu harus berupa teks, tetapi nilainya ${String(text)}`;
  const parsed = parseParts(text);
  return typeof parsed === 'string' ? parsed : null;
}

/** Urai notasi dadu. Melempar error kalau tidak sah. */
export function parseDice(text: string): DiceSpec {
  const parsed = parseParts(text);
  if (typeof parsed === 'string') throw new RangeError(parsed);
  return parsed;
}

/** Tulis dadu dalam notasi baku, misalnya `1d6+2`. */
export function formatDice(dice: DiceSpec): string {
  const modifier =
    dice.modifier === 0 ? '' : dice.modifier > 0 ? `+${dice.modifier}` : `${dice.modifier}`;
  return `${dice.count}d${dice.sides}${modifier}`;
}

/** Hasil terkecil dan terbesar yang mungkin dari sebuah dadu. */
export function diceRange(dice: DiceSpec): { readonly min: number; readonly max: number } {
  return { min: dice.count + dice.modifier, max: dice.count * dice.sides + dice.modifier };
}

export interface DiceRoll {
  /** Hasil tiap dadu, berurutan. */
  readonly rolls: readonly number[];
  /** Modifier dari notasinya. */
  readonly modifier: number;
  /** Jumlah semua dadu ditambah modifier. */
  readonly total: number;
}

/**
 * Lempar dadu memakai RNG ber-seed; memajukan state RNG di tempat. Dadu yang
 * sama pada RNG yang sama selalu menghasilkan lemparan yang sama.
 */
export function rollDice(rng: Draft<RngState>, dice: DiceSpec | string): DiceRoll {
  const spec = typeof dice === 'string' ? parseDice(dice) : dice;
  const rolls = Array.from({ length: spec.count }, () => nextInt(rng, 1, spec.sides));
  return {
    rolls,
    modifier: spec.modifier,
    total: rolls.reduce((sum, roll) => sum + roll, 0) + spec.modifier,
  };
}

export interface SkillCheckResult {
  /** Hasil dadu d20. */
  readonly roll: number;
  /** Modifier dari stat. */
  readonly modifier: number;
  readonly total: number;
  readonly dc: number;
  readonly success: boolean;
}

/**
 * Skill check: `1d20 + modifier` melawan `dc`; berhasil kalau hasilnya sama
 * dengan atau lebih dari `dc`. Angka 1 dan 20 tidak punya aturan khusus.
 */
export function rollSkillCheck(
  rng: Draft<RngState>,
  modifier: number,
  dc: number,
): SkillCheckResult {
  const roll = nextInt(rng, 1, 20);
  const total = roll + modifier;
  return { roll, modifier, total, dc, success: total >= dc };
}
