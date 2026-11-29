import type { CardDef, ContentIndex, DeckEntry, RegionDef } from './content';
import type { Draft } from './draft';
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
 * Susun seluruh dek satu wilayah: `region.length` baris biasa, lalu baris boss.
 * Hasilnya ditentukan sepenuhnya oleh data wilayah dan state RNG.
 *
 * Aturan keadilan yang selalu dipenuhi (lihat docs/gdd.md):
 * - `ELITE_FREE_ROWS` baris pertama tidak memuat elite;
 * - tidak ada baris yang berisi tiga elite;
 * - tiap baris memuat paling banyak satu pedagang;
 * - tiap `POTION_WINDOW` baris berurutan memuat minimal satu kartu potion;
 * - kartu baru muncul mulai baris `fromRow`-nya, jadi kesulitan naik seiring kedalaman.
 */
export function generateRegionDeck(
  region: RegionDef,
  content: ContentIndex,
  rng: Draft<RngState>,
): (string | null)[][] {
  const rows: (string | null)[][] = [];
  const entries = region.deck.map((entry) => ({ entry, card: content.card(entry.cardId) }));
  let rowsSincePotion = 0;

  for (let rowIndex = 0; rowIndex < region.length; rowIndex++) {
    const available = entries.filter(
      ({ entry, card }) =>
        (entry.fromRow ?? 0) <= rowIndex && !(rowIndex < ELITE_FREE_ROWS && isElite(card, content)),
    );

    const row: (string | null)[] = new Array(BOARD_COLUMNS).fill(null);

    // Kalau baris ini adalah kesempatan terakhir untuk memenuhi aturan potion,
    // satu kolom acak diisi potion lebih dulu.
    let hasPotion = false;
    if (rowsSincePotion >= POTION_WINDOW - 1) {
      const potions = available.filter(({ card }) => card.kind === 'potion');
      const column = nextInt(rng, 0, BOARD_COLUMNS - 1);
      row[column] = pickWeighted(
        potions.map(({ entry }) => entry),
        rng,
      ).cardId;
      hasPotion = true;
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
      if (card.kind === 'potion') hasPotion = true;
      row[column] = picked.cardId;
    }

    rowsSincePotion = hasPotion ? 0 : rowsSincePotion + 1;
    rows.push(row);
  }

  const bossRow: (string | null)[] = new Array(BOARD_COLUMNS).fill(null);
  bossRow[CENTER_COLUMN] = region.bossCardId;
  rows.push(bossRow);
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

  if (rows.length !== region.length + 1) {
    violations.push(`jumlah baris ${rows.length}, seharusnya ${region.length + 1} (termasuk boss)`);
    return violations;
  }

  const normalRows = rows.slice(0, region.length);
  const bossRow = rows[region.length] ?? [];
  const fromRowByCard = new Map<string, number>();
  for (const entry of region.deck) {
    const known = fromRowByCard.get(entry.cardId);
    const fromRow = entry.fromRow ?? 0;
    fromRowByCard.set(entry.cardId, known === undefined ? fromRow : Math.min(known, fromRow));
  }

  normalRows.forEach((row, rowIndex) => {
    if (row.length !== BOARD_COLUMNS || row.some((cardId) => cardId === null)) {
      violations.push(`baris ${rowIndex}: harus berisi ${BOARD_COLUMNS} kartu`);
      return;
    }
    const cards = row.map((cardId) => content.card(cardId as string));

    for (const card of cards) {
      const fromRow = fromRowByCard.get(card.id);
      if (fromRow === undefined) {
        violations.push(`baris ${rowIndex}: kartu ${card.id} bukan bagian dari dek wilayah`);
      } else if (rowIndex < fromRow) {
        violations.push(
          `baris ${rowIndex}: kartu ${card.id} baru boleh muncul di baris ${fromRow}`,
        );
      }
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

  for (let start = 0; start + POTION_WINDOW <= normalRows.length; start++) {
    const window = normalRows.slice(start, start + POTION_WINDOW);
    const hasPotion = window.some((row) =>
      row.some((cardId) => cardId !== null && content.card(cardId).kind === 'potion'),
    );
    if (!hasPotion) {
      violations.push(`baris ${start} sampai ${start + POTION_WINDOW - 1}: tidak ada kartu potion`);
    }
  }

  const expectedBossRow = new Array<string | null>(BOARD_COLUMNS).fill(null);
  expectedBossRow[CENTER_COLUMN] = region.bossCardId;
  if (JSON.stringify(bossRow) !== JSON.stringify(expectedBossRow)) {
    violations.push(`baris boss: seharusnya hanya ${region.bossCardId} di kolom tengah`);
  }

  return violations;
}
