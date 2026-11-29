import { Container, Graphics, Rectangle } from 'pixi.js';
import type { CardDef, ContentIndex } from '../../core';
import { CARD_COLORS, COLORS } from '../theme';
import { createLabel } from '../ui';
import { type CardLook, describeCard } from './describe';
import { drawIcon } from './icons';

export const CARD_WIDTH = 220;
export const CARD_HEIGHT = 280;

/**
 * - `selectable`: bisa dipilih sekarang; ditandai bingkai emas dan berdenyut.
 * - `blocked`: di baris terdepan tetapi tidak terjangkau; diredupkan.
 * - `upcoming`: di baris belakang; terlihat tetapi belum bisa dipilih.
 */
export type CardMode = 'selectable' | 'blocked' | 'upcoming';

const BAND_HEIGHT = 46;
const HALF_W = CARD_WIDTH / 2;
const HALF_H = CARD_HEIGHT / 2;

/** Kartu monster bersudut terpotong; kartu lain bersudut bulat. Bentuk ikut membedakan jenis. */
function traceOutline(g: Graphics, look: CardLook, inset: number): Graphics {
  const w = HALF_W - inset;
  const h = HALF_H - inset;
  if (look === 'monster' || look === 'elite' || look === 'boss') {
    const cut = 26 - inset / 2;
    return g.poly([
      -w + cut,
      -h,
      w - cut,
      -h,
      w,
      -h + cut,
      w,
      h - cut,
      w - cut,
      h,
      -w + cut,
      h,
      -w,
      h - cut,
      -w,
      -h + cut,
    ]);
  }
  return g.roundRect(-w, -h, w * 2, h * 2, 20 - inset / 2);
}

/**
 * Tampilan satu kartu papan. `view` diatur posisinya oleh papan dan menjadi
 * bidang sentuh yang diam; isi di dalamnya (`body`) yang bergerak saat hover
 * dan berdenyut. Dipisah begitu supaya kartu yang sedang terangkat tetap bisa
 * ditekan di seluruh bidangnya.
 */
export class CardView {
  readonly view = new Container();
  readonly cardId: string;
  /** Dipanggil saat kartu ditekan dalam mode `selectable`. */
  onTap: (() => void) | null = null;
  /** Dipanggil saat kartu ditekan dalam mode `blocked`. */
  onBlockedTap: (() => void) | null = null;

  readonly #look: CardLook;
  readonly #body = new Container();
  readonly #border = new Graphics();
  #mode: CardMode = 'upcoming';
  #hovered = false;
  #lift = 0;
  #pulse = 0;

  constructor(card: CardDef, content: ContentIndex) {
    this.cardId = card.id;
    this.view.label = `card:${card.id}`;
    const text = describeCard(card, content);
    this.#look = text.look;
    const colors = CARD_COLORS[text.look];

    const base = traceOutline(new Graphics(), text.look, 0).fill(colors.base);
    const band = new Graphics().rect(-HALF_W, -HALF_H, CARD_WIDTH, BAND_HEIGHT).fill(colors.band);
    const bandMask = traceOutline(new Graphics(), text.look, 0).fill(0xffffff);
    band.mask = bandMask;

    const kind = createLabel(text.kindLabel, { size: 24, bold: true, letterSpacing: 3 });
    kind.position.set(0, -HALF_H + BAND_HEIGHT / 2);

    const icon = drawIcon(text.look, colors.icon, colors.base);
    icon.position.set(0, -22);
    icon.scale.set(0.95);

    const name = createLabel(text.name, { size: 27, wrapWidth: CARD_WIDTH - 28 });
    name.position.set(0, 66);

    const value = createLabel(text.value, { size: 32, bold: true, color: colors.icon });
    value.position.set(0, 112);

    this.#body.addChild(base, bandMask, band, kind, icon, name, value, this.#border);
    this.view.addChild(this.#body);

    this.view.hitArea = new Rectangle(-HALF_W, -HALF_H, CARD_WIDTH, CARD_HEIGHT);
    this.view.interactiveChildren = false;
    this.view.on('pointerover', () => {
      this.#hovered = true;
    });
    this.view.on('pointerout', () => {
      this.#hovered = false;
    });
    this.view.on('pointertap', () => {
      if (this.#mode === 'selectable') this.onTap?.();
      else if (this.#mode === 'blocked') this.onBlockedTap?.();
    });
    this.setMode('upcoming');
  }

  get mode(): CardMode {
    return this.#mode;
  }

  setMode(mode: CardMode): void {
    this.#mode = mode;
    const selectable = mode === 'selectable';
    // Kartu yang tak terjangkau tetap menerima tekanan supaya pemain diberi tahu alasannya.
    this.view.eventMode = mode === 'upcoming' ? 'none' : 'static';
    this.view.cursor = selectable ? 'pointer' : mode === 'blocked' ? 'not-allowed' : 'default';
    this.#body.alpha = mode === 'blocked' ? 0.38 : 1;
    if (!selectable) this.#hovered = false;

    this.#border.clear();
    if (selectable) {
      traceOutline(this.#border, this.#look, -5).stroke({
        color: COLORS.gold,
        width: 16,
        alpha: 0.3,
      });
      traceOutline(this.#border, this.#look, 0).stroke({ color: COLORS.gold, width: 7 });
    } else {
      const special = this.#look === 'elite' || this.#look === 'boss';
      traceOutline(this.#border, this.#look, 0).stroke({
        color: special ? CARD_COLORS[this.#look].icon : COLORS.textMuted,
        width: 4,
        alpha: special ? 0.9 : 0.6,
      });
    }
    // Elite dan boss selalu punya bingkai dalam, supaya tetap terbaca saat ditandai emas.
    if (this.#look === 'elite' || this.#look === 'boss') {
      traceOutline(this.#border, this.#look, 9).stroke({
        color: CARD_COLORS[this.#look].icon,
        width: 2,
        alpha: 0.8,
      });
    }
  }

  /** Haluskan hover dan denyut kartu yang bisa dipilih. */
  update(deltaMs: number): void {
    const target = this.#hovered && this.#mode === 'selectable' ? 1 : 0;
    this.#lift += (target - this.#lift) * Math.min(1, deltaMs / 70);
    this.#pulse = this.#mode === 'selectable' ? this.#pulse + deltaMs / 420 : 0;
    const breathe = this.#mode === 'selectable' ? Math.sin(this.#pulse) * 0.012 : 0;
    this.#body.y = -16 * this.#lift;
    this.#body.scale.set(1 + 0.05 * this.#lift + breathe);
  }
}
