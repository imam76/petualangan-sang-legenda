import type { ProgressionDef, ShopDef } from '../core/content';

/**
 * Kurva level (#20) dan aturan lewati cepat (#21). XP kumulatif untuk mencapai
 * level 2, 3, dan seterusnya. Level dibawa terus dari run ke run (#67), jadi
 * kurvanya diperpanjang sesuai kebutuhan; level maksimum belum ditetapkan.
 * Panjangnya dibatasi jumlah perk: tiap naik level harus masih bisa menawarkan
 * pilihan perk penuh (dijaga test data). Angkanya disetel lewat simulasi bot
 * (`bun run sim`) dan dicatat di docs/gdd.md.
 */
export const progression: ProgressionDef = {
  // Sampai level 10 dari #20; sesudahnya selisih ambang naik 5 tiap level (awal).
  xpToLevel: [8, 20, 36, 56, 80, 110, 145, 185, 230, 280, 335, 395, 460, 530, 605],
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
