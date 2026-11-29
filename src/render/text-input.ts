import { Container, Graphics, type Text } from 'pixi.js';
import { COLORS } from './theme';
import { createLabel } from './ui';

export interface TextFieldOptions {
  readonly width: number;
  readonly height: number;
  readonly value: string;
  readonly placeholder: string;
  readonly maxLength: number;
  readonly onChange: (value: string) => void;
}

/**
 * Kolom isian teks untuk Pixi. Pixi tidak punya isian teks, jadi kolom ini
 * dipasangkan dengan elemen `<input>` HTML yang tak terlihat: mengetuk kolom
 * memberinya fokus (sehingga papan ketik layar sentuh muncul), dan isinya
 * digambar ulang di Pixi. Elemen HTML dibuang di `destroy`.
 */
export class TextField {
  readonly view = new Container();

  readonly #input: HTMLInputElement;
  readonly #text: Text;
  readonly #face = new Graphics();
  readonly #options: TextFieldOptions;
  #value: string;
  #focused = false;
  #blink = 0;

  constructor(options: TextFieldOptions) {
    this.#options = options;
    this.#value = options.value;
    this.view.label = 'text-field';

    this.#text = createLabel('', { size: 40, bold: true, align: 'left' });
    this.#text.position.set(-options.width / 2 + 22, 0);
    this.view.addChild(this.#face, this.#text);
    this.view.eventMode = 'static';
    this.view.cursor = 'text';
    this.view.on('pointertap', () => this.focus());

    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = options.maxLength;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('aria-label', options.placeholder);
    // Tak terlihat, tetapi tetap bisa difokuskan; letaknya jauh dari tempat yang diketuk.
    input.style.cssText =
      'position:fixed;left:0;bottom:0;width:1px;height:1px;opacity:0;border:0;padding:0;pointer-events:none;';
    input.value = options.value;
    input.addEventListener('input', () => {
      this.#value = input.value;
      this.#options.onChange(this.#value);
      this.#draw();
    });
    input.addEventListener('focus', () => {
      this.#focused = true;
      this.#draw();
    });
    input.addEventListener('blur', () => {
      this.#focused = false;
      this.#draw();
    });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') input.blur();
    });
    document.body.append(input);
    this.#input = input;
    this.#draw();
  }

  get value(): string {
    return this.#value;
  }

  focus(): void {
    this.#input.focus();
    this.#input.setSelectionRange(this.#value.length, this.#value.length);
  }

  setValue(value: string): void {
    this.#value = value;
    this.#input.value = value;
    this.#draw();
  }

  /** Kedipkan kursor. */
  update(deltaMs: number): void {
    if (!this.#focused) return;
    this.#blink += deltaMs;
    this.#draw();
  }

  #draw(): void {
    const { width, height, placeholder } = this.#options;
    this.#face
      .clear()
      .roundRect(-width / 2, -height / 2, width, height, 16)
      .fill(this.#focused ? COLORS.panelHover : COLORS.panel)
      .stroke({ color: this.#focused ? COLORS.text : COLORS.gold, width: this.#focused ? 5 : 3 });
    const caret = this.#focused && Math.floor(this.#blink / 450) % 2 === 0 ? '|' : '';
    if (this.#value === '' && !this.#focused) {
      this.#text.text = placeholder;
      this.#text.style.fill = COLORS.textMuted;
    } else {
      this.#text.text = `${this.#value}${caret}`;
      this.#text.style.fill = COLORS.text;
    }
  }

  destroy(): void {
    this.#input.remove();
  }
}
