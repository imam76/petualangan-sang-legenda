import { Container, Graphics, Rectangle, Sprite, type Text } from 'pixi.js';
import type { HeroState } from '../../core';
import type { Animator } from '../animator';
import { texture } from '../assets';
import { HERO_ART } from '../portrait';
import { CARD_COLORS, COLORS, HERO_CARD_COLORS } from '../theme';
import { BarView, createLabel } from '../ui';
import { CARD_FRAMES, CARD_HEIGHT, CARD_INK, CARD_LAYOUT, CARD_WIDTH, fitWidth } from './card-view';
import { drawHeroToken, drawIcon } from './icons';

/** Seukuran kartu papan: kartu hero mengisi kolomnya seperti baris keempat papan. */
export const HERO_CARD_WIDTH = CARD_WIDTH;
export const HERO_CARD_HEIGHT = CARD_HEIGHT;

const HALF_W = HERO_CARD_WIDTH / 2;
const HALF_H = HERO_CARD_HEIGHT / 2;
/** Bidang gambar bingkai hero (langit dan lanskap), diukur dari gambarnya. Tokoh dipotong di dalamnya. */
const ART_WINDOW = { x: -80, y: -100, width: 160, height: 144, corner: 12 };
/** Titik gambar tokoh (ujung rambut) yang diletakkan di tepi atas bidang gambar, dan skalanya: kepala sampai pinggang. */
const ART_FOCUS = { x: 490, y: 195, scale: 0.18 };
/** Lencana Perisai di pojok kiri bawah bidang gambar, yang tidak tertutup tokoh. */
const SHIELD_BADGE = { x: -58, y: 22, scale: 0.42 };
/** Bar HP di bidang bawah, di bawah angka HP dan di atas medali bingkai. */
const HP_BAR = { y: 95, width: 128, height: 12 };

/** Skala dan transparansi kartu saat diseret: sedikit mengecil dan tembus pandang supaya kartu tujuan di bawahnya tetap terlihat. */
const DRAG_SCALE = 0.8;
const DRAG_ALPHA = 0.9;

/**
 * Kartu hero di bawah baris terdepan, berbingkai seperti kartu papan: tokoh hero
 * di bidang gambar dengan lencana Perisai, HP di bidang bawah. Tampilan ini hanya
 * menggambar; menyeretnya diatur oleh `HeroDrag`, dan posisinya oleh papan.
 */
export class HeroCardView {
  /** Titik acuan di tengah kartu. Bidang sentuhnya seluruh kartu. */
  readonly view = new Container();

  readonly #body = new Container();
  readonly #art: Sprite;
  /** Bidak hero polos, selama hero belum punya pilihan tampilan. */
  readonly #token: Container;
  readonly #hpText: Text;
  readonly #hpBar = new BarView(HP_BAR.width, HP_BAR.height, COLORS.danger);
  readonly #shieldText: Text;
  /** Skala dasar dari penekanan singkat (`bump`), terpisah dari skala seretan. */
  #bump = 0;
  #dragging = false;

  constructor() {
    this.view.label = 'hero';
    const look = CARD_FRAMES.hero;

    const frame = new Sprite(texture(look.alias));
    frame.anchor.set(0.5);
    frame.setSize(HERO_CARD_WIDTH, HERO_CARD_HEIGHT);

    // Tokoh berdiri langsung di bidang gambar, tanpa bingkai potret; yang keluar dari bidang dipotong.
    const artWindow = new Graphics()
      .roundRect(ART_WINDOW.x, ART_WINDOW.y, ART_WINDOW.width, ART_WINDOW.height, ART_WINDOW.corner)
      .fill(0xffffff);
    const art = new Sprite(texture(HERO_ART));
    art.anchor.set(ART_FOCUS.x / art.texture.width, ART_FOCUS.y / art.texture.height);
    art.scale.set(ART_FOCUS.scale);
    art.y = ART_WINDOW.y;
    art.mask = artWindow;
    this.#art = art;
    this.#token = drawHeroToken(HERO_CARD_COLORS.band, look.parchment);
    this.#token.y = ART_WINDOW.y + ART_WINDOW.height / 2;

    // Lencana Perisai: ikon perisai dengan angkanya di dalam.
    const shield = new Container();
    const shieldIcon = drawIcon('shield', CARD_COLORS.shield.band, CARD_COLORS.shield.band);
    shieldIcon.scale.set(SHIELD_BADGE.scale);
    this.#shieldText = createLabel('', { size: 18, bold: true, color: look.parchment });
    this.#shieldText.y = -3;
    shield.addChild(shieldIcon, this.#shieldText);
    shield.position.set(SHIELD_BADGE.x, SHIELD_BADGE.y);

    const kind = createLabel('HERO', {
      size: 14,
      bold: true,
      letterSpacing: 1.5,
      color: HERO_CARD_COLORS.band,
    });
    kind.position.set(0, CARD_LAYOUT.kindY);

    this.#hpText = createLabel('', { size: 22, bold: true, color: CARD_INK });
    this.#hpText.y = CARD_LAYOUT.nameY - 8;
    this.#hpBar.view.position.set(-HP_BAR.width / 2, HP_BAR.y - HP_BAR.height / 2);

    this.#body.addChild(
      frame,
      art,
      artWindow,
      this.#token,
      shield,
      kind,
      this.#hpText,
      this.#hpBar.view,
    );
    this.view.addChild(this.#body);

    this.view.hitArea = new Rectangle(-HALF_W, -HALF_H, HERO_CARD_WIDTH, HERO_CARD_HEIGHT);
    this.view.interactiveChildren = false;
    this.view.eventMode = 'static';
    this.view.cursor = 'grab';
  }

  /** Samakan tampilan, HP, dan Perisai dengan state. */
  sync(hero: HeroState): void {
    this.#art.visible = hero.portrait !== null;
    this.#token.visible = hero.portrait === null;
    this.#hpText.text = `HP ${hero.hp} / ${hero.maxHp}`;
    this.#hpText.scale.set(1);
    fitWidth(this.#hpText, CARD_LAYOUT.textWidth);
    this.#hpBar.set(hero.hp / hero.maxHp);
    this.#shieldText.text = String(hero.shield);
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
