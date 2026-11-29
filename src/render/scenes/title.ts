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

  const hasSave = context.hasSave;
  const message = createLabel('', {
    size: 34,
    color: COLORS.danger,
    wrapWidth: 1200,
  });
  message.position.set(centerX, 960);

  const start = createButton('Mulai', () => context.goTo('create'));
  // Dengan save, "Lanjutkan" menjadi pilihan utama dan "Mulai" bergeser ke samping.
  start.position.set(hasSave ? centerX + 240 : centerX, 780);

  view.addChild(createBackdrop(0x1b1428), emblem, title, start, message);

  if (hasSave) {
    let busy = false;
    const resume = createButton('Lanjutkan', () => {
      if (busy) return;
      busy = true;
      void context.continueRun().then((result) => {
        busy = false;
        if (result.ok) context.goTo('run');
        else {
          message.text = `Save tidak bisa dilanjutkan: ${result.message} Silakan mulai petualangan baru.`;
          resume.visible = false;
          start.position.x = centerX;
        }
      });
    });
    resume.label = 'continue-button';
    resume.position.set(centerX - 240, 780);
    view.addChild(resume);
  }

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
