import type { ProgressionDef, ShopDef } from '../core/content';

/**
 * Kurva level (#20) dan aturan lewati cepat (#21). XP kumulatif untuk mencapai
 * level 2, 3, dan seterusnya; level tertinggi 10. Angkanya disetel lewat
 * simulasi bot (`bun run sim`) dan dicatat di docs/gdd.md.
 */
export const progression: ProgressionDef = {
  xpToLevel: [8, 20, 36, 56, 80, 110, 145, 185, 230],
  hpPerLevel: 4,
  perkChoices: 3,
  quickWinLevelGap: 3,
  quickWinXpPercent: 50,
};

/** Aturan toko pedagang (#23). */
export const shop: ShopDef = {
  stockSize: 4,
  healAmount: 12,
  healPrice: 15,
  uncursePrice: 30,
  charismaDiscountPercent: 5,
  maxDiscountPercent: 30,
};
