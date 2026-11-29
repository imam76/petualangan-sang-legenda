import { Container, Graphics } from 'pixi.js';
import { DESIGN_HEIGHT, DESIGN_WIDTH } from '../layout';
import type { Scene } from '../scene';
import { COLORS, FALLBACK_FONT_FAMILY } from '../theme';
import { createBackdrop, createLabel } from '../ui';

const BAR_WIDTH = 720;
const BAR_HEIGHT = 28;

/** Layar loading. `getProgress` mengembalikan kemajuan pemuatan dari 0 sampai 1. */
export function createLoadingScene(getProgress: () => number): Scene {
  const view = new Container();
  const centerX = DESIGN_WIDTH / 2;
  const centerY = DESIGN_HEIGHT / 2;

  const label = createLabel('Memuat…', { size: 48, fontFamily: FALLBACK_FONT_FAMILY });
  label.position.set(centerX, centerY - 70);

  const bar = new Graphics();
  const drawBar = (progress: number) => {
    const left = centerX - BAR_WIDTH / 2;
    bar
      .clear()
      .roundRect(left, centerY, BAR_WIDTH, BAR_HEIGHT, BAR_HEIGHT / 2)
      .fill(COLORS.panel)
      .roundRect(
        left,
        centerY,
        Math.max(BAR_HEIGHT, BAR_WIDTH * progress),
        BAR_HEIGHT,
        BAR_HEIGHT / 2,
      )
      .fill(COLORS.gold);
  };

  let shown = -1;
  const update = () => {
    const progress = Math.min(1, Math.max(0, getProgress()));
    if (progress !== shown) {
      shown = progress;
      drawBar(progress);
    }
  };
  update();

  view.addChild(createBackdrop(COLORS.letterbox), label, bar);
  return { view, update };
}
