import type { CardDef, ContentIndex, DeckEntry, RegionDef } from './content';
import type { Draft } from './draft';
import { entryAvailableAt } from './region';
import { nextInt, type RngState } from './rng';
import {
  BOARD_COLUMNS,
  CENTER_COLUMN,
  ELITE_FREE_ROWS,
  MAX_MERCHANTS_PER_ROW,
  POTION_WINDOW,
} from './rules';
import type { BoardRow } from './state';

function isElite(card: CardDef, content: ContentIndex): boolean {
  return card.kind === 'monster' && content.monster(card.monsterId).tier === 'elite';
}

function isMerchant(card: CardDef): boolean {
  return card.kind === 'merchant';
}

/** Aturan potion tiap `POTION_WINDOW` baris hanya berlaku untuk wilayah yang deknya memuat potion. */
function hasPotion(region: RegionDef, content: ContentIndex): boolean {
  return region.deck.some((entry) => content.card(entry.cardId).kind === 'potion');
}

function pickWeighted(entries: readonly DeckEntry[], rng: Draft<RngState>): DeckEntry {
  const total = entries.reduce((sum, entry) => sum + entry.weight, 0);
  let roll = nextInt(rng, 1, total);
  for (const entry of entries) {
    roll -= entry.weight;
    if (roll <= 0) return entry;
  }
  throw new Error('pickWeighted: daftar entri kosong');
}

/**
 * Susun seluruh dek satu wilayah: `region.length` baris biasa, lalu baris penutup
 * (boss atau cerita penutup) kalau wilayahnya punya. Hasilnya ditentukan sepenuhnya oleh data wilayah dan
 * state RNG. Kartu cerita dari alur wilayah (`RegionDef.beats`) tidak disusun di
 * sini; mereka ditaruh saat papan berjalan (`beats.ts`), karena bergantung pada
 * keadaan run.
 *
 * Aturan keadilan yang selalu dipenuhi (lihat docs/gdd.md):
 * - `ELITE_FREE_ROWS` baris pertama tidak memuat elite;
 * - tidak ada baris yang berisi tiga elite;
 * - tiap baris memuat paling banyak satu pedagang;
 * - tiap `POTION_WINDOW` baris berurutan memuat minimal satu kartu potion, kalau
 *   dek wilayahnya memuat potion (Hutan Luar, misalnya, tidak);
 * - kartu hanya muncul di rentang baris dan babaknya (`fromRow`, `toRow`, `act`), jadi
 *   kesulitan naik seiring kedalaman dan isi dek bisa berbeda tiap babak.
 */
export function generateRegionDeck(
  region: RegionDef,
  content: ContentIndex,
  rng: Draft<RngState>,
): (string | null)[][] {
  const rows: (string | null)[][] = [];
  const entries = region.deck.map((entry) => ({ entry, card: content.card(entry.cardId) }));
  const potionRule = hasPotion(region, content);
  let rowsSincePotion = 0;

  for (let rowIndex = 0; rowIndex < region.length; rowIndex++) {
    const available = entries.filter(
      ({ entry, card }) =>
        entryAvailableAt(region, entry, rowIndex) &&
        !(rowIndex < ELITE_FREE_ROWS && isElite(card, content)),
    );

    const row: (string | null)[] = new Array(BOARD_COLUMNS).fill(null);

    // Kalau baris ini adalah kesempatan terakhir untuk memenuhi aturan potion,
    // satu kolom acak diisi potion lebih dulu.
    let rowHasPotion = false;
    if (potionRule && rowsSincePotion >= POTION_WINDOW - 1) {
      const potions = available.filter(({ card }) => card.kind === 'potion');
      const column = nextInt(rng, 0, BOARD_COLUMNS - 1);
      row[column] = pickWeighted(
        potions.map(({ entry }) => entry),
        rng,
      ).cardId;
      rowHasPotion = true;
    }

    let elites = 0;
    let merchants = 0;
    for (let column = 0; column < BOARD_COLUMNS; column++) {
      if (row[column] !== null) continue;
      const allowElite = elites < BOARD_COLUMNS - 1;
      const allowMerchant = merchants < MAX_MERCHANTS_PER_ROW;
      const pool = available.filter(
        ({ card }) =>
          (allowElite || !isElite(card, content)) && (allowMerchant || !isMerchant(card)),
      );
      const picked = pickWeighted(
        pool.map(({ entry }) => entry),
        rng,
      );
      const card = content.card(picked.cardId);
      if (isElite(card, content)) elites += 1;
      if (isMerchant(card)) merchants += 1;
      if (card.kind === 'potion') rowHasPotion = true;
      row[column] = picked.cardId;
    }

    rowsSincePotion = rowHasPotion ? 0 : rowsSincePotion + 1;
    rows.push(row);
  }

  if (region.finalCardId !== undefined) {
    const finalRow: (string | null)[] = new Array(BOARD_COLUMNS).fill(null);
    finalRow[CENTER_COLUMN] = region.finalCardId;
    rows.push(finalRow);
  }
  return rows;
}

