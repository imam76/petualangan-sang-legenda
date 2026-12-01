import type { Action, ActionError, GameEvent } from './actions';
import type { MutableState } from './combat';
import { type ContentIndex, slotsOf } from './content';
import type { Draft } from './draft';
import type { Effect } from './effects';
import { BAG_LIMIT, EQUIP_SLOTS, type EquipSlot, INVENTORY_LIMIT, RELIC_LIMIT } from './rules';
import type { GameState, HeroState } from './state';

/**
 * Mengatur tas hero di luar battle: memasang, melepas, membuang, dan memakai item.
 * Tempat item ada tiga: tas (perlengkapan yang tidak dipakai), daftar jimat, dan
 * inventory item habis pakai. Perlengkapan yang terpasang ada di `hero.equipment`.
 */

type Carried = Pick<HeroState, 'items' | 'bag' | 'consumables' | 'equipment'>;

/** Di mana sebuah item sedang berada. Equipment terpasang dihitung sendiri. */
export type ItemPlace = 'bag' | 'relic' | 'consumable' | 'equipped';

/** Tempat pertama yang memuat `itemId`, atau `null` kalau hero tidak membawanya. */
export function locateItem(hero: Carried, itemId: string): ItemPlace | null {
  if (hero.bag.includes(itemId)) return 'bag';
  if (hero.items.includes(itemId)) return 'relic';
  if (hero.consumables.includes(itemId)) return 'consumable';
  if (EQUIP_SLOTS.some((slot) => hero.equipment[slot] === itemId)) return 'equipped';
  return null;
}

/** Item terkutuk yang sedang dibawa hero, di mana pun letaknya. */
export function cursedCarried(hero: Carried, content: ContentIndex): string[] {
  const ids = [
    ...EQUIP_SLOTS.flatMap((slot) => {
      const id = hero.equipment[slot];
      return id === null ? [] : [id];
    }),
    ...hero.items,
    ...hero.bag,
  ];
  return [...new Set(ids)].filter((id) => content.item(id).cursed === true);
}

/**
 * Slot terpasang yang harus turun ke tas kalau `itemId` dipasang: tameng di tangan
 * kiri untuk senjata dua tangan, atau senjata dua tangan untuk tameng. `null` kalau tidak ada.
 */
export function displacedBy(
  hero: Carried,
  content: ContentIndex,
  itemId: string,
): EquipSlot | null {
  const item = content.item(itemId);
  if (item.twoHanded === true && hero.equipment.offhand !== null) return 'offhand';
  const weapon = hero.equipment.weapon;
  if (item.kind === 'shield' && weapon !== null && content.item(weapon).twoHanded === true) {
    return 'weapon';
  }
  return null;
}

/** Slot yang bisa langsung diisi `itemId` tanpa menggeser barang lain, atau `null`. */
export function freeSlotFor(
  hero: Carried,
  content: ContentIndex,
  itemId: string,
): EquipSlot | null {
  if (displacedBy(hero, content, itemId) !== null) return null;
  return slotsOf(content.item(itemId).kind).find((slot) => hero.equipment[slot] === null) ?? null;
}

/** Slot tujuan action `equip`: yang diminta, atau slot kosong pertama, atau slot pertama. */
function equipTarget(
  hero: Carried,
  content: ContentIndex,
  action: Extract<Action, { type: 'equip' }>,
): EquipSlot {
  const slots = slotsOf(content.item(action.itemId).kind);
  const target = action.slot ?? slots.find((slot) => hero.equipment[slot] === null) ?? slots[0];
  if (target === undefined) throw new Error(`equip: ${action.itemId} bukan perlengkapan`);
  return target;
}

/** Apakah `itemId` muat kalau didapat sekarang (kalau tidak, item itu terbuang). */
export function hasRoomFor(hero: Carried, content: ContentIndex, itemId: string): boolean {
  const item = content.item(itemId);
  if (item.kind === 'consumable') return hero.consumables.length < INVENTORY_LIMIT;
  if (slotsOf(item.kind).length > 0) {
    return freeSlotFor(hero, content, itemId) !== null || hero.bag.length < BAG_LIMIT;
  }
  return hero.items.length < RELIC_LIMIT;
}

const cursedError = (name: string): ActionError => ({
  code: 'cursed',
  message: `${name} terkutuk dan tidak bisa dilepas atau dibuang. Hapus kutukannya di pedagang.`,
});

export type InventoryAction = Extract<Action, { type: 'equip' | 'unequip' | 'discard' }>;

