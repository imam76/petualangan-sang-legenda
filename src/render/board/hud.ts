import { Container, Graphics, type Text } from 'pixi.js';
import type { GameState } from '../../core';
import type { Animator } from '../animator';
import { CARD_COLORS, COLORS } from '../theme';
import { createLabel } from '../ui';
import type { FeedbackTone } from './describe';
import { drawHeroToken, drawIcon } from './icons';

const LEFT = 70;
const PANEL_WIDTH = 420;
const HP_BAR = { x: LEFT + 150, y: 330, width: PANEL_WIDTH - 150, height: 34 };
const PROGRESS_BAR = { x: LEFT, y: 196, width: PANEL_WIDTH, height: 16 };

const TONE_COLORS: Record<FeedbackTone, number> = {
  bad: COLORS.danger,
  good: COLORS.success,
  neutral: COLORS.textMuted,
};

export type HudStat = 'hp' | 'shield' | 'coins';

/** Panel kiri: nama wilayah, kemajuan menuju boss, HP, Perisai, koin, catatan, dan seed. */
export class Hud {
  readonly view = new Container();

  readonly #regionLength: number;
  readonly #progressText: Text;
  readonly #progressFill = new Graphics();
  readonly #hpText: Text;
  readonly #hpFill = new Graphics();
  readonly #shieldText: Text;
  readonly #coinsText: Text;
  readonly #xpText: Text;
  readonly #log: Text;

  constructor(regionName: string, regionLength: number, seed: string) {
    this.#regionLength = regionLength;

    const region = createLabel(regionName, {
      size: 56,
      bold: true,
      color: COLORS.gold,
      align: 'left',
    });
    region.position.set(LEFT, 90);

    this.#progressText = createLabel('', { size: 30, color: COLORS.textMuted, align: 'left' });
    this.#progressText.position.set(LEFT, 154);

    const { x: px, y: py, width: pw, height: ph } = PROGRESS_BAR;
    const progressTrack = new Graphics().roundRect(px, py, pw, ph, ph / 2).fill(COLORS.panel);
    // Tanda boss di ujung batang kemajuan.
    const bossMark = drawIcon('boss', CARD_COLORS.boss.icon, COLORS.letterbox);
    bossMark.scale.set(0.34);
    bossMark.position.set(px + pw + 34, py + 2);

    const portrait = new Graphics()
      .circle(LEFT + 60, 386, 62)
      .fill(COLORS.panel)
      .stroke({
        color: COLORS.gold,
        width: 4,
      });
    const figure = drawHeroToken(COLORS.gold, COLORS.panel);
    figure.position.set(LEFT + 60, 382);
    figure.scale.set(0.95);

    const hpTrack = new Graphics()
      .roundRect(HP_BAR.x, HP_BAR.y, HP_BAR.width, HP_BAR.height, 10)
      .fill(COLORS.panel);
    this.#hpText = createLabel('', { size: 34, bold: true, align: 'left' });
    this.#hpText.position.set(HP_BAR.x, HP_BAR.y - 30);

    const shieldIcon = drawIcon('shield', CARD_COLORS.shield.icon, COLORS.letterbox);
    shieldIcon.scale.set(0.36);
    shieldIcon.position.set(HP_BAR.x + 18, 412);
    this.#shieldText = createLabel('', { size: 32, align: 'left' });
    this.#shieldText.position.set(HP_BAR.x + 46, 412);

    const coinIcon = drawIcon('coin', CARD_COLORS.coin.icon, COLORS.letterbox);
    coinIcon.scale.set(0.38);
    coinIcon.position.set(HP_BAR.x + 18, 466);
    this.#coinsText = createLabel('', { size: 32, align: 'left' });
    this.#coinsText.position.set(HP_BAR.x + 46, 466);

    this.#xpText = createLabel('', { size: 30, align: 'left', color: COLORS.textMuted });
    this.#xpText.position.set(HP_BAR.x + 46, 518);

    this.#log = createLabel(
      'Seret kartu hero ke kartu di baris terdepan, atau ketuk kartunya. Pilih di kolom hero atau di sebelahnya.',
      {
        size: 30,
        color: COLORS.textMuted,
        align: 'left',
        wrapWidth: PANEL_WIDTH,
      },
    );
    this.#log.anchor.set(0, 0);
    this.#log.position.set(LEFT, 578);

    const seedLabel = createLabel(`Seed: ${seed}`, {
      size: 26,
      color: COLORS.textMuted,
      align: 'left',
    });
    seedLabel.position.set(LEFT, 1020);

    this.view.addChild(
      region,
      this.#progressText,
      progressTrack,
      this.#progressFill,
      bossMark,
      portrait,
      figure,
      hpTrack,
      this.#hpFill,
      this.#hpText,
      shieldIcon,
      this.#shieldText,
      coinIcon,
      this.#coinsText,
      this.#xpText,
      this.#log,
      seedLabel,
    );
  }

  /** Samakan semua angka dengan state. */
  sync(state: GameState): void {
    const atBoss = state.depth >= this.#regionLength;
    this.#progressText.text = atBoss
      ? 'Boss menanti'
      : `Baris ${state.depth + 1} dari ${this.#regionLength}`;
    const { x: px, y: py, width: pw, height: ph } = PROGRESS_BAR;
    const progress = Math.min(1, state.depth / this.#regionLength);
    this.#progressFill.clear();
    if (progress > 0) {
      this.#progressFill
        .roundRect(px, py, Math.max(ph, pw * progress), ph, ph / 2)
        .fill(COLORS.gold);
    }

    const { hp, maxHp, shield, coins, xp } = state.hero;
    this.#hpText.text = `HP ${hp} / ${maxHp}`;
    this.#hpFill.clear();
    if (hp > 0) {
      // Lebar batang sebanding persis dengan HP; sudutnya menyesuaikan saat batang sangat pendek.
      const width = HP_BAR.width * (hp / maxHp);
      this.#hpFill
        .roundRect(HP_BAR.x, HP_BAR.y, width, HP_BAR.height, Math.min(10, width / 2))
        .fill(COLORS.danger);
    }
    this.#shieldText.text = `Perisai ${shield}`;
    this.#coinsText.text = `Koin ${coins}`;
    this.#xpText.text = `XP ${xp}`;
  }

  setLog(text: string, tone: FeedbackTone): void {
    this.#log.text = text;
    this.#log.style.fill = TONE_COLORS[tone];
  }

  /** Beri penekanan singkat pada angka yang baru berubah. */
  bump(stat: HudStat, animator: Animator): void {
    const target = { hp: this.#hpText, shield: this.#shieldText, coins: this.#coinsText }[stat];
    void animator.run(
      320,
      (progress) => target.scale.set(1 + 0.22 * Math.sin(Math.PI * progress)),
      (t) => t,
    );
  }
}
