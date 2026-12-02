import { Container, Graphics, Rectangle, type Text } from 'pixi.js';
import type { CardDef, ContentIndex } from '../../core';
import { destroyView } from '../destroy';
import { CARD_COLORS, COLORS } from '../theme';
import { createLabel } from '../ui';
import { type CardLook, describeCard } from './describe';
import { drawIcon, materialIcon } from './icons';

export const CARD_WIDTH = 220;
export const CARD_HEIGHT = 280;

/**
 * - `selectable`: bisa dipilih sekarang; ditandai bingkai emas dan berdenyut.
 * - `blocked`: di baris terdepan tetapi tidak terjangkau; diredupkan.
 * - `upcoming`: di baris belakang; terlihat tetapi belum bisa dipilih.
 */
export type CardMode = 'selectable' | 'blocked' | 'upcoming';

/**
 * Penanda selama kartu hero diseret.
 * - `valid`: kartu ini tujuan yang sah; bingkainya dipertebal dan bersinar.
 * - `target`: tujuan sah yang sedang ditunjuk; kartu terangkat, bingkainya terang.
 * - `rejected`: kartu di luar jangkauan yang sedang ditunjuk; bingkainya merah.
 * - `none`: tidak sedang ada seretan.
 */
export type DropHint = 'none' | 'valid' | 'target' | 'rejected';

