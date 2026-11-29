import { Container, Graphics } from 'pixi.js';
import type { ContentIndex, Portrait } from '../../core';
import { drawIcon } from '../board/icons';
import { PortraitView } from '../portrait';
import { CARD_COLORS, COLORS } from '../theme';
import { createLabel } from '../ui';
import { ChipRow, statusChip } from './chips';
import { drawTempShieldIcon } from './icons';
import type { ViewHero } from './view-model';

export const PANEL_LEFT = 50;
export const PANEL_WIDTH = 410;
const HP_BAR = { x: PANEL_LEFT + 150, y: 196, width: PANEL_WIDTH - 150, height: 34 };

/** Panel kiri battle: hero, HP, kedua Perisai, status, koin, dan XP. */
export class HeroPanel {
  readonly view = new Container();

  readonly #content: ContentIndex;
  readonly #hpFill = new Graphics();
  readonly #hpText;
  readonly #shieldText;
  readonly #tempShieldText;
  readonly #tempShieldIcon;
  readonly #coinsText;
  readonly #xpText;
  readonly #title;
  readonly #portrait = new PortraitView(62);
  readonly #statuses = new ChipRow(PANEL_WIDTH, 'left', 22);
  readonly #portraitRing = new Graphics();
  #shownHp = 1;
  #targetHp = 1;
  #hit = 0;
  #pulse = 0;

  constructor(content: ContentIndex) {
    this.#content = content;

    this.#title = createLabel('Hero', { size: 56, bold: true, color: COLORS.gold, align: 'left' });
    this.#title.position.set(PANEL_LEFT, 80);

    this.#portraitRing.position.set(PANEL_LEFT + 60, 212);
    this.#portrait.view.position.set(PANEL_LEFT + 60, 212);
    const portraitFrame = new Graphics()
      .circle(PANEL_LEFT + 60, 212, 62)
      .stroke({ color: COLORS.gold, width: 4 });

    const hpTrack = new Graphics()
      .roundRect(HP_BAR.x, HP_BAR.y, HP_BAR.width, HP_BAR.height, 10)
      .fill(COLORS.panel);
    this.#hpText = createLabel('', { size: 34, bold: true, align: 'left' });
    this.#hpText.position.set(HP_BAR.x, HP_BAR.y - 30);

    const shieldIcon = drawIcon('shield', CARD_COLORS.shield.icon, COLORS.letterbox);
    shieldIcon.scale.set(0.36);
    shieldIcon.position.set(HP_BAR.x + 18, 262);
    this.#shieldText = createLabel('', { size: 30, align: 'left' });
    this.#shieldText.position.set(HP_BAR.x + 46, 262);

    this.#tempShieldIcon = drawTempShieldIcon(CARD_COLORS.shield.icon, COLORS.letterbox);
    this.#tempShieldIcon.scale.set(0.34);
    this.#tempShieldIcon.position.set(HP_BAR.x + 18, 306);
    this.#tempShieldText = createLabel('', { size: 28, align: 'left' });
    this.#tempShieldText.position.set(HP_BAR.x + 46, 306);

    const coinIcon = drawIcon('coin', CARD_COLORS.coin.icon, COLORS.letterbox);
    coinIcon.scale.set(0.34);
    coinIcon.position.set(PANEL_LEFT + 18, 356);
    this.#coinsText = createLabel('', { size: 28, align: 'left' });
    this.#coinsText.position.set(PANEL_LEFT + 46, 356);
    this.#xpText = createLabel('', { size: 28, align: 'left', color: COLORS.textMuted });
    this.#xpText.position.set(PANEL_LEFT + 200, 356);

    this.#statuses.view.position.set(PANEL_LEFT, 408);

    this.view.addChild(
      this.#title,
      this.#portraitRing,
      this.#portrait.view,
      portraitFrame,
      hpTrack,
      this.#hpFill,
      this.#hpText,
      shieldIcon,
      this.#shieldText,
      this.#tempShieldIcon,
      this.#tempShieldText,
      coinIcon,
      this.#coinsText,
      this.#xpText,
      this.#statuses.view,
    );
  }

  sync(hero: ViewHero): void {
    this.#targetHp = hero.maxHp > 0 ? hero.hp / hero.maxHp : 0;
    this.#hpText.text = `HP ${hero.hp} / ${hero.maxHp}`;
    this.#shieldText.text = `Perisai ${hero.shield}`;
    this.#tempShieldText.text = `Perisai sementara ${hero.tempShield}`;
    const dim = hero.tempShield > 0 ? 1 : 0.4;
    this.#tempShieldIcon.alpha = dim;
    this.#tempShieldText.alpha = dim;
    this.#coinsText.text = `Koin ${hero.coins}`;
    this.#xpText.text = `Lv ${hero.level}  XP ${hero.xp}`;
    this.#statuses.set(hero.statuses.map((status) => statusChip(this.#content, status)));
  }

  /** Nama dan portrait hero; tidak berubah selama battle. */
  setIdentity(name: string, portrait: Portrait | null): void {
    this.#title.text = name;
    this.#title.scale.set(1);
    // Nama panjang dikecilkan supaya tetap di dalam panel.
    if (this.#title.width > PANEL_WIDTH) this.#title.scale.set(PANEL_WIDTH / this.#title.width);
    this.#portrait.set(portrait);
  }

  snapHp(): void {
    this.#shownHp = this.#targetHp;
    this.#drawHp();
  }

  /** Hero terkena serangan: lingkaran potret berkedip merah. */
  hit(): void {
    this.#hit = 1;
  }

  #drawHp(): void {
    this.#hpFill.clear();
    const fraction = Math.max(0, Math.min(1, this.#shownHp));
    if (fraction > 0) {
      const width = HP_BAR.width * fraction;
      this.#hpFill
        .roundRect(HP_BAR.x, HP_BAR.y, width, HP_BAR.height, Math.min(10, width / 2))
        .fill(COLORS.danger);
    }
  }

  update(deltaMs: number): void {
    const gap = this.#targetHp - this.#shownHp;
    if (Math.abs(gap) > 0.001) {
      this.#shownHp += gap * Math.min(1, deltaMs / 110);
      this.#drawHp();
    } else if (gap !== 0) {
      this.#shownHp = this.#targetHp;
      this.#drawHp();
    }
    this.#hit = Math.max(0, this.#hit - deltaMs / 320);
    this.#pulse += deltaMs;
    this.#portraitRing.clear();
    if (this.#hit > 0) {
      this.#portraitRing
        .circle(0, 0, 66)
        .stroke({ color: COLORS.danger, width: 10 * this.#hit + 2, alpha: this.#hit });
    }
  }
}
