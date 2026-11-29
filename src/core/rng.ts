import type { Draft } from './draft';

/**
 * RNG ber-seed (algoritma sfc32). State-nya empat bilangan 32-bit polos supaya
 * ikut tersimpan di dalam GameState. Semua hitungan memakai integer 32-bit,
 * jadi hasilnya identik di semua mesin JavaScript.
 */
export interface RngState {
  readonly a: number;
  readonly b: number;
  readonly c: number;
  readonly d: number;
}

const WARMUP_ROUNDS = 15;

/** Hash string menjadi deretan bilangan 32-bit (xmur3). */
function seedHasher(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return h >>> 0;
  };
}

/** Buat state RNG dari seed. Seed yang sama selalu menghasilkan deretan yang sama. */
export function createRng(seed: string): RngState {
  const next = seedHasher(seed);
  const rng: Draft<RngState> = { a: next(), b: next(), c: next(), d: next() };
  for (let i = 0; i < WARMUP_ROUNDS; i++) nextUint32(rng);
  return rng;
}

/** Bilangan bulat acak 0 sampai 2^32 - 1. Memajukan state RNG di tempat. */
export function nextUint32(rng: Draft<RngState>): number {
  const a = rng.a | 0;
  const b = rng.b | 0;
  const c = rng.c | 0;
  const d = rng.d | 0;
  const t = (((a + b) | 0) + d) | 0;
  rng.d = (d + 1) >>> 0;
  rng.a = (b ^ (b >>> 9)) >>> 0;
  rng.b = (c + (c << 3)) >>> 0;
  rng.c = (((c << 21) | (c >>> 11)) + t) >>> 0;
  return t >>> 0;
}

/**
 * Bilangan bulat acak dari `min` sampai `max` (keduanya termasuk), tanpa bias.
 * Memajukan state RNG di tempat.
 */
export function nextInt(rng: Draft<RngState>, min: number, max: number): number {
  if (!Number.isInteger(min) || !Number.isInteger(max) || min > max) {
    throw new RangeError(`nextInt: rentang tidak sah (${min}..${max})`);
  }
  const range = max - min + 1;
  if (range > 0x1_0000_0000) {
    throw new RangeError(`nextInt: rentang terlalu lebar (${min}..${max})`);
  }
  // Buang nilai di ujung atas supaya tiap hasil punya peluang yang sama persis.
  const limit = Math.floor(0x1_0000_0000 / range) * range;
  let value = nextUint32(rng);
  while (value >= limit) value = nextUint32(rng);
  return min + (value % range);
}
