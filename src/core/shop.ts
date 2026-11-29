import type { Action, ActionError, GameEvent } from './actions';
import { grantItem, HERO_REF, healCombatant, type MutableState, spendCoins } from './combat';
import type { ContentIndex } from './content';
import { cloneAsDraft } from './draft';
import { advanceBoard } from './flow';
import { heroStat } from './hero';
import { cursedCarried, hasRoomFor, removeCarried } from './inventory';
import { createRng } from './rng';
import { RARITY_WEIGHTS } from './rules';
import { sampleWeighted } from './sampling';
import type { GameState, HeroState } from './state';

/**
 * Toko pedagang (#23). Memilih kartu pedagang membuka toko (`phase` `shop`);
 * hero membeli item, pemulihan HP, atau penghapus kutukan, lalu meninggalkan
 * toko dan papan maju seperti biasa.
 */

/**
 * Harga setelah potongan Karisma. Harga dasar 0 tetap 0; selain itu tidak
 * pernah di bawah 1 koin.
 */
export function discountedPrice(
  hero: Pick<HeroState, 'items' | 'equipment' | 'perks' | 'stats' | 'skills'>,
  content: ContentIndex,
  basePrice: number,
): number {
  if (basePrice <= 0) return 0;
  const { charismaDiscountPercent, maxDiscountPercent } = content.db.shop;
  const discount = Math.min(
    maxDiscountPercent,
    heroStat(hero, content, 'charisma') * charismaDiscountPercent,
  );
  return Math.max(1, Math.round((basePrice * (100 - discount)) / 100));
}

/** Harga item ke-`index` di toko yang sedang dibuka, atau `null` kalau tidak ada. */
export function stockPrice(state: GameState, content: ContentIndex, index: number): number | null {
  const entry = state.shop?.stock[index];
  return entry ? discountedPrice(state.hero, content, content.item(entry.itemId).price) : null;
}

export function healPrice(state: GameState, content: ContentIndex): number {
  return discountedPrice(state.hero, content, content.db.shop.healPrice);
}

export function uncursePrice(state: GameState, content: ContentIndex): number {
  return discountedPrice(state.hero, content, content.db.shop.uncursePrice);
}

/**
 * Buka toko untuk kartu pedagang di `column`. Stoknya diundi dari seed run, wilayah,
 * dan kedalaman (bukan dari RNG yang berjalan), lalu disimpan di state: toko yang
 * dibuka ulang, atau run yang dimuat dari save, selalu menjual hal yang sama.
 */
export function openShop(
  state: MutableState,
  content: ContentIndex,
  column: number,
  events: GameEvent[],
): void {
  const rng = cloneAsDraft(createRng(`${state.seed}|toko|${state.regionId}|${state.depth}`));
  const forSale = content.db.items.filter((item) => item.cursed !== true && item.price > 0);
  const stock = sampleWeighted(
    rng,
    forSale,
    (item) => RARITY_WEIGHTS[item.rarity],
    content.db.shop.stockSize,
  );
  state.phase = 'shop';
  state.shop = { column, stock: stock.map((item) => ({ itemId: item.id, sold: false })) };
  events.push({ type: 'shopOpened', column, stock: stock.map((item) => item.id) });
}

export type ShopAction = Extract<Action, { type: 'buy' | 'buyHeal' | 'buyUncurse' | 'leaveShop' }>;

export function isShopAction(action: Action): action is ShopAction {
  return (
    action.type === 'buy' ||
    action.type === 'buyHeal' ||
    action.type === 'buyUncurse' ||
    action.type === 'leaveShop'
  );
}

const poor = (price: number, coins: number): ActionError => ({
  code: 'not_enough_coins',
  message: `Koin tidak cukup: harganya ${price}, koin Anda ${coins}.`,
});

/** Alasan `action` toko tidak sah sekarang, atau `null`. Pemanggil sudah memastikan `phase` adalah `shop`. */
export function checkShopAction(
  state: GameState,
  action: ShopAction,
  content: ContentIndex,
): ActionError | null {
  const shop = state.shop;
  if (!shop) return { code: 'not_in_shop', message: 'Toko tidak sedang dibuka.' };
  const { hero } = state;

  switch (action.type) {
    case 'leaveShop':
      return null;
    case 'buy': {
      const index: unknown = action.index;
      const entry =
        typeof index === 'number' && Number.isInteger(index) ? shop.stock[index] : undefined;
      if (!entry) {
        return {
          code: 'invalid_offer',
          message: `Tidak ada barang nomor ${String(index)} di toko ini (isinya ${shop.stock.length}).`,
        };
      }
      const item = content.item(entry.itemId);
      if (entry.sold) {
        return { code: 'sold_out', message: `${item.name} sudah terjual.` };
      }
      const price = discountedPrice(hero, content, item.price);
      if (hero.coins < price) return poor(price, hero.coins);
      if (!hasRoomFor(hero, content, entry.itemId)) {
        return {
          code: 'no_room',
          message: `Tidak ada tempat untuk ${item.name}; buang sesuatu dulu.`,
        };
      }
      return null;
    }
    case 'buyHeal': {
      if (hero.hp >= hero.maxHp) return { code: 'hp_full', message: 'HP sudah penuh.' };
      const price = healPrice(state, content);
      return hero.coins < price ? poor(price, hero.coins) : null;
    }
    case 'buyUncurse': {
      if (
        typeof action.itemId !== 'string' ||
        !cursedCarried(hero, content).includes(action.itemId)
      ) {
        return {
          code: 'not_cursed',
          message: `${JSON.stringify(action.itemId)} bukan item terkutuk yang sedang dibawa.`,
        };
      }
      const price = uncursePrice(state, content);
      return hero.coins < price ? poor(price, hero.coins) : null;
    }
  }
}

/** Jalankan action toko yang sudah lolos `checkShopAction`. */
export function performShopAction(
  state: MutableState,
  content: ContentIndex,
  action: ShopAction,
  events: GameEvent[],
): void {
  const shop = state.shop;
  if (!shop) throw new Error('performShopAction dipanggil saat toko tertutup');
  const { hero } = state;

  switch (action.type) {
    case 'buy': {
      const entry = shop.stock[action.index];
      if (!entry) throw new Error(`buy: tidak ada barang nomor ${action.index}`);
      const price = discountedPrice(hero, content, content.item(entry.itemId).price);
      spendCoins(state, price, events);
      entry.sold = true;
      events.push({ type: 'itemBought', itemId: entry.itemId, price });
      grantItem(state, content, entry.itemId, events);
      return;
    }
    case 'buyHeal': {
      const price = healPrice(state, content);
      spendCoins(state, price, events);
      const before = hero.hp;
      healCombatant(state, HERO_REF, content.db.shop.healAmount, events);
      events.push({ type: 'shopHealed', amount: hero.hp - before, price, hp: hero.hp });
      return;
    }
    case 'buyUncurse': {
      spendCoins(state, uncursePrice(state, content), events);
      removeCarried(hero, action.itemId);
      events.push({ type: 'itemRemoved', itemId: action.itemId, reason: 'uncursed' });
      return;
    }
    case 'leaveShop': {
      const column = shop.column;
      state.shop = null;
      state.phase = 'exploring';
      events.push({ type: 'shopClosed' });
      advanceBoard(state, column, events);
      return;
    }
  }
}
