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

export interface ButtonOptions {
  width?: number;
  height?: number;
  size?: number;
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
      .stroke({ color: COLORS.gold, width: 4 });
  };
  draw(COLORS.panel);

  button.addChild(face, createLabel(text, { size: options.size ?? 44, bold: true }));
  button.eventMode = 'static';
  button.cursor = 'pointer';
  button.on('pointerover', () => draw(COLORS.panelHover));
  button.on('pointerout', () => draw(COLORS.panel));
  button.on('pointerdown', () => draw(COLORS.panelPressed));
  button.on('pointerup', () => draw(COLORS.panelHover));
  button.on('pointerupoutside', () => draw(COLORS.panel));
  button.on('pointertap', onTap);
  return button;
}
