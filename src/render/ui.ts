import { Container, Graphics, Text, type TextStyleOptions } from 'pixi.js';
import { DESIGN_HEIGHT, DESIGN_WIDTH } from './layout';
import { COLORS, FONT_FAMILY } from './theme';

/** Latar seukuran bidang desain. */
export function createBackdrop(color: number): Graphics {
  return new Graphics().rect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT).fill(color);
}

let textResolution = 1;

/**
 * Atur ketajaman teks yang dibuat setelah ini. Dipanggil saat ukuran layar
 * berubah: di layar besar bidang desain diperbesar, dan teks yang digambar
 * pada resolusi biasa akan tampak buram.
 */
export function setTextResolution(resolution: number): void {
  textResolution = resolution;
}

export interface LabelOptions {
  size?: number;
  color?: number;
  bold?: boolean;
  fontFamily?: string;
  /** `left` menaruh titik acuan di kiri tengah; bawaan `center` di tengah. */
  align?: 'left' | 'center';
  /** Lebar maksimum sebelum teks pindah baris. Tanpa ini teks satu baris. */
  wrapWidth?: number;
  letterSpacing?: number;
}

/** Teks dengan titik acuan di tengah (atau di kiri tengah kalau `align: 'left'`). */
export function createLabel(text: string, options: LabelOptions = {}): Text {
  const align = options.align ?? 'center';
  const style: TextStyleOptions = {
    fontFamily: options.fontFamily ?? FONT_FAMILY,
    fontSize: options.size ?? 40,
    fontWeight: options.bold ? '700' : '400',
    fill: options.color ?? COLORS.text,
    align,
    letterSpacing: options.letterSpacing ?? 0,
    ...(options.wrapWidth
      ? { wordWrap: true, wordWrapWidth: options.wrapWidth, lineHeight: (options.size ?? 40) * 1.2 }
      : {}),
  };
  const label = new Text({ text, style, resolution: textResolution });
  label.anchor.set(align === 'left' ? 0 : 0.5, 0.5);
  return label;
}

/** Latar tombol yang sedang terpilih. */
const SELECTED_FILL = 0x4b3a1a;

export interface ButtonOptions {
  width?: number;
  height?: number;
  size?: number;
  /** Warna bingkai; bawaan emas. */
  accent?: number;
  /** Tombol pilihan yang sedang terpilih: latarnya keemasan. */
  selected?: boolean;
  /**
   * Tombol diredupkan tetapi tetap menerima ketukan, supaya pemain mendapat
   * penjelasan kenapa aksinya tidak bisa dilakukan.
   */
  dimmed?: boolean;
}

/** Tombol teks untuk mouse dan sentuhan. Titik acuannya di tengah. */
export function createButton(
  text: string,
  onTap: () => void,
  options: ButtonOptions = {},
): Container {
  const width = options.width ?? 420;
  const height = options.height ?? 110;

  const button = new Container();
  const face = new Graphics();
  const draw = (fill: number) => {
    face
      .clear()
      .roundRect(-width / 2, -height / 2, width, height, 18)
      .fill(fill)
      .stroke({ color: options.accent ?? COLORS.gold, width: 4 });
  };
  const resting = options.selected ? SELECTED_FILL : COLORS.panel;
  draw(resting);

  const label = createLabel(text, { size: options.size ?? 44, bold: true });
  // Tulisan yang lebih lebar dari tombolnya dikecilkan, bukan dibiarkan meluap.
  if (label.width > width - 24) label.scale.set((width - 24) / label.width);
  button.addChild(face, label);
  button.eventMode = 'static';
  button.cursor = options.dimmed ? 'not-allowed' : 'pointer';
  button.alpha = options.dimmed ? 0.5 : 1;
  button.on('pointerover', () => draw(COLORS.panelHover));
  button.on('pointerout', () => draw(resting));
  button.on('pointerdown', () => draw(COLORS.panelPressed));
  button.on('pointerup', () => draw(COLORS.panelHover));
  button.on('pointerupoutside', () => draw(resting));
  button.on('pointertap', onTap);
  return button;
}
