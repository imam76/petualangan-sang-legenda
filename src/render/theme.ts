/** Warna dan huruf sementara. Arah visual sebenarnya ditetapkan di #31. */
export const COLORS = {
  letterbox: 0x0d0a12,
  panel: 0x2b2140,
  panelHover: 0x3a2d57,
  panelPressed: 0x1f1830,
  gold: 0xe8c36a,
  text: 0xf3ead7,
  textMuted: 0xa79fb5,
  danger: 0xd9655b,
  success: 0x7fbf7a,
} as const;

/** Warna kartu per ragam: dasar kartu, pita jenis di atasnya, dan warna ikon. */
export const CARD_COLORS = {
  monster: { base: 0x4a2028, band: 0x7a2f3a, icon: 0xf0b8b0 },
  elite: { base: 0x40224f, band: 0x6d3a86, icon: 0xe2c4f2 },
  boss: { base: 0x2a1414, band: 0x8a6a1e, icon: 0xf2d98a },
  potion: { base: 0x1c4234, band: 0x2c6b52, icon: 0xb9f0d4 },
  shield: { base: 0x203a57, band: 0x325c8a, icon: 0xc0dcf7 },
  coin: { base: 0x4d3f17, band: 0x80691f, icon: 0xf7e2a0 },
} as const;

/** Kartu hero bukan kartu papan, jadi warnanya terpisah: ungu keemasan dengan bingkai lavender. */
export const HERO_CARD_COLORS = {
  base: 0x2c2342,
  band: 0x6b5a9a,
  border: 0xc9b8f2,
  icon: 0xe8c36a,
} as const;

/** Nama keluarga huruf yang dimuat lewat `assets.ts`. */
export const FONT_FAMILY = 'Alegreya';

/** Huruf cadangan untuk layar loading, sebelum huruf game selesai dimuat. */
export const FALLBACK_FONT_FAMILY = 'Georgia, serif';
