import { Container, Graphics } from 'pixi.js';
import type { ContentIndex, ItemDef, ItemKind } from '../../core';
import { DESIGN_HEIGHT, DESIGN_WIDTH } from '../layout';
import { COLORS, CURSE_COLOR, RARITY_COLORS } from '../theme';
import { createButton, createLabel } from '../ui';

/** Perangkat bersama untuk panel-panel yang menutupi papan: modal, baris item, dan keterangan item. */

export interface Modal {
  readonly view: Container;
  /** Tempat isi panel; titik (0, 0) di pojok kiri atas panel. */
  readonly body: Container;
  readonly width: number;
  readonly height: number;
}

/**
 * Panel di tengah layar dengan latar yang meredupkan papan. Ketukan di luar
 * panel diserap supaya tidak menembus ke papan; `onDismiss` (kalau ada) dipanggil.
 * Tanpa `framed`, bingkainya tidak digambar dan isinya menata kotak-kotaknya sendiri.
 */
export function createModal(
  width: number,
  height: number,
  label: string,
  onDismiss?: () => void,
  { framed = true }: { framed?: boolean } = {},
): Modal {
  const view = new Container();
  view.label = label;
  const dim = new Graphics()
    .rect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT)
    .fill({ color: 0x07040a, alpha: 0.82 });
  dim.eventMode = 'static';
  if (onDismiss) dim.on('pointertap', onDismiss);

  const left = (DESIGN_WIDTH - width) / 2;
  const top = (DESIGN_HEIGHT - height) / 2;
  const frame = new Graphics();
  if (framed) {
    frame
      .roundRect(left, top, width, height, 30)
      .fill(COLORS.panel)
      .stroke({ color: COLORS.gold, width: 5 });
    frame.eventMode = 'static';
  }

  const body = new Container();
  body.position.set(left, top);
  view.addChild(dim, frame, body);
  return { view, body, width, height };
}

export const ITEM_KIND_LABELS: Record<ItemKind, string> = {
  consumable: 'Habis pakai',
  relic: 'Jimat',
  weapon: 'Senjata',
  shield: 'Tameng',
  helmet: 'Helm',
  armor: 'Zirah',
  boots: 'Sepatu',
  accessory: 'Aksesori',
};

/** Warna nama item: ungu untuk terkutuk, selain itu menurut kelangkaan. */
export function itemColor(item: ItemDef): number {
  return item.cursed === true ? CURSE_COLOR : RARITY_COLORS[item.rarity].color;
}

/** Baris kecil di bawah nama item: jenis, kelangkaan, dan tanda terkutuk. */
export function itemTag(item: ItemDef): string {
  // Benda cerita tidak punya kelangkaan yang berarti; yang penting asalnya.
  if (item.keepsake === true) return 'Benda cerita';
  const parts = [ITEM_KIND_LABELS[item.kind], RARITY_COLORS[item.rarity].label];
  if (item.twoHanded === true) parts.push('Dua tangan');
  if (item.cursed === true) parts.push('TERKUTUK');
  return parts.join(' · ');
}

export interface RowButton {
  readonly text: string;
  readonly onTap: () => void;
  /** Diredupkan tetapi tetap bisa ditekan, supaya alasannya bisa ditampilkan. */
  readonly dimmed?: boolean;
  readonly accent?: number;
}

export interface RowSpec {
  readonly title: string;
  readonly titleColor?: number;
  readonly tag?: string;
  readonly description?: string;
  readonly buttons?: readonly RowButton[];
  /** Tulisan kecil di sisi kanan sebelum tombol, misalnya harga. */
  readonly trailing?: string;
  readonly trailingColor?: number;
}

const BUTTON_W = 150;
const BUTTON_H = 54;
const BUTTON_GAP = 12;

/**
 * Satu baris daftar: nama dan keterangan di kiri, tombol di kanan. Titik acuan
 * di pojok kiri atas baris. Tingginya mengikuti isi (keterangan yang panjang
 * memakai dua baris), tetapi tidak pernah kurang dari `minHeight`.
 */
export function createRow(
  width: number,
  minHeight: number,
  spec: RowSpec,
): { readonly view: Container; readonly height: number } {
  const row = new Container();
  const back = new Graphics();
  row.addChild(back);

  const buttons = spec.buttons ?? [];
  const buttonsWidth = buttons.length * (BUTTON_W + BUTTON_GAP);
  const trailingWidth = spec.trailing ? 150 : 0;
  const textWidth = width - 24 - buttonsWidth - trailingWidth;
  const hasBody = Boolean(spec.description || spec.tag);

  const title = createLabel(spec.title, {
    size: 29,
    bold: true,
    color: spec.titleColor ?? COLORS.text,
    align: 'left',
  });
  title.position.set(16, hasBody ? 24 : minHeight / 2);
  const tagWidth = spec.tag ? 280 : 0;
  // Jenis dan kelangkaan satu baris dengan nama, di sebelah kanannya.
  const titleRoom = textWidth - (spec.tag ? tagWidth + 14 : 0);
  if (title.width > titleRoom) title.scale.set(titleRoom / title.width);
  row.addChild(title);

  if (spec.tag) {
    const tag = createLabel(spec.tag, { size: 19, color: COLORS.textMuted, align: 'left' });
    tag.position.set(16 + title.width + 14, 27);
    if (tag.width > tagWidth) tag.scale.set(tagWidth / tag.width);
    row.addChild(tag);
  }

  let height = minHeight;
  if (spec.description) {
    const description = createLabel(spec.description, {
      size: 21,
      color: COLORS.textMuted,
      align: 'left',
      wrapWidth: textWidth,
    });
    description.anchor.set(0, 0);
    description.position.set(16, 50);
    row.addChild(description);
    height = Math.max(minHeight, 50 + description.height + 14);
  } else if (spec.tag) {
    height = Math.max(minHeight, 64);
  }

  back
    .roundRect(0, 0, width, height, 14)
    .fill({ color: 0x000000, alpha: 0.22 })
    .stroke({ color: COLORS.textMuted, width: 2, alpha: 0.35 });
  // Judul satu baris tanpa keterangan berada di tengah baris.
  if (!hasBody) title.position.set(16, height / 2);

  if (spec.trailing) {
    const trailing = createLabel(spec.trailing, {
      size: 30,
      bold: true,
      color: spec.trailingColor ?? COLORS.gold,
    });
    trailing.position.set(width - buttonsWidth - trailingWidth / 2 - 8, height / 2);
    row.addChild(trailing);
  }
  buttons.forEach((button, index) => {
    const made = createButton(button.text, button.onTap, {
      width: BUTTON_W,
      height: BUTTON_H,
      size: 26,
      ...(button.dimmed === undefined ? {} : { dimmed: button.dimmed }),
      ...(button.accent === undefined ? {} : { accent: button.accent }),
    });
    made.position.set(
      width - 16 - BUTTON_W / 2 - (buttons.length - 1 - index) * (BUTTON_W + BUTTON_GAP),
      height / 2,
    );
    row.addChild(made);
  });
  return { view: row, height };
}

/** Nama item untuk teks umum, dengan tanda kutukan kalau perlu. */
export function itemLabel(content: ContentIndex, itemId: string): string {
  const item = content.item(itemId);
  return item.cursed === true ? `${item.name} (terkutuk)` : item.name;
}
