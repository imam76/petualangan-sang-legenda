import { Container, Sprite } from 'pixi.js';
import { texture } from '../assets';
import { DESIGN_WIDTH } from '../layout';
import type { Scene } from '../scene';
import { COLORS } from '../theme';
import { createBackdrop, createButton, createLabel } from '../ui';
import type { SceneContext } from './context';

export const GAME_TITLE = 'Petualangan Sang Legenda';

export function createTitleScene(context: SceneContext): Scene {
  const view = new Container();
  const centerX = DESIGN_WIDTH / 2;

  const emblem = new Sprite(texture('ui/lambang'));
  emblem.anchor.set(0.5);
  emblem.position.set(centerX, 300);
  emblem.setSize(320);

  const title = createLabel(GAME_TITLE, { size: 110, bold: true, color: COLORS.gold });
  title.position.set(centerX, 560);

  const start = createButton('Mulai', () => {
    context.startNewRun();
    context.goTo('run');
  });
  start.position.set(centerX, 780);

  view.addChild(createBackdrop(0x1b1428), emblem, title, start);

  if (context.pinnedSeed) {
    const seed = createLabel(`Seed dari tautan: ${context.pinnedSeed}`, {
      size: 34,
      color: COLORS.textMuted,
    });
    seed.position.set(centerX, 900);
    view.addChild(seed);
  }

  return { view };
}
