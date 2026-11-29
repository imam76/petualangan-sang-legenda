import { Container, Graphics } from 'pixi.js';
import { PORTRAIT_LAYERS, type Portrait, type PortraitLayer } from '../core';
import { drawHeroToken } from './board/icons';
import { COLORS } from './theme';

/**
 * Portrait hero berlapis (#25). Tiap lapis (kulit, wajah, pakaian, rambut,
 * hiasan) adalah objek gambar sendiri yang ditumpuk dari belakang ke depan,
 * jadi mengganti satu pilihan hanya menggambar ulang satu lapis. Gambarnya
 * prosedural dan sementara; art final menggantinya di #52 tanpa mengubah
 * pilihan yang tersimpan di state, karena yang disimpan hanya id pilihannya.
 */

/** Warna kulit per id pilihan lapis `skin`. */
const SKIN_COLORS: Record<string, number> = {
  kulit_terang: 0xf1cfa8,
  kulit_sawo: 0xc68e5e,
  kulit_gelap: 0x7a4a2c,
};
const SKIN_FALLBACK = 0xc68e5e;

/** Warna pakaian per id pilihan lapis `outfit`. */
const OUTFIT_COLORS: Record<string, number> = {
  baju_merah: 0xb8404a,
  baju_biru: 0x3f6fb5,
  baju_hijau: 0x4e9a5c,
};
const OUTFIT_FALLBACK = 0x7a6aa8;

const HAIR_COLOR = 0x3a2616;
const INK = 0x2a1a12;

/** Setengah lebar bidang gambar; semua bentuk di bawah digambar dalam bidang ±100. */
const HALF = 100;

type Drawer = (g: Graphics, partId: string, skin: number) => void;

const DRAWERS: Record<PortraitLayer, Drawer> = {
  // Leher dan telinga: bagian kulit yang ada di belakang wajah.
  skin: (g, _id, skin) => {
    g.rect(-20, 30, 40, 44).fill(skin);
    g.circle(-58, -8, 12).fill(skin);
    g.circle(58, -8, 12).fill(skin);
  },

  // Bentuk kepala dan isi wajah. Bentuknya berbeda jauh supaya pilihannya terbaca di ukuran kecil.
  face: (g, id, skin) => {
    switch (id) {
      case 'wajah_lonjong':
        g.ellipse(0, -8, 48, 66).fill(skin);
        break;
      case 'wajah_tegas':
        g.poly([-52, -50, 52, -50, 56, 0, 34, 52, -34, 52, -56, 0]).fill(skin);
        break;
      default:
        g.circle(0, -8, 56).fill(skin);
    }
    g.ellipse(-20, -12, 6, 8).fill(INK);
    g.ellipse(20, -12, 6, 8).fill(INK);
    g.rect(-32, -30, 24, 4).fill({ color: INK, alpha: 0.7 });
    g.rect(8, -30, 24, 4).fill({ color: INK, alpha: 0.7 });
    g.rect(-12, 22, 24, 4).fill({ color: INK, alpha: 0.85 });
  },

  // Bahu dan dada.
  outfit: (g, id) => {
    const color = OUTFIT_COLORS[id] ?? OUTFIT_FALLBACK;
    g.poly([-86, HALF, -74, 56, -22, 44, 22, 44, 74, 56, 86, HALF]).fill(color);
    g.poly([-22, 44, 0, 70, 22, 44]).fill({ color: 0x000000, alpha: 0.25 });
  },

  // Rambut digambar di atas wajah supaya poninya menutup dahi.
  hair: (g, id) => {
    switch (id) {
      case 'rambut_panjang':
        g.poly([
          -62, -10, -56, -62, 0, -76, 56, -62, 62, -10, 70, 60, 50, 60, 48, -20, -48, -20, -50, 60,
          -70, 60,
        ]).fill(HAIR_COLOR);
        break;
      case 'rambut_jabrik':
        g.poly([
          -56, -30, -60, -70, -36, -50, -28, -88, -8, -56, 8, -92, 22, -56, 44, -84, 50, -48, 66,
          -66, 56, -30, 40, -44, -40, -44,
        ]).fill(HAIR_COLOR);
        break;
      default:
        g.poly([-58, -20, -52, -64, 0, -76, 52, -64, 58, -20, 44, -44, 0, -52, -44, -44]).fill(
          HAIR_COLOR,
        );
    }
  },

  // Hiasan: tidak ada, ikat kepala, atau anting.
  accessory: (g, id) => {
    if (id === 'hiasan_ikat_kepala') {
      g.rect(-56, -46, 112, 14).fill(0xd9a441);
      g.poly([56, -46, 76, -38, 56, -32]).fill(0xd9a441);
    } else if (id === 'hiasan_anting') {
      g.circle(-60, 8, 7).fill(0xf2d98a);
      g.circle(60, 8, 7).fill(0xf2d98a);
    }
  },
};

/**
 * Potret hero berbentuk lingkaran dengan lapisan-lapisannya. Tanpa pilihan
 * (`null`), yang tampil bidak hero polos.
 */
export class PortraitView {
  readonly view = new Container();

  readonly #size: number;
  readonly #layers: Record<PortraitLayer, Graphics>;
  readonly #fallback: Container;
  #current: Portrait | null | undefined;

  /** `radius` adalah jari-jari lingkaran potret dalam piksel desain. */
  constructor(radius: number) {
    this.#size = radius;
    this.view.label = 'portrait';
    const scale = radius / HALF;

    const backdrop = new Graphics().circle(0, 0, radius).fill(COLORS.panel);
    const stack = new Container();
    stack.scale.set(scale);
    this.#layers = {} as Record<PortraitLayer, Graphics>;
    for (const layer of PORTRAIT_LAYERS) {
      const graphics = new Graphics();
      graphics.label = `portrait:${layer}`;
      this.#layers[layer] = graphics;
      stack.addChild(graphics);
    }

    const mask = new Graphics().circle(0, 0, radius).fill(0xffffff);
    stack.mask = mask;

    this.#fallback = drawHeroToken(COLORS.gold, COLORS.panel);
    this.#fallback.scale.set((radius / 62) * 0.95);
    this.#fallback.position.set(0, radius * 0.05);

    this.view.addChild(backdrop, stack, mask, this.#fallback);
    this.set(null);
  }

  get radius(): number {
    return this.#size;
  }

  /** Gambar ulang hanya lapis yang pilihannya berubah. */
  set(portrait: Portrait | null): void {
    if (portrait === null) {
      this.#current = null;
      this.#fallback.visible = true;
      for (const layer of PORTRAIT_LAYERS) this.#layers[layer].clear();
      return;
    }
    this.#fallback.visible = false;
    const previous = this.#current;
    const skin = SKIN_COLORS[portrait.skin] ?? SKIN_FALLBACK;
    const skinChanged = previous?.skin !== portrait.skin;
    for (const layer of PORTRAIT_LAYERS) {
      // Wajah dan kulit memakai warna kulit, jadi ikut digambar ulang kalau warnanya berganti.
      const dependsOnSkin = layer === 'skin' || layer === 'face';
      if (previous && previous[layer] === portrait[layer] && !(dependsOnSkin && skinChanged)) {
        continue;
      }
      const graphics = this.#layers[layer];
      graphics.clear();
      DRAWERS[layer](graphics, portrait[layer], skin);
    }
    this.#current = { ...portrait };
  }
}
