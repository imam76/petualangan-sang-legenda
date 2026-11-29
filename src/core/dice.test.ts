import { describe, expect, test } from 'bun:test';
import {
  DICE_LIMITS,
  diceProblem,
  diceRange,
  formatDice,
  parseDice,
  rollDice,
  rollSkillCheck,
} from './dice';
import { cloneAsDraft } from './draft';
import { createRng } from './rng';

const rngFor = (seed: string) => cloneAsDraft(createRng(seed));

describe('parseDice', () => {
  test('membaca NdS+M, NdS-M, NdS, dan dS', () => {
    expect(parseDice('1d6+2')).toEqual({ count: 1, sides: 6, modifier: 2 });
    expect(parseDice('2d8-3')).toEqual({ count: 2, sides: 8, modifier: -3 });
    expect(parseDice('3d4')).toEqual({ count: 3, sides: 4, modifier: 0 });
    expect(parseDice('d20')).toEqual({ count: 1, sides: 20, modifier: 0 });
    expect(parseDice(' 1d6+2 ')).toEqual({ count: 1, sides: 6, modifier: 2 });
  });

  test('batas jumlah dadu, sisi, dan modifier diterima tepat di ujungnya', () => {
    expect(() => parseDice('10d100+99')).not.toThrow();
    expect(() => parseDice('1d2-99')).not.toThrow();
  });

  test('notasi yang salah ditolak dengan pesan yang menyebut notasinya', () => {
    for (const bad of [
      '',
      'abc',
      '1d',
      'd',
      '1d6+',
      '1d6++2',
      '1 d 6',
      '1d6+2d4',
      '-1d6',
      '1.5d6',
    ]) {
      expect(() => parseDice(bad)).toThrow(`notasi dadu ${JSON.stringify(bad)} tidak sah`);
    }
  });

  test('angka di luar batas ditolak dengan menyebut batas dan nilainya', () => {
    expect(() => parseDice('0d6')).toThrow(
      'jumlah dadu pada "0d6" harus 1 sampai 10, tetapi nilainya 0',
    );
    expect(() => parseDice('11d6')).toThrow('jumlah dadu');
    expect(() => parseDice('1d1')).toThrow('sisi dadu pada "1d1" harus 2 sampai 100');
    expect(() => parseDice('1d101')).toThrow('sisi dadu');
    expect(() => parseDice('1d6+100')).toThrow('modifier pada "1d6+100" harus -99 sampai 99');
    expect(() => parseDice('1d6-100')).toThrow('modifier');
  });

  test('diceProblem melaporkan alasan tanpa melempar error, termasuk untuk bukan teks', () => {
    expect(diceProblem('1d6+2')).toBeNull();
    expect(diceProblem('1d6+')).toContain('tidak sah');
    expect(diceProblem(6)).toContain('harus berupa teks');
    expect(diceProblem(undefined)).toContain('harus berupa teks');
  });

  test('formatDice dan parseDice saling membalik', () => {
    for (const text of ['1d6', '2d8+3', '1d20-1', '10d100']) {
      expect(formatDice(parseDice(text))).toBe(text);
    }
    expect(formatDice(parseDice('d6'))).toBe('1d6');
  });

  test('diceRange memberi hasil terkecil dan terbesar', () => {
    expect(diceRange(parseDice('1d6+2'))).toEqual({ min: 3, max: 8 });
    expect(diceRange(parseDice('2d6-1'))).toEqual({ min: 1, max: 11 });
  });

  test('batas yang didokumentasikan sama dengan yang dipakai parser', () => {
    expect(DICE_LIMITS).toEqual({ count: [1, 10], sides: [2, 100], modifier: [-99, 99] });
  });
});

