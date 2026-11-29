import { Container } from 'pixi.js';
import { DESIGN_WIDTH } from '../layout';
import type { Scene } from '../scene';
import { COLORS } from '../theme';
import { createBackdrop, createButton, createLabel } from '../ui';
import type { SceneContext } from './context';

/** Layar menang atau kalah dengan ringkasan run. */
export function createResultScene(context: SceneContext): Scene {
  const session = context.session;
  if (!session) throw new Error('Scene hasil dibuka tanpa run');
  const state = session.state;
  const region = session.content.region(state.regionId);

  const view = new Container();
  const centerX = DESIGN_WIDTH / 2;
  const won = state.outcome === 'won';

  const heading = createLabel(won ? 'Menang!' : 'Kalah', {
    size: 130,
    bold: true,
    color: won ? COLORS.success : COLORS.danger,
  });
  heading.position.set(centerX, 200);

  const atBoss = state.depth >= region.length;
  const lostWhere = atBoss
    ? `Hero tumbang di hadapan boss ${region.name}.`
    : `Hero tumbang di ${region.name}, baris ${state.depth + 1} dari ${region.length}.`;
  const subtitle = createLabel(won ? `${region.name} berhasil dilewati.` : lostWhere, {
    size: 44,
    color: COLORS.textMuted,
  });
  subtitle.position.set(centerX, 320);

  const summaryLines = [
    `${state.hero.name}, level ${state.hero.level}  ·  ${state.hero.perks.length} perk`,
    `Kartu diambil: ${state.stats.cardsTaken}`,
    `Monster dikalahkan: ${state.stats.monstersDefeated}`,
    `Koin: ${state.hero.coins}`,
    `HP tersisa: ${state.hero.hp} / ${state.hero.maxHp}`,
  ];
  const summary = summaryLines.map((line, index) => {
    const label = createLabel(line, { size: 50 });
    label.position.set(centerX, 430 + index * 66);
    return label;
  });

  const seed = createLabel(`Seed: ${state.seed}`, { size: 38, color: COLORS.textMuted });
  seed.position.set(centerX, 790);

  const again = createButton('Main lagi', () => context.goTo('title'));
  again.position.set(centerX - 250, 930);

  const replay = createButton('Ulangi seed ini', () => {
    context.startNewRun(state.seed);
    context.goTo('run');
  });
  replay.position.set(centerX + 250, 930);

  view.addChild(
    createBackdrop(won ? 0x16261c : 0x2a1618),
    heading,
    subtitle,
    ...summary,
    seed,
    again,
    replay,
  );
  return { view };
}