/**
 * Periksa sebuah dek terhadap aturan keadilan dan bentuk yang diharapkan.
 * Mengembalikan daftar pelanggaran; kosong berarti dek sah. Ditulis terpisah
 * dari generator supaya bisa menjadi pemeriksa independen di test dan simulator.
 */
export function findDeckViolations(
  rows: readonly BoardRow[],
  region: RegionDef,
  content: ContentIndex,
): string[] {
  const violations: string[] = [];

  const expectedRows = region.length + (region.finalCardId === undefined ? 0 : 1);
  if (rows.length !== expectedRows) {
    violations.push(`jumlah baris ${rows.length}, seharusnya ${expectedRows} (termasuk penutup)`);
    return violations;
  }

  const normalRows = rows.slice(0, region.length);
  const finalRow = rows[region.length] ?? [];
  const inDeck = new Set(region.deck.map((entry) => entry.cardId));

  normalRows.forEach((row, rowIndex) => {
    if (row.length !== BOARD_COLUMNS || row.some((cardId) => cardId === null)) {
      violations.push(`baris ${rowIndex}: harus berisi ${BOARD_COLUMNS} kartu`);
      return;
    }
    const cards = row.map((cardId) => content.card(cardId as string));

    for (const card of cards) {
      if (!inDeck.has(card.id)) {
        violations.push(`baris ${rowIndex}: kartu ${card.id} bukan bagian dari dek wilayah`);
        continue;
      }
      const entries = region.deck.filter((entry) => entry.cardId === card.id);
      if (entries.some((entry) => entryAvailableAt(region, entry, rowIndex))) continue;
      const firstRow = Math.min(...entries.map((entry) => entry.fromRow ?? 0));
      violations.push(
        rowIndex < firstRow
          ? `baris ${rowIndex}: kartu ${card.id} baru boleh muncul di baris ${firstRow}`
          : `baris ${rowIndex}: kartu ${card.id} tidak boleh muncul di baris atau babak ini`,
      );
    }

    const elites = cards.filter((card) => isElite(card, content)).length;
    if (elites > 0 && rowIndex < ELITE_FREE_ROWS) {
      violations.push(`baris ${rowIndex}: elite muncul di ${ELITE_FREE_ROWS} baris pertama`);
    }
    if (elites >= BOARD_COLUMNS) {
      violations.push(`baris ${rowIndex}: seluruh baris berisi elite`);
    }
    if (cards.filter(isMerchant).length > MAX_MERCHANTS_PER_ROW) {
      violations.push(`baris ${rowIndex}: lebih dari ${MAX_MERCHANTS_PER_ROW} pedagang`);
    }
  });

  const potionRule = hasPotion(region, content);
  for (let start = 0; potionRule && start + POTION_WINDOW <= normalRows.length; start++) {
    const window = normalRows.slice(start, start + POTION_WINDOW);
    const found = window.some((row) =>
      row.some((cardId) => cardId !== null && content.card(cardId).kind === 'potion'),
    );
    if (!found) {
      violations.push(`baris ${start} sampai ${start + POTION_WINDOW - 1}: tidak ada kartu potion`);
    }
  }

  if (region.finalCardId !== undefined) {
    const expectedFinalRow = new Array<string | null>(BOARD_COLUMNS).fill(null);
    expectedFinalRow[CENTER_COLUMN] = region.finalCardId;
    if (JSON.stringify(finalRow) !== JSON.stringify(expectedFinalRow)) {
      violations.push(`baris penutup: seharusnya hanya ${region.finalCardId} di kolom tengah`);
    }
  }

  return violations;
}
