import { Container, Graphics, Rectangle, type Text } from 'pixi.js';
import type { HeroState } from '../../core';
import type { Animator } from '../animator';
import { PortraitView } from '../portrait';
import { CARD_COLORS, COLORS, HERO_CARD_COLORS } from '../theme';
import { createLabel } from '../ui';
import { drawIcon } from './icons';

export const HERO_CARD_WIDTH = 220;
export const HERO_CARD_HEIGHT = 164;

const HALF_W = HERO_CARD_WIDTH / 2;
const HALF_H = HERO_CARD_HEIGHT / 2;
const BAND_HEIGHT = 38;
const HP_BAR = { x: -26, y: 4, width: 112, height: 12 };
/** Tepi kanan yang tidak boleh dilewati teks; teks yang lebih panjang (angka besar) dikecilkan. */
const TEXT_RIGHT = HALF_W - 10;

/** Skala dan transparansi kartu saat diseret: sedikit mengecil dan tembus pandang supaya kartu tujuan di bawahnya tetap terlihat. */
const DRAG_SCALE = 0.8;
const DRAG_ALPHA = 0.9;

/**
 * Kartu hero di bawah baris terdepan: portrait, HP, dan Perisai. Tampilan ini
 * hanya menggambar; menyeretnya diatur oleh `HeroDrag`, dan posisinya oleh papan.
 */
export class HeroCardView {
  /** Titik acuan di tengah kartu. Bidang sentuhnya seluruh kartu. */
  readonly view = new Container();

  readonly #body = new Container();
  readonly #hpText: Text;
  readonly #hpFill = new Graphics();
  readonly #shieldText: Text;
  readonly #portrait = new PortraitView(38);
  /** Skala dasar dari penekanan singkat (`bump`), terpisah dari skala seretan. */
  #bump = 0;
  #dragging = false;

  constructor() {
    this.view.label = 'hero';
    const colors = HERO_CARD_COLORS;

    const base = new Graphics()
      .roundRect(-HALF_W, -HALF_H, HERO_CARD_WIDTH, HERO_CARD_HEIGHT, 20)
      .fill(colors.base);
    const band = new Graphics()
      .rect(-HALF_W, -HALF_H, HERO_CARD_WIDTH, BAND_HEIGHT)
      .fill(colors.band);
    const bandMask = new Graphics()
      .roundRect(-HALF_W, -HALF_H, HERO_CARD_WIDTH, HERO_CARD_HEIGHT, 20)
      .fill(0xffffff);
    band.mask = bandMask;
    const border = new Graphics()
      .roundRect(-HALF_W, -HALF_H, HERO_CARD_WIDTH, HERO_CARD_HEIGHT, 20)
      .stroke({ color: colors.border, width: 5 });

    const kind = createLabel('HERO', { size: 22, bold: true, letterSpacing: 3 });
    kind.position.set(0, -HALF_H + BAND_HEIGHT / 2);

    this.#portrait.view.position.set(-66, 20);
    const portraitRing = new Graphics().circle(0, 0, 38).stroke({ color: colors.icon, width: 4 });
    portraitRing.position.set(-66, 20);

    const hpTrack = new Graphics()
      .roundRect(HP_BAR.x, HP_BAR.y, HP_BAR.width, HP_BAR.height, 6)
      .fill(COLORS.letterbox);
    this.#hpText = createLabel('', { size: 28, bold: true, align: 'left' });
    this.#hpText.position.set(HP_BAR.x, -12);

    const shieldIcon = drawIcon('shield', CARD_COLORS.shield.icon, colors.base);
    shieldIcon.scale.set(0.3);
    shieldIcon.position.set(HP_BAR.x + 12, 44);
    this.#shieldText = createLabel('', { size: 24, align: 'left' });
    this.#shieldText.position.set(HP_BAR.x + 32, 44);

    this.#body.addChild(
      base,
      bandMask,
      band,
      border,
      kind,
      this.#portrait.view,
      portraitRing,
      hpTrack,
      this.#hpFill,
      this.#hpText,
      shieldIcon,
      this.#shieldText,
    );
    this.view.addChild(this.#body);

    this.view.hitArea = new Rectangle(-HALF_W, -HALF_H, HERO_CARD_WIDTH, HERO_CARD_HEIGHT);
    this.view.interactiveChildren = false;
    this.view.eventMode = 'static';
    this.view.cursor = 'grab';
  }

  /** Samakan HP dan Perisai dengan state. */
  sync(hero: HeroState): void {
    this.#portrait.set(hero.portrait);
    this.#hpText.text = `HP ${hero.hp} / ${hero.maxHp}`;
    fitBefore(this.#hpText, TEXT_RIGHT);
    this.#hpFill.clear();
    if (hero.hp > 0) {
      const width = HP_BAR.width * (hero.hp / hero.maxHp);
      this.#hpFill
        .roundRect(HP_BAR.x, HP_BAR.y, width, HP_BAR.height, Math.min(6, width / 2))
        .fill(COLORS.danger);
    }
    this.#shieldText.text = `Perisai ${hero.shield}`;
    fitBefore(this.#shieldText, TEXT_RIGHT);
  }

  /** Kartu terangkat dan sedikit tembus pandang selama diseret. */
  setDragging(dragging: boolean): void {
    this.#dragging = dragging;
    this.view.cursor = dragging ? 'grabbing' : 'grab';
    this.#applyLook();
  }

  /** Beri penekanan singkat saat HP atau Perisai baru berubah. */
  bump(animator: Animator): void {
    void animator.run(
      320,
      (progress) => {
        this.#bump = 0.12 * Math.sin(Math.PI * progress);
        this.#applyLook();
      },
      (t) => t,
    );
  }

  #applyLook(): void {
    this.#body.scale.set((this.#dragging ? DRAG_SCALE : 1) + this.#bump);
    this.#body.alpha = this.#dragging ? DRAG_ALPHA : 1;
  }
}

/** Kecilkan teks (titik acuan di kiri) secukupnya supaya tidak melewati `right`; teks yang sudah muat tidak diubah. */
function fitBefore(text: Text, right: number): void {
  text.scale.set(1);
  const maxWidth = right - text.x;
  if (text.width > maxWidth) text.scale.set(maxWidth / text.width);
}
