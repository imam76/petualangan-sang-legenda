import { Container } from 'pixi.js';
import { DESIGN_WIDTH } from '../layout';
import type { Scene } from '../scene';
import { COLORS } from '../theme';
import { createBackdrop, createButton, createLabel } from '../ui';
import type { SceneContext } from './context';

export function createResultScene(context: SceneContext): Scene {
  const state = context.session?.state;
  if (!state) throw new Error('Scene hasil dibuka tanpa run');

  const view = new Container();
  const centerX = DESIGN_WIDTH / 2;
  const won = state.outcome === 'won';

  const heading = createLabel(won ? 'Menang!' : 'Kalah', {
    size: 130,
    bold: true,
    color: won ? COLORS.success : COLORS.danger,
  });
  heading.position.set(centerX, 320);

  const summary = createLabel(
    `Langkah ${state.depth}  ·  HP ${state.hero.hp} / ${state.hero.maxHp}`,
    {
      size: 52,
    },
  );
  summary.position.set(centerX, 500);

  const seed = createLabel(`Seed: ${state.seed}`, { size: 40, color: COLORS.textMuted });
  seed.position.set(centerX, 590);

  const again = createButton('Main lagi', () => context.goTo('title'));
  again.position.set(centerX, 790);

  view.addChild(createBackdrop(won ? 0x16261c : 0x2a1618), heading, summary, seed, again);
  return { view };
}
