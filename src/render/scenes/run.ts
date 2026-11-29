import { Container } from 'pixi.js';
import { PLACEHOLDER_RULES } from '../../core';
import { DESIGN_WIDTH } from '../layout';
import type { Scene } from '../scene';
import { COLORS } from '../theme';
import { createBackdrop, createButton, createLabel } from '../ui';
import type { SceneContext } from './context';

/**
 * Scene papan, untuk sementara berisi aturan kerangka dari core: tombol Maju
 * mengirim action, lalu tampilan diperbarui dari state dan event yang kembali.
 * Diganti papan kartu sebenarnya di #10.
 */
export function createRunScene(context: SceneContext): Scene {
  const session = context.session;
  if (!session) throw new Error('Scene papan dibuka tanpa run yang berjalan');

  const view = new Container();
  const centerX = DESIGN_WIDTH / 2;

  const heading = createLabel('Papan (kerangka)', { size: 72, bold: true, color: COLORS.gold });
  heading.position.set(centerX, 150);

  const hp = createLabel('', { size: 64 });
  hp.position.set(centerX, 330);
  const depth = createLabel('', { size: 48, color: COLORS.textMuted });
  depth.position.set(centerX, 420);
  const lastRoll = createLabel('Tekan Maju untuk melangkah.', {
    size: 40,
    color: COLORS.textMuted,
  });
  lastRoll.position.set(centerX, 510);

  const showState = () => {
    const state = session.state;
    hp.text = `HP ${state.hero.hp} / ${state.hero.maxHp}`;
    depth.text = `Langkah ${state.depth} dari ${PLACEHOLDER_RULES.regionLength}`;
  };
  showState();

  const unsubscribe = session.subscribe((_state, events) => {
    showState();
    for (const event of events) {
      if (event.type === 'diceRolled') {
        lastRoll.text = `Dadu d${event.sides}: ${event.value}. Hero kena ${event.value} damage.`;
      } else if (event.type === 'runEnded') {
        context.goTo('result');
      }
    }
  });

  const advance = createButton('Maju', () => {
    session.dispatch({ type: 'advance' });
  });
  advance.position.set(centerX, 690);

  const small = { width: 380, height: 84, size: 34 };
  const battle = createButton('Battle (kosong)', () => context.goTo('battle'), small);
  battle.position.set(centerX - 210, 900);
  const event = createButton('Event (kosong)', () => context.goTo('event'), small);
  event.position.set(centerX + 210, 900);

  view.addChild(createBackdrop(0x16212b), heading, hp, depth, lastRoll, advance, battle, event);
  return { view, destroy: unsubscribe };
}
