export interface Point {
  readonly x: number;
  readonly y: number;
}

/**
 * Jarak (dalam satuan desain) yang harus ditempuh pointer sebelum tekanan di
 * kartu hero dianggap seretan. Di bawah itu, tekanan dianggap ketukan biasa
 * dan tidak menggeser kartu, supaya tangan yang goyang tidak memicu apa pun.
 */
export const DRAG_THRESHOLD = 14;

export function movedPastThreshold(from: Point, to: Point, threshold = DRAG_THRESHOLD): boolean {
  return Math.hypot(to.x - from.x, to.y - from.y) >= threshold;
}

/**
 * Tahan titik tengah kartu yang diseret di dalam bidang desain, supaya kartu
 * tidak hilang di luar layar dan selalu bisa diambil lagi.
 */
export function clampCenter(
  center: Point,
  halfWidth: number,
  halfHeight: number,
  bounds: { readonly width: number; readonly height: number },
): Point {
  const clamp = (value: number, half: number, size: number) =>
    Math.min(Math.max(value, half), size - half);
  return {
    x: clamp(center.x, halfWidth, bounds.width),
    y: clamp(center.y, halfHeight, bounds.height),
  };
}

/** Akibat melepas kartu hero di suatu tempat. */
export type DropResult =
  /** Kartu tujuan terjangkau: sama dengan memilih kolom itu. */
  | { readonly kind: 'pick'; readonly column: number }
  /** Kartu baris terdepan, tetapi di luar jangkauan hero. */
  | { readonly kind: 'unreachable'; readonly column: number }
  /** Bukan kartu baris terdepan (baris belakang, celah, atau di luar papan). */
  | { readonly kind: 'outside' };

/**
 * Tentukan akibat dari lepasan. `column` adalah kolom kartu baris terdepan
 * di bawah pointer (`null` kalau tidak ada). Daftar kolom yang terjangkau
 * datang dari core (`legalActions`); fungsi ini tidak mengulang aturan kolom.
 */
export function resolveDrop(column: number | null, reachable: ReadonlySet<number>): DropResult {
  if (column === null) return { kind: 'outside' };
  return reachable.has(column) ? { kind: 'pick', column } : { kind: 'unreachable', column };
}
