import { Container, FillGradient, Graphics, Sprite, type Text } from 'pixi.js';
import { actAt, type ContentIndex, type GameState, type RegionDef } from '../../core';
import type { Animator } from '../animator';
import { texture } from '../assets';
import { destroyView } from '../destroy';
import { DESIGN_HEIGHT } from '../layout';
import { PortraitView } from '../portrait';
import { CARD_COLORS, COLORS, REGION_EMBLEMS } from '../theme';
import { BarView, createButton, createLabel } from '../ui';
import { type FeedbackTone, xpProgress } from './describe';
import { drawIcon, materialIcon } from './icons';

const LEFT = 150;
const PANEL_WIDTH = 450;
/** Kolom angka hero di kanan potret. */
const STATS_X = LEFT + 210;
const PORTRAIT = { x: LEFT + 92, y: 400, radius: 74 };
const PROGRESS_BAR = { x: LEFT, y: 198, width: PANEL_WIDTH - 60, height: 28 };
const HP_BAR = { x: STATS_X, y: 376, width: LEFT + PANEL_WIDTH - STATS_X, height: 30 };
const XP_BAR = { x: LEFT, y: 574, width: PANEL_WIDTH - 30, height: 26 };
/** Baris bahan yang dibawa (#69), di atas tombol tas: ikon dan jumlahnya per bahan. */
const MATERIALS_ROW = { y: 846, cell: 64, icon: 40 };
/** Lebar bayangan di belakang HUD; memudar ke kanan sampai hilang. */
const SHADE_WIDTH = 800;

const TONE_COLORS: Record<FeedbackTone, number> = {
  bad: COLORS.danger,
  good: COLORS.success,
  neutral: COLORS.text,
};

export type HudStat = 'hp' | 'shield' | 'coins';

/**
 * Panel kiri: nama wilayah, babak dan kemajuan menuju kartu penutup, hero (nama,
 * level, HP, Perisai, koin, XP), catatan, bahan yang dibawa, tombol tas, dan seed.
 */
export class Hud {
  readonly view = new Container();

  readonly #content: ContentIndex;
  readonly #region: RegionDef;
  /** Wilayah ini ditutup boss; kalau tidak, penutupnya kartu cerita. */
  readonly #endsWithBoss: boolean;
  readonly #nameText: Text;
  readonly #portrait = new PortraitView(PORTRAIT.radius);
  readonly #bagButton: Container;
  readonly #progressText: Text;
  readonly #progressBar = new BarView(PROGRESS_BAR.width, PROGRESS_BAR.height, COLORS.gold);
  readonly #hpText: Text;
  readonly #hpBar = new BarView(HP_BAR.width, HP_BAR.height, COLORS.danger);
  readonly #shieldText: Text;
  readonly #coinsText: Text;
  readonly #xpText: Text;
  readonly #xpBar = new BarView(XP_BAR.width, XP_BAR.height, COLORS.success);
  readonly #log: Text;
  readonly #materials = new Container();
  /** Isi baris bahan yang sedang tergambar, supaya baris hanya digambar ulang saat berubah. */
  #materialsKey = '';

  constructor(
    content: ContentIndex,
    regionDef: RegionDef,
    seed: string,
    handlers: { onBag: () => void },
  ) {
    this.#content = content;
    this.#region = regionDef;
    this.#endsWithBoss =
      regionDef.finalCardId !== undefined && content.card(regionDef.finalCardId).kind === 'monster';

    // Bayangan gelap yang memudar ke kanan, bukan kotak, supaya gambar latar tetap menyatu
    // sementara tulisan tetap terbaca di atas bagian latar yang terang.
    const shade = new Graphics().rect(0, 0, SHADE_WIDTH, DESIGN_HEIGHT).fill(
      new FillGradient({
        type: 'linear',
        start: { x: 0, y: 0 },
        end: { x: 1, y: 0 },
        colorStops: [
          { offset: 0, color: 'rgba(13, 10, 18, 0.72)' },
          { offset: 0.6, color: 'rgba(13, 10, 18, 0.5)' },
          { offset: 1, color: 'rgba(13, 10, 18, 0)' },
        ],
        textureSpace: 'local',
      }),
    );

    const emblem = createEmblem(REGION_EMBLEMS[regionDef.id] ?? 'ui/lambang');
    emblem.position.set(LEFT + 40, 128);
    const region = createLabel(regionDef.name, {
      size: 56,
      bold: true,
      color: COLORS.gold,
      align: 'left',
    });
    region.position.set(LEFT + 100, 112);
    fitWidth(region, PANEL_WIDTH - 100);

    this.#progressText = createLabel('', { size: 28, align: 'left' });
    this.#progressText.position.set(LEFT + 100, 162);

    const { x: px, y: py, width: pw, height: ph } = PROGRESS_BAR;
    this.#progressBar.view.position.set(px, py);
    // Tanda kartu penutup di ujung batang kemajuan: boss, atau cerita penutup. Wilayah tanpa penutup tanpa tanda.
    const finalLook = this.#endsWithBoss ? 'boss' : 'event';
    const bossMark = drawIcon(finalLook, CARD_COLORS[finalLook].icon, COLORS.letterbox);
    bossMark.scale.set(0.34);
    bossMark.position.set(px + pw + 34, py + ph / 2 - 2);
    bossMark.visible = regionDef.finalCardId !== undefined;

    const star = new Graphics()
      .poly([0, -13, 4, -4, 13, 0, 4, 4, 0, 13, -4, 4, -13, 0, -4, -4])
      .fill(COLORS.gold);
    star.position.set(LEFT + 12, 284);
    this.#nameText = createLabel('', { size: 36, bold: true, color: COLORS.gold, align: 'left' });
    this.#nameText.position.set(LEFT + 34, 282);
    this.#portrait.view.position.set(PORTRAIT.x, PORTRAIT.y);

    this.#hpText = createLabel('', { size: 34, bold: true, align: 'left' });
    this.#hpText.position.set(HP_BAR.x, HP_BAR.y - 26);
    this.#hpBar.view.position.set(HP_BAR.x, HP_BAR.y);

    const shieldIcon = drawIcon('shield', CARD_COLORS.shield.icon, COLORS.letterbox);
    shieldIcon.scale.set(0.36);
    shieldIcon.position.set(STATS_X + 18, 444);
    this.#shieldText = createLabel('', { size: 32, align: 'left' });
    this.#shieldText.position.set(STATS_X + 46, 444);

    const coinIcon = new Sprite(texture('ikon/koin'));
    coinIcon.anchor.set(0.5);
    coinIcon.setSize(34, 34);
    coinIcon.position.set(STATS_X + 18, 496);
    this.#coinsText = createLabel('', { size: 32, align: 'left' });
    this.#coinsText.position.set(STATS_X + 46, 496);

    this.#xpText = createLabel('', { size: 32, bold: true, align: 'left' });
    this.#xpText.position.set(LEFT, 546);
    this.#xpBar.view.position.set(XP_BAR.x, XP_BAR.y);

    this.#log = createLabel(
      'Seret kartu hero ke kartu di baris terdepan, atau ketuk kartunya. Pilih di kolom hero atau di sebelahnya.',
      {
        size: 30,
        italic: true,
        align: 'left',
        wrapWidth: PANEL_WIDTH,
      },
    );
    this.#log.anchor.set(0, 0);
    this.#log.position.set(LEFT, 630);
    this.#materials.position.set(LEFT, MATERIALS_ROW.y);
    this.#materials.label = 'hud-materials';

