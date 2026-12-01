import { Container, Graphics, NineSliceSprite, Sprite, Text, type TextStyleOptions } from 'pixi.js';
import { texture } from './assets';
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
  italic?: boolean;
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
    fontStyle: options.italic ? 'italic' : 'normal',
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

/** Muka tombol per ragam (alias tekstur), dari paket Cozy. */
const BUTTON_FACES = {
  primary: {
    normal: 'tombol/utama',
    hover: 'tombol/utama-sorot',
    pressed: 'tombol/utama-tekan',
    disabled: 'tombol/utama-mati',
  },
  secondary: {
    normal: 'tombol/kedua',
    hover: 'tombol/kedua-sorot',
    pressed: 'tombol/kedua-tekan',
    disabled: 'tombol/kedua-mati',
  },
} as const;
/** Lebar ujung runcing dan ukiran tombol, dalam piksel gambar; bagian ini tidak ikut melar. */
const BUTTON_CAP = 64;
/** Warna tulisan di atas muka tombol perkamen yang terang. */
const BUTTON_INK = 0x4a2e14;

export interface ButtonOptions {
  width?: number;
  height?: number;
  size?: number;
  /** Tombol beraksen (misalnya membuang item): muka perkamen dan tulisan berwarna aksen. */
  accent?: number;
  /** Tombol pilihan yang sedang terpilih: muka perkamen keemasan. */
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
  const parchment = options.selected === true || options.accent !== undefined;
  const faces = BUTTON_FACES[parchment ? 'secondary' : 'primary'];

  // Gambar diskalakan menurut tinggi tombol, lalu hanya bagian tengahnya yang dilebarkan,
  // supaya ujung runcingnya tidak gepeng.
  const source = texture(faces.normal);
  const scale = height / source.height;
  const cap = Math.min(BUTTON_CAP, width / scale / 2);
  const face = new NineSliceSprite({
    texture: source,
    leftWidth: cap,
    rightWidth: cap,
    topHeight: 0,
    bottomHeight: 0,
    width: width / scale,
    height: source.height,
  });
  face.scale.set(scale);
  face.position.set(-width / 2, -height / 2);
  const show = (state: keyof typeof faces) => {
    face.texture = texture(faces[state]);
  };

  const color =
    options.accent !== undefined ? darken(options.accent) : parchment ? BUTTON_INK : COLORS.text;
  const label = createLabel(text, { size: options.size ?? 44, bold: true, color });
  // Tulisan yang lebih lebar dari bagian datar tombol dikecilkan, bukan dibiarkan meluap.
  const room = width - 80 * scale;
  if (label.width > room) label.scale.set(room / label.width);

  const button = new Container();
  button.addChild(face, label);
  button.eventMode = 'static';
  if (options.dimmed) {
    show('disabled');
    label.alpha = 0.7;
    button.cursor = 'not-allowed';
  } else {
    button.cursor = 'pointer';
    button.on('pointerover', () => show('hover'));
    button.on('pointerout', () => show('normal'));
    button.on('pointerdown', () => show('pressed'));
    button.on('pointerup', () => show('hover'));
    button.on('pointerupoutside', () => show('normal'));
  }
  button.on('pointertap', onTap);
  return button;
}

/** Warna yang sama dengan kecerahan dikurangi, supaya terbaca di atas perkamen terang. */
function darken(color: number): number {
  const channel = (shift: number) => Math.round(((color >> shift) & 0xff) * 0.55) << shift;
  return channel(16) | channel(8) | channel(0);
}

/** Tombol bergambar (misalnya panah). Titik acuan di tengah; `height` adalah tinggi gambarnya. */
export function createImageButton(alias: string, onTap: () => void, height: number): Container {
  const image = new Sprite(texture(alias));
  image.anchor.set(0.5);
  const base = height / image.texture.height;
  const look = (grow: number, tint = 0xffffff) => {
    image.scale.set(base * grow);
    image.tint = tint;
  };
  look(1);

  const button = new Container();
  button.addChild(image);
  button.eventMode = 'static';
  button.cursor = 'pointer';
  button.on('pointerover', () => look(1.08));
  button.on('pointerout', () => look(1));
  button.on('pointerdown', () => look(0.94, 0xd8d8d8));
  button.on('pointerup', () => look(1.08));
  button.on('pointerupoutside', () => look(1));
  button.on('pointertap', onTap);
  return button;
}

/** Tebal tepi bingkai batang, dalam piksel gambar; isian duduk di dalamnya. */
const BAR_EDGE = 10;

/** Batang nilai (HP, XP, kemajuan) dalam bingkai perkamen. Titik acuan di pojok kiri atas. */
export class BarView {
  readonly view = new Container();

  readonly #fill = new Graphics();
  readonly #color: number;
  readonly #inner: { x: number; y: number; width: number; height: number };

  constructor(width: number, height: number, color: number) {
    this.#color = color;
    const source = texture('ui/bingkai-bar');
    const scale = height / source.height;
    const frame = new NineSliceSprite({
      texture: source,
      leftWidth: 14,
      rightWidth: 14,
      topHeight: 0,
      bottomHeight: 0,
      width: width / scale,
      height: source.height,
    });
    frame.scale.set(scale);
    const edge = BAR_EDGE * scale;
    const inner = { x: edge, y: edge, width: width - edge * 2, height: height - edge * 2 };
    this.#inner = inner;
    // Bagian yang belum terisi digelapkan, supaya panjang isian terbaca sekilas.
    const track = new Graphics()
      .roundRect(inner.x, inner.y, inner.width, inner.height, inner.height * 0.35)
      .fill({ color: COLORS.letterbox, alpha: 0.55 });
    this.view.addChild(frame, track, this.#fill);
  }

  /** Panjang isian sebanding persis dengan `fraction` (0 sampai 1); sudutnya menyesuaikan saat isian sangat pendek. */
  set(fraction: number): void {
    const { x, y, width, height } = this.#inner;
    const length = width * Math.max(0, Math.min(1, fraction));
    this.#fill.clear();
    if (length > 0) {
      this.#fill
        .roundRect(x, y, length, height, Math.min(height * 0.35, length / 2))
        .fill(this.#color);
    }
  }
}