export function isInventoryAction(action: Action): action is InventoryAction {
  return action.type === 'equip' || action.type === 'unequip' || action.type === 'discard';
}

/** Alasan `action` tas tidak sah sekarang, atau `null`. Pemanggil sudah memastikan tidak sedang battle. */
export function checkInventoryAction(
  state: GameState,
  action: InventoryAction,
  content: ContentIndex,
): ActionError | null {
  const { hero } = state;
  switch (action.type) {
    case 'equip': {
      if (typeof action.itemId !== 'string' || !hero.bag.includes(action.itemId)) {
        return {
          code: 'item_not_carried',
          message: `${JSON.stringify(action.itemId)} tidak ada di tas.`,
        };
      }
      const item = content.item(action.itemId);
      const slots = slotsOf(item.kind);
      if (slots.length === 0) {
        return { code: 'invalid_slot', message: `${item.name} bukan perlengkapan.` };
      }
      if (action.slot !== undefined && !slots.includes(action.slot)) {
        return {
          code: 'invalid_slot',
          message: `${item.name} tidak bisa dipasang di slot ${String(action.slot)} (yang sah: ${slots.join(', ')}).`,
        };
      }
      const current = hero.equipment[equipTarget(hero, content, action)];
      const displaced = displacedBy(hero, content, action.itemId);
      const leaving = [current, displaced === null ? null : hero.equipment[displaced]];
      for (const id of leaving) {
        if (id !== null && content.item(id).cursed === true)
          return cursedError(content.item(id).name);
      }
      // Barang yang dipasang keluar dari tas; yang dilepas karenanya masuk.
      const after = hero.bag.length - 1 + leaving.filter((id) => id !== null).length;
      if (after > BAG_LIMIT) {
        return {
          code: 'bag_full',
          message: `Tas penuh (${BAG_LIMIT} barang); buang sesuatu dulu.`,
        };
      }
      return null;
    }
    case 'unequip': {
      const slot: unknown = action.slot;
      if (typeof slot !== 'string' || !(EQUIP_SLOTS as readonly string[]).includes(slot)) {
        return {
          code: 'invalid_slot',
          message: `Slot ${String(slot)} tidak dikenal (yang sah: ${EQUIP_SLOTS.join(', ')}).`,
        };
      }
      const current = hero.equipment[action.slot];
      if (current === null) {
        return { code: 'slot_empty', message: `Slot ${action.slot} sedang kosong.` };
      }
      if (content.item(current).cursed === true) return cursedError(content.item(current).name);
      if (hero.bag.length >= BAG_LIMIT) {
        return {
          code: 'bag_full',
          message: `Tas penuh (${BAG_LIMIT} barang); buang sesuatu dulu.`,
        };
      }
      return null;
    }
    case 'discard': {
      const place = typeof action.itemId === 'string' ? locateItem(hero, action.itemId) : null;
      if (place === null || place === 'equipped') {
        return {
          code: 'item_not_carried',
          message:
            place === 'equipped'
              ? `${action.itemId} sedang terpasang; lepas dulu sebelum dibuang.`
              : `Hero tidak membawa ${JSON.stringify(action.itemId)}.`,
        };
      }
      const item = content.item(action.itemId);
      return item.cursed === true ? cursedError(item.name) : null;
    }
  }
}

/**
 * Efek yang hanya berarti di dalam battle: efek ke musuh, dan Perisai sementara
 * (di luar battle ia menjadi Perisai tetap, jadi lebih kuat daripada di battle).
 */
const battleOnly = (effect: Effect) =>
  effect.type === 'gainTempShield' || ('target' in effect && (effect.target ?? 'self') !== 'self');

/**
 * Alasan item habis pakai tidak bisa dipakai dari tas di luar battle, atau `null`.
 * Item yang efeknya hanya berarti di battle ditolak, begitu juga item yang tidak
 * akan mengubah apa pun (misalnya ramuan saat HP penuh).
 */
export function checkUseOutsideBattle(
  state: GameState,
  itemId: unknown,
  content: ContentIndex,
): ActionError | null {
  const { hero } = state;
  if (typeof itemId !== 'string' || !hero.consumables.includes(itemId)) {
    return {
      code: 'item_not_owned',
      message: `Hero tidak membawa item habis pakai ${JSON.stringify(itemId)}.`,
    };
  }
  const item = content.item(itemId);
  const effects = item.use ?? [];
  if (effects.some(battleOnly)) {
    return { code: 'not_in_battle', message: `${item.name} hanya bisa dipakai saat battle.` };
  }
  const full = hero.hp >= hero.maxHp;
  const idle = (effect: Effect) =>
    (effect.type === 'heal' && full) ||
    (effect.type === 'removeStatus' &&
      !hero.statuses.some((status) => status.id === effect.status));
  if (effects.every(idle)) {
    return {
      code: 'hp_full',
      message: full
        ? `HP sudah penuh; ${item.name} belum diperlukan.`
        : `${item.name} belum diperlukan sekarang.`,
    };
  }
  return null;
}