describe('rollDice', () => {
  test('hasil selalu di dalam rentang dadu, dan total = jumlah dadu + modifier', () => {
    const rng = rngFor('rentang');
    for (const text of ['1d6', '2d6+3', '3d4-2', '1d20', '5d10']) {
      const spec = parseDice(text);
      const { min, max } = diceRange(spec);
      for (let i = 0; i < 500; i++) {
        const roll = rollDice(rng, spec);
        expect(roll.rolls).toHaveLength(spec.count);
        for (const face of roll.rolls) {
          expect(face).toBeGreaterThanOrEqual(1);
          expect(face).toBeLessThanOrEqual(spec.sides);
        }
        expect(roll.modifier).toBe(spec.modifier);
        expect(roll.total).toBe(roll.rolls.reduce((a, b) => a + b, 0) + spec.modifier);
        expect(roll.total).toBeGreaterThanOrEqual(min);
        expect(roll.total).toBeLessThanOrEqual(max);
      }
    }
  });

  test('seed yang sama menghasilkan lemparan yang sama persis', () => {
    const first = rngFor('sama');
    const second = rngFor('sama');
    for (let i = 0; i < 100; i++) {
      expect(rollDice(second, '3d6+1')).toEqual(rollDice(first, '3d6+1'));
    }
    // RNG ikut maju: lemparan berikutnya berbeda dari yang pertama.
    expect(rollDice(rngFor('sama'), '3d6')).not.toEqual(rollDice(first, '3d6'));
  });

  test('menerima notasi teks maupun hasil parse', () => {
    expect(rollDice(rngFor('x'), '2d6+1')).toEqual(rollDice(rngFor('x'), parseDice('2d6+1')));
  });

  test('sebaran 1d6: tiap sisi muncul sekitar seperenam kali', () => {
    const rng = rngFor('sebaran-d6');
    const rolls = 60_000;
    const counts = new Array<number>(7).fill(0);
    for (let i = 0; i < rolls; i++) {
      const total = rollDice(rng, '1d6').total;
      counts[total] = (counts[total] ?? 0) + 1;
    }
    for (let face = 1; face <= 6; face++) {
      const share = (counts[face] ?? 0) / rolls;
      expect(share).toBeGreaterThan(1 / 6 - 0.01);
      expect(share).toBeLessThan(1 / 6 + 0.01);
    }
  });

  test('sebaran 2d6: bentuk segitiga dengan puncak 7 (peluang 6/36)', () => {
    const rng = rngFor('sebaran-2d6');
    const rolls = 72_000;
    const counts = new Array<number>(13).fill(0);
    for (let i = 0; i < rolls; i++) {
      const total = rollDice(rng, '2d6').total;
      counts[total] = (counts[total] ?? 0) + 1;
    }
    for (let total = 2; total <= 12; total++) {
      const expected = (6 - Math.abs(7 - total)) / 36;
      const share = (counts[total] ?? 0) / rolls;
      expect(Math.abs(share - expected)).toBeLessThan(0.01);
    }
    expect(counts[1]).toBe(0);
  });

  test('rata-rata 1d6+2 mendekati 5,5', () => {
    const rng = rngFor('rata-rata');
    let sum = 0;
    const rolls = 30_000;
    for (let i = 0; i < rolls; i++) sum += rollDice(rng, '1d6+2').total;
    expect(Math.abs(sum / rolls - 5.5)).toBeLessThan(0.05);
  });
});

describe('rollSkillCheck', () => {
  test('berhasil kalau hasilnya sama dengan atau lebih dari DC', () => {
    const rng = rngFor('batas-dc');
    for (let i = 0; i < 300; i++) {
      const modifier = i % 5;
      // Intip lemparan berikutnya dengan menyalin RNG, lalu uji DC tepat di sekitar hasilnya.
      const { roll } = rollSkillCheck(cloneAsDraft(rng), modifier, 0);
      const total = roll + modifier;

      const below = rollSkillCheck(cloneAsDraft(rng), modifier, total - 1);
      const equal = rollSkillCheck(cloneAsDraft(rng), modifier, total);
      const above = rollSkillCheck(cloneAsDraft(rng), modifier, total + 1);
      expect([below.success, equal.success, above.success]).toEqual([true, true, false]);
      expect(equal).toEqual({ roll, modifier, total, dc: total, success: true });
      rollSkillCheck(rng, modifier, 0);
    }
  });

  test('d20 berkisar 1 sampai 20 dan angka 1 dan 20 tidak punya aturan khusus', () => {
    const rng = rngFor('d20');
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      // DC 21 tidak bisa dicapai d20 polos, bahkan oleh angka 20; DC 1 tidak bisa gagal, bahkan oleh angka 1.
      const impossible = rollSkillCheck(rng, 0, 21);
      expect(impossible.success).toBe(false);
      const trivial = rollSkillCheck(rng, 0, 1);
      expect(trivial.success).toBe(true);
      seen.add(impossible.roll);
    }
    expect(Math.min(...seen)).toBe(1);
    expect(Math.max(...seen)).toBe(20);
  });

  test('modifier stat menambah hasil: peluang berhasil sesuai hitungan DC 12', () => {
    const rolls = 40_000;
    const rate = (modifier: number) => {
      const rng = rngFor(`peluang-${modifier}`);
      let successes = 0;
      for (let i = 0; i < rolls; i++) if (rollSkillCheck(rng, modifier, 12).success) successes += 1;
      return successes / rolls;
    };
    // Butuh angka d20 sebesar (12 - modifier) atau lebih: peluang (21 - (12 - modifier)) / 20.
    for (const modifier of [0, 1, 3]) {
      expect(Math.abs(rate(modifier) - (21 - (12 - modifier)) / 20)).toBeLessThan(0.015);
    }
  });
});
