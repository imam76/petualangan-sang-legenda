import { Container, Graphics, Sprite } from 'pixi.js';
import type { Portrait } from '../core';
import { texture } from './assets';
import { drawHeroToken } from './board/icons';
import { COLORS } from './theme';

/**
 * Gambar hero sementara: satu gambar contoh untuk semua pilihan tampilan.
 * Pilihan lapis (kulit, wajah, pakaian, rambut, hiasan) tetap disimpan di state;
 * gambar per lapis menggantikan ini di #52.
 */
export const HERO_ART = 'tokoh/petualang-pemula';
/** Bagian gambar yang masuk lingkaran potret (kepala dan bahu), dalam piksel gambar. */
const ART_FOCUS = { x: 495, y: 490, radius: 340 };
/**
 * Jari-jari bagian dalam bingkai bulat (di dalam cincin emasnya), dalam piksel
 * gambar. Potret menutupi bagian dalam itu; cincinnya tampil di luar `radius`.
 */
const FRAME_INNER_RADIUS = 54;

/**
 * Potret hero berbentuk lingkaran dalam bingkai kayu bercincin emas. Bingkainya
 * menonjol sekitar seperempat `radius` di luar lingkaran potret. Tanpa pilihan
 * (`null`), yang tampil bidak hero polos.
 */
export class PortraitView {
  readonly view = new Container();

  readonly #size: number;
  readonly #art: Sprite;
  readonly #fallback: Container;

  /** `radius` adalah jari-jari lingkaran potret dalam piksel desain. */
  constructor(radius: number) {
    this.#size = radius;
    this.view.label = 'portrait';

    const frame = new Sprite(texture('ui/bingkai-bulat'));
    frame.anchor.set(0.5);
    frame.scale.set(radius / FRAME_INNER_RADIUS);
    const backdrop = new Graphics().circle(0, 0, radius).fill(COLORS.panel);

    const art = new Sprite(texture(HERO_ART));
    art.anchor.set(ART_FOCUS.x / art.texture.width, ART_FOCUS.y / art.texture.height);
    art.scale.set(radius / ART_FOCUS.radius);
    const mask = new Graphics().circle(0, 0, radius).fill(0xffffff);
    art.mask = mask;
    this.#art = art;

    this.#fallback = drawHeroToken(COLORS.gold, COLORS.panel);
    this.#fallback.scale.set((radius / 62) * 0.95);
    this.#fallback.position.set(0, radius * 0.05);

    this.view.addChild(frame, backdrop, art, mask, this.#fallback);
    this.set(null);
  }

  get radius(): number {
    return this.#size;
  }

  set(portrait: Portrait | null): void {
    this.#art.visible = portrait !== null;
    this.#fallback.visible = portrait === null;
  }
}
