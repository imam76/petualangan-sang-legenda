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

/** Nama keluarga huruf yang dimuat lewat `assets.ts`. */
export const FONT_FAMILY = 'Alegreya';

/** Huruf cadangan untuk layar loading, sebelum huruf game selesai dimuat. */
export const FALLBACK_FONT_FAMILY = 'Georgia, serif';
