import { Container, Graphics, type Text } from 'pixi.js';
import type { Animator } from '../animator';
import { COLORS } from '../theme';
import { createLabel } from '../ui';

const DIE_SIZE = 82;
const DIE_GAP = 16;
const TUMBLE_MS = 380;
const HOLD_MS = 330;

export interface DiceRollView {
  /** Notasi yang dilempar, misalnya `1d6`. */
  readonly dice: string;
  readonly rolls: readonly number[];
  readonly modifier: number;
  readonly total: number;
}

/** Banyak sisi dari notasi `NdS`. */
function sidesOf(dice: string): number {
  const sides = Number(dice.split('d')[1]);
  return Number.isInteger(sides) && sides >= 2 ? sides : 6;
}

/**
 * Nampan dadu: dadu berguling lalu berhenti di angka sebenarnya, diikuti rumus
 * hasilnya. Angka yang berguling hanya hiasan tampilan; hasilnya selalu angka
 * dari event, yang berasal dari RNG ber-seed.
 */
export class DiceTray {
  readonly view = new Container();
  readonly #animator: Animator;

  constructor(animator: Animator) {
    this.#animator = animator;
    this.view.visible = false;
    this.view.label = 'dice';
  }

  /** Animasikan satu lemparan. Selesai setelah angka terbaca. */
  async roll(roll: DiceRollView, fast = false): Promise<void> {
    for (const child of this.view.removeChildren())
      child.destroy({ children: true, context: true, style: true });
    const count = roll.rolls.length;
    const scale = count > 5 ? 5 / count : 1;
    const size = DIE_SIZE * scale;
    const gap = DIE_GAP * scale;
    const totalWidth = count * size + (count - 1) * gap;
    const sides = sidesOf(roll.dice);

    const dice: { face: Container; text: Text }[] = roll.rolls.map((_, index) => {
      const face = new Container();
      const square = new Graphics()
        .roundRect(-size / 2, -size / 2, size, size, 14)
        .fill(0xf3ead7)
        .stroke({ color: COLORS.gold, width: 4 });
      const text = createLabel('?', { size: 46 * scale, bold: true, color: COLORS.letterbox });
      face.addChild(square, text);
      face.position.set(-totalWidth / 2 + size / 2 + index * (size + gap), 0);
      this.view.addChild(face);
      return { face, text };
    });
    const formula = createLabel('', { size: 36, bold: true, color: COLORS.gold });
    formula.position.set(0, size / 2 + 34);
    this.view.addChild(formula);
    this.view.visible = true;
    this.view.alpha = 1;

    const tumble = fast ? 120 : TUMBLE_MS;
    let lastStep = -1;
    await this.#animator.run(
      tumble,
      (progress) => {
        const step = Math.floor(progress * 9);
        if (step === lastStep) return;
        lastStep = step;
        dice.forEach(({ face, text }) => {
          text.text = String(1 + Math.floor(Math.random() * sides));
          face.rotation = (Math.random() - 0.5) * 0.5;
        });
      },
      (t) => t,
    );

    dice.forEach(({ face, text }, index) => {
      text.text = String(roll.rolls[index] ?? 0);
      face.rotation = 0;
    });
    const modifier =
      roll.modifier === 0 ? '' : roll.modifier > 0 ? ` + ${roll.modifier}` : ` - ${-roll.modifier}`;
    formula.text = `${roll.rolls.join(' + ')}${modifier} = ${roll.total}`;
    await this.#animator.run(
      fast ? 60 : 140,
      (progress) => {
        for (const { face } of dice) face.scale.set(1 + 0.22 * Math.sin(progress * Math.PI));
      },
      (t) => t,
    );
    await this.#animator.wait(fast ? 80 : HOLD_MS);
    await this.#animator.to(this.view, { alpha: 0 }, fast ? 60 : 160, (t) => t);
    this.view.visible = false;
  }
}