    this.#bagButton = createButton('Tas dan perlengkapan', handlers.onBag, {
      width: PANEL_WIDTH + 10,
      height: 92,
      size: 36,
    });
    this.#bagButton.position.set(LEFT + PANEL_WIDTH / 2, 924);
    this.#bagButton.label = 'bag-button';

    const seedLabel = createLabel(`Seed: ${seed}`, {
      size: 26,
      color: COLORS.textMuted,
      align: 'left',
    });
    seedLabel.position.set(LEFT, 1016);

    this.view.addChild(
      shade,
      emblem,
      region,
      this.#progressText,
      this.#progressBar.view,
      bossMark,
      star,
      this.#nameText,
      this.#portrait.view,
      this.#hpText,
      this.#hpBar.view,
      shieldIcon,
      this.#shieldText,
      coinIcon,
      this.#coinsText,
      this.#xpText,
      this.#xpBar.view,
      this.#log,
      this.#materials,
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
    this.#progressBar.set(state.depth / length);

    const { hp, maxHp, shield, coins, xp, level, name, portrait } = state.hero;
    this.#nameText.text = `${name}  ·  Lv ${level}`;
    fitWidth(this.#nameText, PANEL_WIDTH - 34);
    this.#portrait.set(portrait);
    this.#hpText.text = `HP ${hp} / ${maxHp}`;
    this.#hpBar.set(hp / maxHp);
    this.#shieldText.text = `Perisai ${shield}`;
    this.#coinsText.text = `Koin ${coins}`;
    this.#drawXp(xp, level);
    this.#drawMaterials(state.hero.materials);
  }

  /** Bahan yang dibawa, urut seperti di data; bahan yang belum didapat tidak ditampilkan. */
  #drawMaterials(carried: Readonly<Record<string, number>>): void {
    const shown = this.#content.db.materials.flatMap((material) => {
      const count = carried[material.id] ?? 0;
      return count > 0 ? [{ id: material.id, count }] : [];
    });
    const key = JSON.stringify(shown);
    if (key === this.#materialsKey) return;
    this.#materialsKey = key;
    for (const child of this.#materials.removeChildren()) destroyView(child);
    shown.forEach(({ id, count }, index) => {
      const x = index * MATERIALS_ROW.cell;
      const icon = materialIcon(id, MATERIALS_ROW.icon);
      icon.position.set(x + MATERIALS_ROW.icon / 2, 0);
      const label = createLabel(String(count), { size: 28, bold: true, align: 'left' });
      label.position.set(x + MATERIALS_ROW.icon + 2, 2);
      this.#materials.addChild(icon, label);
    });
  }

  /** Batang XP menuju level berikutnya; di level tertinggi batangnya penuh. */
  #drawXp(xp: number, level: number): void {
    const progress = xpProgress(xp, level, this.#content.db.progression.xpToLevel);
    this.#xpText.text = progress.text;
    this.#xpBar.set(progress.fraction);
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

/** Kecilkan teks (titik acuan di kiri) secukupnya supaya lebarnya tidak melewati `maxWidth`. */
function fitWidth(text: Text, maxWidth: number): void {
  text.scale.set(1);
  if (text.width > maxWidth) text.scale.set(maxWidth / text.width);
}

/** Lambang wilayah: ikon di dalam bingkai bulat bercincin emas. Titik acuan di tengah. */
function createEmblem(iconAlias: string): Container {
  const emblem = new Container();
  const frame = new Sprite(texture('ui/bingkai-bulat'));
  frame.anchor.set(0.5);
  frame.setSize(88, 88);
  const icon = new Sprite(texture(iconAlias));
  icon.anchor.set(0.5);
  // Ikon dimuatkan ke bagian dalam bingkai, tanpa mengubah perbandingan sisinya.
  icon.scale.set(54 / Math.max(icon.texture.width, icon.texture.height));
  emblem.addChild(frame, icon);
  return emblem;
}
