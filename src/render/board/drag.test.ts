import { describe, expect, test } from 'bun:test';
import { clampCenter, DRAG_THRESHOLD, movedPastThreshold, resolveDrop } from './drag';

describe('movedPastThreshold', () => {
  test('gerakan kecil belum dianggap seretan', () => {
    expect(movedPastThreshold({ x: 100, y: 100 }, { x: 103, y: 104 })).toBe(false);
    expect(movedPastThreshold({ x: 100, y: 100 }, { x: 100, y: 100 })).toBe(false);
  });

  test('jarak diukur lurus, bukan per sumbu', () => {
    // 10 di tiap sumbu = sekitar 14,14 secara lurus: tepat melewati ambang bawaan.
    expect(movedPastThreshold({ x: 0, y: 0 }, { x: 10, y: 10 })).toBe(true);
    expect(movedPastThreshold({ x: 0, y: 0 }, { x: 9, y: 9 })).toBe(false);
  });

  test('tepat di ambang dihitung sebagai seretan, ke arah mana pun', () => {
    expect(movedPastThreshold({ x: 0, y: 0 }, { x: DRAG_THRESHOLD, y: 0 })).toBe(true);
    expect(movedPastThreshold({ x: 0, y: 0 }, { x: 0, y: -DRAG_THRESHOLD })).toBe(true);
  });

  test('ambang bisa diganti', () => {
    expect(movedPastThreshold({ x: 0, y: 0 }, { x: 5, y: 0 }, 4)).toBe(true);
    expect(movedPastThreshold({ x: 0, y: 0 }, { x: 5, y: 0 }, 6)).toBe(false);
  });
});

describe('clampCenter', () => {
  const bounds = { width: 1920, height: 1080 };

  test('titik di dalam tidak berubah', () => {
    expect(clampCenter({ x: 900, y: 500 }, 110, 82, bounds)).toEqual({ x: 900, y: 500 });
  });

  test('kartu tidak keluar dari tepi mana pun', () => {
    expect(clampCenter({ x: -50, y: -50 }, 110, 82, bounds)).toEqual({ x: 110, y: 82 });
    expect(clampCenter({ x: 5000, y: 5000 }, 110, 82, bounds)).toEqual({ x: 1810, y: 998 });
  });
});

describe('resolveDrop', () => {
  const reachable = new Set([0, 1]);

  test('kartu terjangkau berarti memilih kolom itu', () => {
    expect(resolveDrop(0, reachable)).toEqual({ kind: 'pick', column: 0 });
    expect(resolveDrop(1, reachable)).toEqual({ kind: 'pick', column: 1 });
  });

  test('kartu baris terdepan yang tak terjangkau ditolak, dengan kolomnya', () => {
    expect(resolveDrop(2, reachable)).toEqual({ kind: 'unreachable', column: 2 });
  });

  test('di luar kartu baris terdepan tidak berarti apa-apa', () => {
    expect(resolveDrop(null, reachable)).toEqual({ kind: 'outside' });
  });

  test('tanpa kolom terjangkau (run selesai) semua kartu ditolak', () => {
    expect(resolveDrop(1, new Set())).toEqual({ kind: 'unreachable', column: 1 });
  });
});
