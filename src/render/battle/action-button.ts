import { Container, Graphics } from 'pixi.js';
import { COLORS } from '../theme';
import { createLabel } from '../ui';

export const BUTTON_WIDTH = 300;
export const BUTTON_HEIGHT = 84;
/** Lama menahan sebelum keterangan tombol muncul tanpa menjalankannya (untuk layar sentuh). */
const HOLD_MS = 380;

export interface ActionButtonSpec {
  readonly label: string;
  /** Lebar tombol; bawaan `BUTTON_WIDTH`. Baris yang berisi banyak tombol (skill dari item) menyempitkannya. */
  readonly width?: number;
  /** Jumlah aksi yang dipakai; digambar sebagai belah ketupat kecil. */
  readonly cost: number;
  /** Dipanggil saat tombol ditekan dalam keadaan bisa dipakai, atau saat ditekan padahal tidak bisa. */
  readonly onTap: () => void;
  /** Dipanggil saat pointer masuk, atau saat tombol ditahan lama. `false` saat pointer keluar. */
  readonly onInfo: (show: boolean) => void;
}

export interface ButtonState {
  readonly enabled: boolean;
  /** Tulisan kecil di bawah nama, misalnya `Cooldown 2`. */
  readonly note: string | null;
  /** Tombol sedang menunggu pemain memilih sasaran. */
  readonly armed: boolean;
}

/**
 * Tombol aksi battle untuk mouse dan sentuhan. Tombol yang tidak bisa dipakai
 * tetap menerima tekanan supaya pemain diberi tahu alasannya, dan menahan lama
 * (sentuhan) menampilkan keterangannya tanpa menjalankan aksi.
 */
export class ActionButton {
  readonly view = new Container();
  readonly #face = new Graphics();
  readonly #note;
  readonly #spec: ActionButtonSpec;
  readonly #width: number;
  #state: ButtonState = { enabled: true, note: null, armed: false };
  #hovered = false;
  #pressed = false;
  #heldMs = 0;
  #held = false;

  constructor(spec: ActionButtonSpec) {
    this.#spec = spec;
    this.#width = spec.width ?? BUTTON_WIDTH;
    this.view.label = `button:${spec.label}`;

    const label = createLabel(spec.label, { size: 30, bold: true, align: 'left' });
    label.position.set(-this.#width / 2 + 18, -14);
    // Nama panjang dikecilkan supaya tidak menabrak pemanis biaya aksi di kanan.
    const maxLabelWidth = this.#width - 36 - spec.cost * 20;
    if (label.width > maxLabelWidth) label.scale.set(maxLabelWidth / label.width);
    this.#note = createLabel('', { size: 21, align: 'left', color: COLORS.textMuted });
    this.#note.position.set(-this.#width / 2 + 18, 20);

    const pips = new Graphics();
    for (let i = 0; i < spec.cost; i++) {
      const x = this.#width / 2 - 26 - i * 20;
      pips.poly([x, -30, x + 8, -22, x, -14, x - 8, -22]).fill(COLORS.gold);
    }

    this.view.addChild(this.#face, label, this.#note, pips);
    this.view.eventMode = 'static';
    this.view.on('pointerover', () => {
      this.#hovered = true;
      spec.onInfo(true);
      this.#draw();
    });
    this.view.on('pointerout', (event) => {
      this.#hovered = false;
      this.#pressed = false;
      // Jari yang diangkat juga memicu pointerout; keterangan dari sentuhan dibiarkan sampai
      // pemain melakukan hal lain, supaya sempat dibaca.
      if (event.pointerType === 'mouse') spec.onInfo(false);
      this.#draw();
    });
    this.view.on('pointerdown', () => {
      this.#pressed = true;
      this.#heldMs = 0;
      this.#held = false;
      this.#draw();
    });
    this.view.on('pointerupoutside', () => {
      this.#pressed = false;
      this.#draw();
    });
    this.view.on('pointertap', () => {
      this.#pressed = false;
      this.#draw();
      // Menahan lama hanya untuk membaca keterangannya.
      if (this.#held) {
        this.#held = false;
        return;
      }
      spec.onTap();
    });
    this.setState(this.#state);
  }

  setState(state: ButtonState): void {
    this.#state = state;
    this.view.cursor = state.enabled ? 'pointer' : 'not-allowed';
    this.view.alpha = state.enabled ? 1 : 0.5;
    this.#note.text = state.note ?? '';
    this.#draw();
  }

  #draw(): void {
    const { enabled, armed } = this.#state;
    const fill = this.#pressed
      ? COLORS.panelPressed
      : armed
        ? 0x4b3a1a
        : this.#hovered && enabled
          ? COLORS.panelHover
          : COLORS.panel;
    this.#face
      .clear()
      .roundRect(-this.#width / 2, -BUTTON_HEIGHT / 2, this.#width, BUTTON_HEIGHT, 16)
      .fill(fill)
      .stroke({
        color: armed ? COLORS.text : COLORS.gold,
        width: armed ? 6 : 3,
        alpha: enabled ? 1 : 0.6,
      });
  }

  update(deltaMs: number): void {
    if (!this.#pressed || this.#held) return;
    this.#heldMs += deltaMs;
    if (this.#heldMs >= HOLD_MS) {
      this.#held = true;
      this.#spec.onInfo(true);
    }
  }
}
