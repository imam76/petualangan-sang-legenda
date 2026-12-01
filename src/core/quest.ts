import type { MutableState } from './combat';
import { meets } from './condition';
import type { ContentIndex, QuestDef, RegionDef } from './content';
import type { Draft } from './draft';
import { nextInt, type RngState } from './rng';
import { BOARD_COLUMNS, CENTER_COLUMN, VISIBLE_ROWS } from './rules';
import type { GameState, HeroState } from './state';

/**
 * Quest (#78): cerita yang menumpang di sebuah wilayah sampai selesai. Langkahnya
 * berurutan: kartu pembuka dulu, lalu kartu penutup. Kartu pembuka masuk dek
 * dengan peluang dan boleh dilewati tanpa akibat apa pun; mengambilnya memulai
 * quest. Quest yang selesai dicatat di profil saat hero pulang dan tidak muncul lagi.
 */

/** Quest yang bisa muncul di run ke `region`: belum selesai, dan quest sebelumnya (`after`) sudah selesai. */
export function questsFor(
  content: ContentIndex,
  regionId: string,
  done: readonly string[],
): QuestDef[] {
  return content.db.quests.filter(
    (quest) =>
      quest.regionId === regionId &&
      !done.includes(quest.id) &&
      (quest.after === undefined || done.includes(quest.after)),
  );
}

/**
 * Undi kartu pembuka quest ke dalam baris-baris dek yang baru disusun. Tiap quest
 * masuk dengan peluang `chance`, paling banyak sekali: satu baris acak yang
 * diizinkan `when`, dan satu kolom acak di baris itu. Kartu potion tidak pernah
 * diganti, supaya aturan potion tiap beberapa baris tetap terpenuhi.
 */
export function placeQuestCards(
  rows: (string | null)[][],
  region: RegionDef,
  content: ContentIndex,
  rng: Draft<RngState>,
  hero: HeroState,
  done: readonly string[],
): void {
  const placed = new Set<string>();
  for (const quest of questsFor(content, region.id, done)) {
    if (nextInt(rng, 1, 100) > quest.chance) continue;
    const spots: { row: number; columns: number[] }[] = [];
    for (let row = 0; row < region.length; row++) {
      if (!meets(quest.when, { hero, flags: {}, row, region }, content)) continue;
      const columns = (rows[row] ?? []).flatMap((cardId, column) =>
        cardId !== null && !placed.has(cardId) && content.card(cardId).kind !== 'potion'
          ? [column]
          : [],
      );
      if (columns.length > 0) spots.push({ row, columns });
    }
    // Tidak ada tempat yang cocok (misalnya barisnya potion semua): quest ini tidak muncul di run ini.
    if (spots.length === 0) continue;
    const spot = spots[nextInt(rng, 0, spots.length - 1)];
    const target = rows[spot?.row ?? -1];
    if (!spot || !target) continue;
    const column = spot.columns[nextInt(rng, 0, spot.columns.length - 1)] ?? 0;
    target[column] = quest.startCardId;
    placed.add(quest.startCardId);
  }
}

/**
 * Catat kartu yang baru diambil. Kartu pembuka memulai quest-nya, dan kartu
 * penutupnya menunggu di belakang semua baris yang tersisa, sendirian di kolom
 * tengah. Kartu penutup menyelesaikan quest; quest tanpa penutup selesai begitu
 * kartu pembukanya diambil. Kartu lain tidak mengubah apa pun.
 */
export function noteQuestCard(state: MutableState, content: ContentIndex, cardId: string): void {
  for (const quest of content.db.quests) {
    if (cardId === quest.startCardId && state.quests[quest.id] === undefined) {
      if (quest.closingCardId === undefined) {
        state.quests[quest.id] = 'done';
        continue;
      }
      state.quests[quest.id] = 'started';
      const row: (string | null)[] = new Array(BOARD_COLUMNS).fill(null);
      row[CENTER_COLUMN] = quest.closingCardId;
      const { board } = state;
      if (board.deck.length > 0 || board.rows.length >= VISIBLE_ROWS) board.deck.push(row);
      else board.rows.push(row);
    } else if (cardId === quest.closingCardId) {
      // Kartu penutup hanya muncul lewat quest-nya (dijaga validasi konten).
      state.quests[quest.id] = 'done';
    }
  }
}

/** Quest yang selesai di run ini. */
export function questsDone(state: Pick<GameState, 'quests'>): string[] {
  return Object.entries(state.quests).flatMap(([id, progress]) =>
    progress === 'done' ? [id] : [],
  );
}
