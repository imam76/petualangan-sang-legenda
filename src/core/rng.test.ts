import { describe, expect, test } from 'bun:test';
import { cloneAsDraft } from './draft';
import { createRng, nextInt, nextUint32 } from './rng';

function take(seed: string, count: number): number[] {
  const rng = cloneAsDraft(createRng(seed));
  return Array.from({ length: count }, () => nextUint32(rng));
}

describe('rng', () => {
  test('seed yang sama menghasilkan deretan yang sama', () => {
    expect(take('legenda', 50)).toEqual(take('legenda', 50));
  });

  test('seed yang berbeda menghasilkan deretan yang berbeda', () => {
    expect(take('legenda', 50)).not.toEqual(take('legenda2', 50));
    expect(take('', 50)).not.toEqual(take(' ', 50));
  });

  test('deretan untuk seed tertentu tidak berubah antar-versi', () => {
    // Kalau test ini gagal, algoritma RNG berubah: save lama dan replay
    // tidak akan menghasilkan run yang sama lagi.
    expect(take('legenda', 4)).toEqual([940535157, 1905710537, 1772569651, 1064400699]);
  });

  test('state RNG berupa bilangan 32-bit tak bertanda yang aman untuk JSON', () => {
    const rng = cloneAsDraft(createRng('json'));
    for (let i = 0; i < 1000; i++) {
      nextUint32(rng);
      for (const part of [rng.a, rng.b, rng.c, rng.d]) {
        expect(Number.isInteger(part)).toBe(true);
        expect(part).toBeGreaterThanOrEqual(0);
        expect(part).toBeLessThanOrEqual(0xffff_ffff);
      }
    }
    expect(JSON.parse(JSON.stringify(rng))).toStrictEqual(rng);
  });

  test('deretan berlanjut sama setelah state melewati JSON', () => {
    const original = cloneAsDraft(createRng('lanjut'));
    for (let i = 0; i < 10; i++) nextUint32(original);
    const restored = JSON.parse(JSON.stringify(original));
    for (let i = 0; i < 20; i++) {
      expect(nextUint32(restored)).toBe(nextUint32(original));
    }
  });

  test('nextInt selalu di dalam rentang dan mencapai kedua ujungnya', () => {
    const rng = cloneAsDraft(createRng('rentang'));
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const value = nextInt(rng, -2, 3);
      expect(value).toBeGreaterThanOrEqual(-2);
      expect(value).toBeLessThanOrEqual(3);
      seen.add(value);
    }
    expect([...seen].sort((x, y) => x - y)).toEqual([-2, -1, 0, 1, 2, 3]);
  });

  test('nextInt menyebar merata (d6, 60.000 lemparan)', () => {
    const rng = cloneAsDraft(createRng('sebaran'));
    const counts = new Array<number>(6).fill(0);
    const rolls = 60_000;
    for (let i = 0; i < rolls; i++) {
      const face = nextInt(rng, 1, 6);
      counts[face - 1] = (counts[face - 1] ?? 0) + 1;
    }
    const expected = rolls / 6;
    for (const count of counts) {
      // Simpangan baku sekitar 91; batas 5% (500) jauh di luar kebetulan.
      expect(Math.abs(count - expected)).toBeLessThan(expected * 0.05);
    }
  });

  test('nextInt dengan rentang satu nilai mengembalikan nilai itu', () => {
    const rng = cloneAsDraft(createRng('satu'));
    expect(nextInt(rng, 7, 7)).toBe(7);
  });

  test('nextInt menolak rentang yang tidak sah', () => {
    const rng = cloneAsDraft(createRng('salah'));
    expect(() => nextInt(rng, 5, 1)).toThrow(RangeError);
    expect(() => nextInt(rng, 0.5, 3)).toThrow(RangeError);
    expect(() => nextInt(rng, 0, Number.NaN)).toThrow(RangeError);
  });
});
