import { Container, Graphics, Rectangle, Sprite, type Text } from 'pixi.js';
import type { CardDef, ContentIndex } from '../../core';
import { texture } from '../assets';
import { destroyView } from '../destroy';
import { CARD_COLORS, COLORS } from '../theme';
import { createLabel } from '../ui';
import { describeCard } from './describe';
import { drawIcon, materialIcon } from './icons';

/**
 * Ukuran kartu papan, sama di semua baris dan sama dengan kartu hero, supaya
 * tiga baris papan dan kartu hero muat setinggi layar. Perbandingan sisinya
 * mengikuti gambar bingkai kartu (400 x 561 piksel).
 */
export const CARD_WIDTH = 180;
export const CARD_HEIGHT = 252;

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

/** Warna penanda kartu monster yang akan dilewati cepat. */
const QUICK_WIN_BAND = 0x7fbf7a;
const HALF_W = CARD_WIDTH / 2;
const HALF_H = CARD_HEIGHT / 2;
/** Jari-jari sudut bingkai kartu. */
const CORNER = 7;

/**
 * Gambar bingkai kartu, dan warna perkamennya: untuk detail di dalam ikon
 * gambaran kode (mata, tanda tambah) dan tepi tulisan di atas lanskap bingkai.
 */
interface CardFrame {
  readonly alias: string;
  readonly parchment: number;
}

/** Monster, elite, dan boss memakai bingkai merah; hero bingkai biru keperakan; kartu lain bingkai krem-biru. */
export const CARD_FRAMES = {
  monster: { alias: 'ui/bingkai-kartu-monster-v2', parchment: 0xfbe2cb },
  hero: { alias: 'ui/bingkai-kartu-hero', parchment: 0xf1e6e4 },
  card: { alias: 'ui/bingkai-kartu-v2', parchment: 0xfae5ce },
} as const satisfies Record<string, CardFrame>;

/**
 * Letak bagian bingkai, sama di ketiga gambar bingkai (diukur dari gambarnya,
 * 400 x 561): titik tengah tiap bagian dalam piksel desain dari tengah kartu.
 * Bagian atas bingkai dibiarkan polos. Kalau gambarnya diganti dengan tata letak
 * lain, ukur ulang.
 */
export const CARD_LAYOUT = {
  /** Bidang gambar: titik tengah ikon dan sisi terpanjangnya. */
  artY: -45,
  artSize: 98,
  /** Nilai kartu, di bawah ikon dalam bidang gambar, di atas lanskap bingkai. */
  valueY: 25,
  /** Pita kecil di bawah bidang gambar: jenis kartu. */
  kindY: 56,
  /** Bidang bawah yang lebar, di atas medali: nama kartu. */
  nameY: 83,
  /** Lebar tulisan paling lebar di kartu; yang lebih panjang dikecilkan. */
  textWidth: 150,
} as const;

/** Warna tulisan di atas perkamen bingkai. */
export const CARD_INK = 0x4a2e14;

function traceOutline(g: Graphics, inset: number): Graphics {
  return g.roundRect(
    -HALF_W + inset,
    -HALF_H + inset,
    CARD_WIDTH - inset * 2,
    CARD_HEIGHT - inset * 2,
    CORNER - inset / 2,
  );
}