/** Jalankan action tas yang sudah lolos `checkInventoryAction`. */
export function performInventoryAction(
  state: MutableState,
  content: ContentIndex,
  action: InventoryAction,
  events: GameEvent[],
): void {
  const { hero } = state;
  switch (action.type) {
    case 'equip': {
      const slot = equipTarget(hero, content, action);
      const displaced = displacedBy(hero, content, action.itemId);
      const index = hero.bag.indexOf(action.itemId);
      hero.bag.splice(index, 1);
      const current = hero.equipment[slot];
      if (current !== null) {
        // Yang lama menempati bekas tempat yang baru.
        hero.bag.splice(index, 0, current);
        events.push({ type: 'itemUnequipped', itemId: current, slot });
      }
      const other = displaced === null ? null : hero.equipment[displaced];
      if (displaced !== null && other !== null) {
        hero.equipment[displaced] = null;
        hero.bag.push(other);
        events.push({ type: 'itemUnequipped', itemId: other, slot: displaced });
      }
      hero.equipment[slot] = action.itemId;
      events.push({ type: 'itemEquipped', itemId: action.itemId, slot });
      return;
    }
    case 'unequip': {
      const current = hero.equipment[action.slot];
      if (current === null) throw new Error(`unequip: slot ${action.slot} kosong`);
      hero.equipment[action.slot] = null;
      hero.bag.push(current);
      events.push({ type: 'itemUnequipped', itemId: current, slot: action.slot });
      return;
    }
    case 'discard': {
      consumeCarried(state, action.itemId);
      events.push({ type: 'itemRemoved', itemId: action.itemId, reason: 'discard' });
      return;
    }
  }
}

/** Semua id item yang dibawa hero, satu entri per salinan: tas, jimat, habis pakai, lalu yang terpasang. */
export function carriedIds(hero: Carried): string[] {
  return [
    ...hero.bag,
    ...hero.items,
    ...hero.consumables,
    ...EQUIP_SLOTS.flatMap((slot) => {
      const id = hero.equipment[slot];
      return id === null ? [] : [id];
    }),
  ];
}

const countOf = (hero: Carried, itemId: string) =>
  carriedIds(hero).filter((id) => id === itemId).length;

/**
 * Keluarkan satu `itemId` karena terpakai: dipakai, dibuang, diambil cerita, atau
 * lenyap karena kutukannya dihapus. Kalau hero masih membawa salinan yang didapat
 * di run ini, salinan itulah yang dianggap terpakai. Kalau tidak, satu barang
 * bawaan dari desa dicatat terpakai (`DepartureState.used`), dan barang itu tidak
 * kembali walau hero kalah. Mengembalikan `false` kalau hero tidak membawanya.
 */
export function consumeCarried(state: MutableState, itemId: string): boolean {
  const { hero, departure } = state;
  const fromVillage = countOf(departure.hero, itemId) - (departure.used[itemId] ?? 0);
  const gainedHere = countOf(hero, itemId) - fromVillage;
  if (!removeCarried(hero, itemId)) return false;
  if (gainedHere <= 0 && fromVillage > 0) {
    departure.used[itemId] = (departure.used[itemId] ?? 0) + 1;
  }
  return true;
}

/**
 * Keluarkan satu `itemId` dari tempatnya: tas, jimat, atau inventory dulu,
 * baru slot equipment. Mengembalikan `false` kalau hero tidak membawanya.
 * Tidak mencatat apa pun; barang yang terpakai di run memakai `consumeCarried`.
 */
export function removeCarried(hero: Draft<Carried>, itemId: string): boolean {
  for (const list of [hero.bag, hero.items, hero.consumables]) {
    const index = list.indexOf(itemId);
    if (index >= 0) {
      list.splice(index, 1);
      return true;
    }
  }
  for (const slot of EQUIP_SLOTS) {
    if (hero.equipment[slot] === itemId) {
      hero.equipment[slot] = null;
      return true;
    }
  }
  return false;
}
