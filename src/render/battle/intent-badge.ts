import { Container, Graphics } from 'pixi.js';
import { COLORS, INTENT_COLORS } from '../theme';
import { createLabel } from '../ui';
import type { IntentText } from './describe';
import { drawIntentIcon } from './icons';

export const BADGE_WIDTH = 300;
export const BADGE_HEIGHT = 104;
const TEXT_LEFT = -BADGE_WIDTH / 2 + 92;
const TEXT_WIDTH = BADGE_WIDTH - 92 - 14;

/** Potong kalimat penjelasan di titik pertama dan pendekkan, supaya muat di lencana. */
export function shortDetail(detail: string, maxLength = 46): string {
  const first = detail.split('. ')[0] ?? detail;
  return first.length > maxLength ? `${first.slice(0, maxLength - 1)}…` : first;
}

/**
 * Lencana di atas musuh: ikon jenis aksi, aksi beserta angkanya, dan satu baris
 * penjelasan. Titik acuannya di tengah lencana.
 */
export class IntentBadge {
  readonly view = new Container();
  #key = '';
  #pop = 0;

  /** Tampilkan `text`. Berganti isi memberi sentakan kecil supaya pemain menyadari niat baru. */
  set(text: IntentText): void {
    const key = `${text.icon}|${text.title}|${text.detail}|${text.tone}`;
    if (key === this.#key) return;
    const first = this.#key === '';
    this.#key = key;
    for (const child of this.view.removeChildren())
      child.destroy({ children: true, context: true, style: true });

    const colors = INTENT_COLORS[text.tone];
    const body = new Graphics()
      .roundRect(-BADGE_WIDTH / 2, -BADGE_HEIGHT / 2, BADGE_WIDTH, BADGE_HEIGHT, 16)
      .fill(colors.base)
      .stroke({ color: colors.border, width: 4 });
    const plate = new Graphics()
      .circle(-BADGE_WIDTH / 2 + 46, 0, 36)
      .fill({ color: COLORS.letterbox, alpha: 0.45 });
    const icon = drawIntentIcon(text.icon, colors.icon, colors.base);
    icon.position.set(-BADGE_WIDTH / 2 + 46, 0);
    icon.scale.set(0.62);

    const title = createLabel(text.title, {
      size: 31,
      bold: true,
      align: 'left',
      color: COLORS.text,
    });
    title.position.set(TEXT_LEFT, -27);
    if (title.width > TEXT_WIDTH) title.scale.set(TEXT_WIDTH / title.width);
    const detail = createLabel(shortDetail(text.detail), {
      size: 19,
      align: 'left',
      color: COLORS.textMuted,
      wrapWidth: TEXT_WIDTH,
    });
    detail.anchor.set(0, 0);
    detail.position.set(TEXT_LEFT, -5);
    this.view.addChild(body, plate, icon, title, detail);
    if (!first) this.#pop = 1;
  }

  update(deltaMs: number): void {
    this.#pop = Math.max(0, this.#pop - deltaMs / 220);
    this.view.scale.set(1 + 0.12 * Math.sin(this.#pop * Math.PI));
  }
}