/** Kecilkan teks secukupnya supaya tidak lebih lebar dari `maxWidth`. */
export function fitWidth(label: Text, maxWidth: number): void {
  if (label.width > maxWidth) label.scale.set(maxWidth / label.width);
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

  readonly #body = new Container();
  /** Alas hijau di belakang tulisan jenis, hanya saat kartu ditandai LEWATI. */
  readonly #kindPill = new Graphics();
  readonly #kind: Text;
  readonly #kindText: string;
  readonly #kindColor: number;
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
    const colors = CARD_COLORS[text.look];
    const monster = text.look === 'monster' || text.look === 'elite' || text.look === 'boss';
    const look = monster ? CARD_FRAMES.monster : CARD_FRAMES.card;
    const layout = CARD_LAYOUT;

    const frame = new Sprite(texture(look.alias));
    frame.anchor.set(0.5);
    frame.setSize(CARD_WIDTH, CARD_HEIGHT);

    // Jenis kartu berwarna per jenis, jadi elite dan boss tetap terbedakan dari monster biasa.
    this.#kindText = text.kindLabel;
    this.#kindColor = colors.band;
    const kind = createLabel(text.kindLabel, {
      size: 14,
      bold: true,
      letterSpacing: 1.5,
      color: this.#kindColor,
    });
    kind.position.set(0, layout.kindY);
    this.#kind = kind;

    // Kartu bahan memakai gambar bahannya; kartu lain memakai ikon jenis kartu.
    let icon: Container;
    if (card.kind === 'material') {
      icon = materialIcon(card.materialId, layout.artSize);
    } else {
      // Ditengahkan menurut bentuknya, supaya bintang elite dan mahkota boss tidak keluar dari bidang gambar.
      icon = drawIcon(text.look, colors.band, look.parchment);
      const bounds = icon.getLocalBounds();
      icon.pivot.set(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
      icon.scale.set(layout.artSize / Math.max(bounds.width, bounds.height));
    }
    icon.position.set(0, layout.artY);

    // Nilai yang panjang (misalnya `+1 Tanaman Obat`) dikecilkan supaya tetap di dalam kartu.
    // Tepi sewarna perkamen menjaganya terbaca di atas lanskap bingkai atau gambar kartu.
    const value = createLabel(text.value, {
      size: 20,
      bold: true,
      color: colors.band,
    });
    value.style.stroke = { color: look.parchment, width: 5, join: 'round' };
    fitWidth(value, layout.textWidth);
    value.position.set(0, layout.valueY);

    const name = createLabel(text.name, { size: 24, bold: true, color: CARD_INK });
    fitWidth(name, layout.textWidth);
    name.position.set(0, layout.nameY);

    this.#body.addChild(frame, this.#kindPill, kind, icon, name, value, this.#border);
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
   * Tandai kartu monster yang akan dilewati cepat (#21): tulisan jenis kartu menjadi
   * LEWATI di atas alas hijau, jadi pemain tahu dari papan tanpa perlu membuka pratinjau.
   */
  setQuickWin(on: boolean): void {
    if (on === this.#quickWin) return;
    this.#quickWin = on;
    this.#kind.text = on ? 'LEWATI' : this.#kindText;
    this.#kind.style.fill = on ? COLORS.letterbox : this.#kindColor;
    this.#kindPill.clear();
    if (on) {
      const width = this.#kind.width + 18;
      const y = CARD_LAYOUT.kindY;
      this.#kindPill.roundRect(-width / 2, y - 8, width, 16, 8).fill(QUICK_WIN_BAND);
    }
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
    // Menempel di tepi bawah kartu, tanpa sampai ke kartu hero di bawahnya (yang digambar di atas kartu papan).
    tag.position.set(0, HALF_H - 2);
    this.#body.addChild(tag);
    this.#passingTag = tag;
  }

  get passingDamage(): number {
    return this.#passingDamage;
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

    // Tanpa penanda, bingkai gambar kartu sudah cukup.
    this.#border.clear();
    if (selectable) {
      const target = this.#hint === 'target';
      const valid = this.#hint === 'valid' || target;
      traceOutline(this.#border, valid ? -9 : -5).stroke({
        color: COLORS.gold,
        width: valid ? 26 : 16,
        alpha: target ? 0.55 : valid ? 0.4 : 0.3,
      });
      traceOutline(this.#border, 0).stroke({
        color: target ? COLORS.text : COLORS.gold,
        width: valid ? 10 : 7,
      });
    } else if (rejected) {
      traceOutline(this.#border, 0).stroke({ color: COLORS.danger, width: 9 });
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
