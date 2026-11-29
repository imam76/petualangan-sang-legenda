import { Container, Graphics } from 'pixi.js';
import type { ContentIndex } from '../../core';
import { destroyView } from '../destroy';
import { CARD_COLORS, COLORS, STATUS_COLOR_FALLBACK, STATUS_COLORS } from '../theme';
import { createLabel } from '../ui';
import { statusLabel } from './describe';
import type { ViewStatus } from './view-model';

export interface ChipSpec {
  readonly label: string;
  readonly color: number;
  /** Angka kecil di ujung kanan, misalnya sisa durasi. */
  readonly badge?: number;
}

const CHIP_HEIGHT = 34;
const CHIP_GAP = 8;

function buildChip(spec: ChipSpec, fontSize: number): { view: Container; width: number } {
  const view = new Container();
  const text = createLabel(spec.label, {
    size: fontSize,
    bold: true,
    color: COLORS.letterbox,
    align: 'left',
  });
  const padding = 12;
  const badgeWidth = spec.badge === undefined ? 0 : 30;
  const width = Math.ceil(text.width) + padding * 2 + badgeWidth;

  const body = new Graphics()
    .roundRect(0, -CHIP_HEIGHT / 2, width, CHIP_HEIGHT, 10)
    .fill(spec.color);
  text.position.set(padding, 1);
  view.addChild(body, text);

  if (spec.badge !== undefined) {
    const badge = new Graphics()
      .circle(width - padding - 4, 0, 13)
      .fill({ color: COLORS.letterbox, alpha: 0.85 });
    const value = createLabel(String(spec.badge), {
      size: fontSize - 4,
      bold: true,
      color: COLORS.text,
    });
    value.position.set(width - padding - 4, 1);
    view.addChild(badge, value);
  }
  return { view, width };
}

/**
 * Deretan lencana kecil (status, Perisai) yang tersusun mendatar dan pindah
 * baris kalau melebihi `maxWidth`. Dibangun ulang hanya kalau isinya berubah.
 */
export class ChipRow {
  readonly view = new Container();
  readonly #maxWidth: number;
  readonly #align: 'left' | 'center';
  readonly #fontSize: number;
  #key = '';

  constructor(maxWidth: number, align: 'left' | 'center' = 'left', fontSize = 22) {
    this.#maxWidth = maxWidth;
    this.#align = align;
    this.#fontSize = fontSize;
  }

  set(specs: readonly ChipSpec[]): void {
    const key = specs.map((spec) => `${spec.label}|${spec.color}|${spec.badge ?? ''}`).join('/');
    if (key === this.#key) return;
    this.#key = key;
    for (const child of this.view.removeChildren()) destroyView(child as Container);

    const built = specs.map((spec) => buildChip(spec, this.#fontSize));
    // Bagi ke baris-baris.
    const lines: { items: typeof built; width: number }[] = [];
    for (const chip of built) {
      let line = lines.at(-1);
      if (!line || (line.items.length > 0 && line.width + CHIP_GAP + chip.width > this.#maxWidth)) {
        line = { items: [], width: 0 };
        lines.push(line);
      }
      line.width += (line.items.length > 0 ? CHIP_GAP : 0) + chip.width;
      line.items.push(chip);
    }
    lines.forEach((line, lineIndex) => {
      let x = this.#align === 'center' ? -line.width / 2 : 0;
      for (const chip of line.items) {
        chip.view.position.set(x, lineIndex * (CHIP_HEIGHT + 6));
        this.view.addChild(chip.view);
        x += chip.width + CHIP_GAP;
      }
    });
  }
}

export function statusChip(content: ContentIndex, status: ViewStatus): ChipSpec {
  return {
    label: statusLabel(content, status),
    color: STATUS_COLORS[status.id] ?? STATUS_COLOR_FALLBACK,
    badge: status.duration,
  };
}

/** Lencana Perisai: warnanya sama dengan kartu Perisai. */
export function shieldChip(amount: number, temporary = false): ChipSpec {
  return {
    label: temporary ? `Perisai sementara ${amount}` : `Perisai ${amount}`,
    color: CARD_COLORS.shield.icon,
  };
}
