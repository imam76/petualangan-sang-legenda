import { Container, Graphics, Rectangle } from 'pixi.js';
import type { ContentIndex, MonsterDef } from '../../core';
import { drawIcon } from '../board/icons';
import { CARD_COLORS, COLORS } from '../theme';
import { createLabel } from '../ui';
import { ChipRow, shieldChip, statusChip } from './chips';
import { describeIntent } from './describe';
import { BADGE_HEIGHT, IntentBadge } from './intent-badge';
import type { ViewEnemy, ViewHero } from './view-model';

export const ENEMY_WIDTH = 300;
export const ENEMY_HEIGHT = 330;
const HALF_W = ENEMY_WIDTH / 2;
const HALF_H = ENEMY_HEIGHT / 2;
const BAND_HEIGHT = 42;
const HP_BAR = { x: -112, y: 92, width: 224, height: 22 };
/** Jarak antara tepi atas kartu dan titik tengah lencana niat. */
const BADGE_GAP = 14;

type Look = 'monster' | 'elite' | 'boss';

const KIND_LABELS: Record<Look, string> = { monster: 'MONSTER', elite: 'ELITE', boss: 'BOSS' };

/** Sudut kartu monster dipotong, sama seperti kartu monster di papan. */
function outline(g: Graphics, inset = 0): Graphics {
  const w = HALF_W - inset;
  const h = HALF_H - inset;
  const cut = 30 - inset / 2;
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

/**
 * Tampilan satu musuh di battle: kartu, HP, Perisai, status, dan lencana niat di
 * atasnya. Titik acuannya di tengah kartu. Bisa juga berupa bayangan (bala
 * bantuan yang belum masuk).
 */
export class EnemyView {
  readonly view = new Container();
  readonly slot: number;
  readonly monsterId: string;
  /** Dipanggil saat musuh ditekan. */
  onTap: (() => void) | null = null;

  readonly #content: ContentIndex;
  readonly #body = new Container();
  readonly #border = new Graphics();
  readonly #hpFill = new Graphics();
  readonly #hpText;
  readonly #chips = new ChipRow(ENEMY_WIDTH - 24, 'center', 21);
  readonly #badge = new IntentBadge();
  readonly #live = new Container();
  readonly #ghostNote;
  readonly #look: Look;
  #targetable = false;
  #ghost = false;
  #pulse = 0;
  /** Pecahan HP yang sedang digambar; bergerak halus menuju HP sebenarnya. */
  #shownHp = 1;
  #targetHp = 1;
  /** Sentakan sesaat (0 sampai 1) saat terkena. */
  #hit = 0;
  #lunge = 0;
  #hovered = false;

  constructor(monster: MonsterDef, slot: number, content: ContentIndex) {
    this.#content = content;
    this.slot = slot;
    this.monsterId = monster.id;
    this.#look = monster.tier === 'normal' ? 'monster' : monster.tier;
    this.view.label = `enemy:${monster.id}`;
    const colors = CARD_COLORS[this.#look];

    const base = outline(new Graphics()).fill(colors.base);
    const band = new Graphics().rect(-HALF_W, -HALF_H, ENEMY_WIDTH, BAND_HEIGHT).fill(colors.band);
    const bandMask = outline(new Graphics()).fill(0xffffff);
    band.mask = bandMask;
    const kind = createLabel(KIND_LABELS[this.#look], { size: 24, bold: true, letterSpacing: 3 });
    kind.position.set(0, -HALF_H + BAND_HEIGHT / 2);

    const icon = drawIcon(this.#look, colors.icon, colors.base);
    icon.position.set(0, -48);
    icon.scale.set(1.35);

    const name = createLabel(monster.name, { size: 30, bold: true, wrapWidth: ENEMY_WIDTH - 30 });
    name.position.set(0, 38);

    const hpTrack = new Graphics()
      .roundRect(HP_BAR.x, HP_BAR.y, HP_BAR.width, HP_BAR.height, 8)
      .fill(COLORS.letterbox);
    this.#hpText = createLabel('', { size: 26, bold: true });
    this.#hpText.position.set(0, HP_BAR.y - 16);
    this.#chips.view.position.set(0, HP_BAR.y + 46);

    this.#ghostNote = createLabel('Menyusul di ronde 2', {
      size: 26,
      bold: true,
      color: COLORS.gold,
    });
    this.#ghostNote.position.set(0, 100);

    this.#live.addChild(hpTrack, this.#hpFill, this.#hpText, this.#chips.view);
    this.#body.addChild(
      base,
      bandMask,
      band,
      this.#border,
      kind,
      icon,
      name,
      this.#live,
      this.#ghostNote,
    );
    this.#badge.view.position.set(0, -HALF_H - BADGE_GAP - BADGE_HEIGHT / 2);
    this.view.addChild(this.#body, this.#badge.view);

    this.view.hitArea = new Rectangle(-HALF_W, -HALF_H, ENEMY_WIDTH, ENEMY_HEIGHT);
    this.view.interactiveChildren = false;
    this.view.eventMode = 'static';
    this.view.on('pointerover', () => {
      this.#hovered = true;
    });
    this.view.on('pointerout', () => {
      this.#hovered = false;
    });
    this.view.on('pointertap', () => this.onTap?.());
    this.#redrawBorder();
    this.setGhost(false);
  }

  /** Bayangan: bala bantuan yang belum masuk battle. */
  setGhost(ghost: boolean): void {
    this.#ghost = ghost;
    this.#live.visible = !ghost;
    this.#badge.view.visible = !ghost;
    this.#ghostNote.visible = ghost;
    this.#body.alpha = ghost ? 0.5 : 1;
    this.view.cursor = ghost ? 'default' : 'help';
    this.#redrawBorder();
  }

  get ghost(): boolean {
    return this.#ghost;
  }

  /** Samakan tampilan dengan model. */
  sync(enemy: ViewEnemy, hero: ViewHero): void {
    this.#targetHp = enemy.maxHp > 0 ? enemy.hp / enemy.maxHp : 0;
    this.#hpText.text = `HP ${enemy.hp} / ${enemy.maxHp}`;
    this.#chips.set([
      ...(enemy.shield > 0 ? [shieldChip(enemy.shield)] : []),
      ...enemy.statuses.map((status) => statusChip(this.#content, status)),
    ]);
    this.#badge.set(describeIntent(this.#content, hero, enemy));
  }

  /** Langsung tampilkan HP sebenarnya tanpa menunggu gerak halus. */
  snapHp(): void {
    this.#shownHp = this.#targetHp;
    this.#drawHp();
  }

  setTargetable(targetable: boolean): void {
    this.#targetable = targetable;
    this.view.cursor = targetable ? 'pointer' : this.#ghost ? 'default' : 'help';
    this.#redrawBorder();
  }

  /** Terkena serangan: bergetar sesaat. */
  hit(): void {
    this.#hit = 1;
  }

  /** Musuh menyerang: maju ke arah hero lalu kembali. */
  lunge(): void {
    this.#lunge = 1;
  }

  #redrawBorder(): void {
    const colors = CARD_COLORS[this.#look];
    this.#border.clear();
    if (this.#targetable) {
      outline(this.#border, -8).stroke({ color: COLORS.gold, width: 26, alpha: 0.4 });
      outline(this.#border).stroke({ color: COLORS.gold, width: 9 });
    } else {
      outline(this.#border).stroke({
        color: this.#look === 'monster' ? COLORS.textMuted : colors.icon,
        width: 4,
        alpha: this.#look === 'monster' ? 0.6 : 0.9,
      });
      if (this.#look !== 'monster') {
        outline(this.#border, 10).stroke({ color: colors.icon, width: 2, alpha: 0.8 });
      }
    }
  }

  #drawHp(): void {
    this.#hpFill.clear();
    const fraction = Math.max(0, Math.min(1, this.#shownHp));
    if (fraction > 0) {
      const width = HP_BAR.width * fraction;
      this.#hpFill
        .roundRect(HP_BAR.x, HP_BAR.y, width, HP_BAR.height, Math.min(8, width / 2))
        .fill(COLORS.danger);
    }
  }

  update(deltaMs: number): void {
    this.#badge.update(deltaMs);

    // HP bergerak halus menuju nilai sebenarnya.
    const gap = this.#targetHp - this.#shownHp;
    if (Math.abs(gap) > 0.001) {
      this.#shownHp += gap * Math.min(1, deltaMs / 110);
      this.#drawHp();
    } else if (gap !== 0) {
      this.#shownHp = this.#targetHp;
      this.#drawHp();
    }

    this.#hit = Math.max(0, this.#hit - deltaMs / 260);
    this.#lunge = Math.max(0, this.#lunge - deltaMs / 300);
    this.#pulse = this.#targetable ? this.#pulse + deltaMs / 300 : 0;

    const lift = this.#targetable && this.#hovered ? -10 : 0;
    const shake = Math.sin(this.#hit * Math.PI * 6) * 12 * this.#hit;
    const forward = Math.sin(this.#lunge * Math.PI) * 44;
    this.#body.position.set(shake, lift + forward);
    this.#badge.view.x = shake;
    const breathe = this.#targetable ? Math.sin(this.#pulse) * 0.015 : 0;
    this.#body.scale.set(1 + breathe + (this.#targetable && this.#hovered ? 0.04 : 0));
    // Tanda merah sesaat saat terkena.
    this.#body.tint = this.#hit > 0 ? 0xffb0a8 : 0xffffff;
  }
}
