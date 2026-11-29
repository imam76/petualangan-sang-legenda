import { Container } from 'pixi.js';
import { DESIGN_WIDTH } from '../layout';
import type { Scene } from '../scene';
import { COLORS } from '../theme';
import { createBackdrop, createButton, createLabel } from '../ui';
import type { SceneContext } from './context';

/**
 * Scene kosong bernama, dipakai sampai scene sebenarnya dikerjakan (Battle di
 * #18, Event di #29). Belum ada jalan masuk dari papan sampai saat itu.
 */
export function createPlaceholderScene(
  context: SceneContext,
  name: string,
  backdropColor: number,
): Scene {
  const view = new Container();
  const centerX = DESIGN_WIDTH / 2;

  const heading = createLabel(name, { size: 96, bold: true, color: COLORS.gold });
  heading.position.set(centerX, 380);
  const note = createLabel('Scene ini masih kosong.', { size: 44, color: COLORS.textMuted });
  note.position.set(centerX, 500);
  const back = createButton('Kembali ke papan', () => context.goTo('run'), { width: 520 });
  back.position.set(centerX, 720);

  view.addChild(createBackdrop(backdropColor), heading, note, back);
  return { view };
}