const BAND_HEIGHT = 46;
/** Warna pita kartu monster yang akan dilewati cepat. */
const QUICK_WIN_BAND = 0x7fbf7a;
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
  readonly #band = new Graphics();
  readonly #kind: Text;
  readonly #kindText: string;
  readonly #bandColor: number;
  #quickWin = false;
  #passingDamage = 0;
  #passingTag: Container | null = null;
  readonly #border = new Graphics();
  #mode: CardMode = 'upcoming';
  #hint: DropHint = 'none';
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
    const band = this.#band;
    this.#bandColor = colors.band;
    this.#kindText = text.kindLabel;
    this.#drawBand(colors.band);
    const bandMask = traceOutline(new Graphics(), text.look, 0).fill(0xffffff);
    band.mask = bandMask;

    const kind = createLabel(text.kindLabel, { size: 24, bold: true, letterSpacing: 3 });
    kind.position.set(0, -HALF_H + BAND_HEIGHT / 2);
    this.#kind = kind;

    // Kartu bahan memakai gambar bahannya; kartu lain memakai ikon jenis kartu.
    let icon: Container;
    if (card.kind === 'material') {
      icon = materialIcon(card.materialId, 150);
    } else {
      icon = drawIcon(text.look, colors.icon, colors.base);
      icon.scale.set(0.95);
    }
    icon.position.set(0, -22);

    const name = createLabel(text.name, { size: 27, wrapWidth: CARD_WIDTH - 28 });
    name.position.set(0, 66);

    const value = createLabel(text.value, { size: 32, bold: true, color: colors.icon });
    value.position.set(0, 112);
    // Nilai yang panjang (misalnya `+1 Tanaman Obat`) dikecilkan supaya tetap di dalam kartu.
    const valueWidth = CARD_WIDTH - 24;
    if (value.width > valueWidth) value.scale.set(valueWidth / value.width);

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

  /**
   * Tandai kartu monster yang akan dilewati cepat (#21): pita jenis kartu menjadi
   * hijau bertuliskan LEWATI, jadi pemain tahu dari papan tanpa perlu membuka pratinjau.
   */
  setQuickWin(on: boolean): void {
    if (on === this.#quickWin) return;
    this.#quickWin = on;
    this.#drawBand(on ? QUICK_WIN_BAND : this.#bandColor);
    this.#kind.text = on ? 'LEWATI' : this.#kindText;
    this.#kind.style.fill = on ? COLORS.letterbox : COLORS.text;
  }

  get quickWin(): boolean {
    return this.#quickWin;
  }

  /**
   * Tandai kartu yang, kalau dipilih, membuat hero diserang monster yang dilewati:
   * pita merah di tepi bawah kartu dengan besar serangannya. 0 menghapus tanda.
   */
  setPassingDamage(amount: number): void {
    if (amount === this.#passingDamage) return;
    this.#passingDamage = amount;
    if (this.#passingTag) destroyView(this.#passingTag);
    this.#passingTag = null;
    if (amount <= 0) return;
    const tag = new Container();
    tag.label = 'passing';
    const label = createLabel(`Diserang ${amount}`, { size: 20, bold: true });
    const width = label.width + 28;
    const height = 32;
    const pill = new Graphics()
      .roundRect(-width / 2, -height / 2, width, height, height / 2)
      .fill(COLORS.danger)
      .stroke({ color: COLORS.letterbox, width: 3 });
    tag.addChild(pill, label);
    // Di bawah angka kartu, menggantung di tepi bawahnya, dan tetap di atas kartu hero.
    tag.position.set(0, HALF_H + 8);
    this.#body.addChild(tag);
    this.#passingTag = tag;
  }

  get passingDamage(): number {
    return this.#passingDamage;
  }

  #drawBand(color: number): void {
    this.#band.clear().rect(-HALF_W, -HALF_H, CARD_WIDTH, BAND_HEIGHT).fill(color);
  }

  /** Apakah titik di koordinat global (layar desain) jatuh di atas kartu ini. */
  containsGlobal(point: { readonly x: number; readonly y: number }): boolean {
    const local = this.view.toLocal(point);
    return Math.abs(local.x) <= HALF_W && Math.abs(local.y) <= HALF_H;
  }

  setMode(mode: CardMode): void {
    this.#mode = mode;
    // Penanda seretan hanya berlaku selama seretan; ganti mode berarti seretan sudah usai.
    this.#hint = 'none';
    const selectable = mode === 'selectable';
    // Kartu yang tak terjangkau tetap menerima tekanan supaya pemain diberi tahu alasannya.
    this.view.eventMode = mode === 'upcoming' ? 'none' : 'static';
    this.view.cursor = selectable ? 'pointer' : mode === 'blocked' ? 'not-allowed' : 'default';
    if (!selectable) this.#hovered = false;
    this.#redraw();
  }

  setDropHint(hint: DropHint): void {
    if (hint === this.#hint) return;
    this.#hint = hint;
    this.#redraw();
  }

  #redraw(): void {
    const mode = this.#mode;
    const selectable = mode === 'selectable';
    const rejected = this.#hint === 'rejected';
    // Kartu tak terjangkau digelapkan, bukan dibuat tembus pandang, supaya latar tidak menembus.
    this.#body.tint = mode === 'blocked' ? (rejected ? 0x9a9a9a : 0x5c5c5c) : 0xffffff;

    this.#border.clear();
    if (selectable) {
      const target = this.#hint === 'target';
      const valid = this.#hint === 'valid' || target;
      traceOutline(this.#border, this.#look, valid ? -9 : -5).stroke({
        color: COLORS.gold,
        width: valid ? 26 : 16,
        alpha: target ? 0.55 : valid ? 0.4 : 0.3,
      });
      traceOutline(this.#border, this.#look, 0).stroke({
        color: target ? COLORS.text : COLORS.gold,
        width: valid ? 10 : 7,
      });
    } else if (rejected) {
      traceOutline(this.#border, this.#look, 0).stroke({ color: COLORS.danger, width: 9 });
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
    const raised = this.#mode === 'selectable' && (this.#hovered || this.#hint === 'target');
    const target = raised ? 1 : 0;
    this.#lift += (target - this.#lift) * Math.min(1, deltaMs / 70);
    this.#pulse = this.#mode === 'selectable' ? this.#pulse + deltaMs / 420 : 0;
    const breathe = this.#mode === 'selectable' ? Math.sin(this.#pulse) * 0.012 : 0;
    this.#body.y = -16 * this.#lift;
    this.#body.scale.set(1 + 0.05 * this.#lift + breathe);
  }
}
