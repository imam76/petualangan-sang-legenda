import { Container, Graphics, type Text } from 'pixi.js';
import { actAt, type ContentIndex, type GameState, type RegionDef } from '../../core';
import type { Animator } from '../animator';
import { PortraitView } from '../portrait';
import { CARD_COLORS, COLORS } from '../theme';
import { createButton, createLabel } from '../ui';
import type { FeedbackTone } from './describe';
import { drawIcon } from './icons';

const LEFT = 70;
const PANEL_WIDTH = 420;
const HP_BAR = { x: LEFT + 150, y: 330, width: PANEL_WIDTH - 150, height: 34 };
const PROGRESS_BAR = { x: LEFT, y: 196, width: PANEL_WIDTH, height: 16 };
const XP_BAR = { x: LEFT, y: 552, width: PANEL_WIDTH, height: 12 };

const TONE_COLORS: Record<FeedbackTone, number> = {
  bad: COLORS.danger,
  good: COLORS.success,
  neutral: COLORS.textMuted,
};

export type HudStat = 'hp' | 'shield' | 'coins';

/**
 * Panel kiri: nama wilayah, babak dan kemajuan menuju kartu penutup, hero (nama,
 * level, HP, Perisai, koin, XP), catatan, tombol tas, dan seed.
 */
export class Hud {
  readonly view = new Container();

  readonly #content: ContentIndex;
  readonly #region: RegionDef;
  /** Wilayah ini ditutup boss; kalau tidak, penutupnya kartu cerita. */
  readonly #endsWithBoss: boolean;
  readonly #nameText: Text;
  readonly #portrait = new PortraitView(62);
  readonly #xpFill = new Graphics();
  readonly #bagButton: Container;
  readonly #progressText: Text;
  readonly #progressFill = new Graphics();
  readonly #hpText: Text;
  readonly #hpFill = new Graphics();
  readonly #shieldText: Text;
  readonly #coinsText: Text;
  readonly #xpText: Text;
  readonly #log: Text;

  constructor(
    content: ContentIndex,
    regionDef: RegionDef,
    seed: string,
    handlers: { onBag: () => void },
  ) {
    this.#content = content;
    this.#region = regionDef;
    this.#endsWithBoss = content.card(regionDef.finalCardId).kind === 'monster';

    const region = createLabel(regionDef.name, {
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
    // Tanda kartu penutup di ujung batang kemajuan: boss, atau cerita penutup.
    const finalLook = this.#endsWithBoss ? 'boss' : 'event';
    const bossMark = drawIcon(finalLook, CARD_COLORS[finalLook].icon, COLORS.letterbox);
    bossMark.scale.set(0.34);
    bossMark.position.set(px + pw + 34, py + 2);

    this.#nameText = createLabel('', { size: 38, bold: true, align: 'left' });
    this.#nameText.position.set(LEFT, 258);
    this.#portrait.view.position.set(LEFT + 60, 386);
    const portraitFrame = new Graphics()
      .circle(LEFT + 60, 386, 62)
      .stroke({ color: COLORS.gold, width: 4 });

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

    this.#xpText = createLabel('', { size: 28, align: 'left', color: COLORS.textMuted });
    this.#xpText.position.set(LEFT, 522);
    const xpTrack = new Graphics()
      .roundRect(XP_BAR.x, XP_BAR.y, XP_BAR.width, XP_BAR.height, XP_BAR.height / 2)
      .fill(COLORS.panel);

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
    this.#log.position.set(LEFT, 596);

    this.#bagButton = createButton('Tas dan perlengkapan', handlers.onBag, {
      width: PANEL_WIDTH,
      height: 80,
      size: 34,
    });
    this.#bagButton.position.set(LEFT + PANEL_WIDTH / 2, 950);
    this.#bagButton.label = 'bag-button';

    const seedLabel = createLabel(`Seed: ${seed}`, {
      size: 26,
      color: COLORS.textMuted,
      align: 'left',
    });
    seedLabel.position.set(LEFT, 1020);

    // Alas gelap tipis supaya tulisan tetap terbaca di atas gambar latar yang terang.
    const backing = new Graphics()
      .roundRect(LEFT - 40, 40, PANEL_WIDTH + 120, 1030, 32)
      .fill({ color: COLORS.letterbox, alpha: 0.6 });

    this.view.addChild(
      backing,
      region,
      this.#progressText,
      progressTrack,
      this.#progressFill,
      bossMark,
      this.#nameText,
      this.#portrait.view,
      portraitFrame,
      hpTrack,
      this.#hpFill,
      this.#hpText,
      shieldIcon,
      this.#shieldText,
      coinIcon,
      this.#coinsText,
      this.#xpText,
      xpTrack,
      this.#xpFill,
      this.#log,
      this.#bagButton,
      seedLabel,
    );
  }

  /** Samakan semua angka dengan state. */
  sync(state: GameState): void {
    const length = this.#region.length;
    const atEnd = state.depth >= length;
    const act = actAt(this.#region, state.depth);
    const where = atEnd
      ? this.#endsWithBoss
        ? 'Boss menanti'
        : 'Ujung perjalanan'
      : `Baris ${state.depth + 1} dari ${length}`;
    this.#progressText.text = act ? `${where}  ·  ${act.name}` : where;
    const { x: px, y: py, width: pw, height: ph } = PROGRESS_BAR;
    const progress = Math.min(1, state.depth / length);
    this.#progressFill.clear();
    if (progress > 0) {
      this.#progressFill
        .roundRect(px, py, Math.max(ph, pw * progress), ph, ph / 2)
        .fill(COLORS.gold);
    }

    const { hp, maxHp, shield, coins, xp, level, name, portrait } = state.hero;
    this.#nameText.text = `${name}  ·  Lv ${level}`;
    this.#nameText.scale.set(1);
    if (this.#nameText.width > PANEL_WIDTH) {
      this.#nameText.scale.set(PANEL_WIDTH / this.#nameText.width);
    }
    this.#portrait.set(portrait);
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
    this.#drawXp(xp, level);
  }

  /** Batang XP menuju level berikutnya; di level tertinggi batangnya penuh. */
  #drawXp(xp: number, level: number): void {
    const { xpToLevel } = this.#content.db.progression;
    const next = xpToLevel[level - 1];
    const previous = level >= 2 ? (xpToLevel[level - 2] ?? 0) : 0;
    this.#xpFill.clear();
    let fraction = 1;
    if (next === undefined) {
      this.#xpText.text = `XP ${xp} (level tertinggi)`;
    } else {
      this.#xpText.text = `XP ${xp} / ${next}`;
      fraction = Math.max(0, Math.min(1, (xp - previous) / (next - previous)));
    }
    if (fraction > 0) {
      this.#xpFill
        .roundRect(
          XP_BAR.x,
          XP_BAR.y,
          Math.max(XP_BAR.height, XP_BAR.width * fraction),
          XP_BAR.height,
          XP_BAR.height / 2,
        )
        .fill(COLORS.success);
    }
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
