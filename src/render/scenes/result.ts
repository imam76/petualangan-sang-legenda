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

  // Run yang ditutup cerita menampilkan akhir ceritanya, bukan sekadar "Menang".
  const ending = won && state.ending !== null ? session.content.ending(state.ending) : null;
  const heading = createLabel(ending ? ending.name : won ? 'Menang!' : 'Kalah', {
    size: ending ? 104 : 130,
    bold: true,
    color: won ? COLORS.success : COLORS.danger,
  });
  if (heading.width > DESIGN_WIDTH - 200) heading.scale.set((DESIGN_WIDTH - 200) / heading.width);
  heading.position.set(centerX, 190);

  const atEnd = state.depth >= region.length;
  const endsWithBoss = session.content.card(region.finalCardId).kind === 'monster';
  const lostWhere = atEnd
    ? endsWithBoss
      ? `Hero tumbang di hadapan boss ${region.name}.`
      : `Hero tumbang di ujung ${region.name}.`
    : `Hero tumbang di ${region.name}, baris ${state.depth + 1} dari ${region.length}.`;
  const subtitle = createLabel(
    ending ? ending.description : won ? `${region.name} berhasil dilewati.` : lostWhere,
    { size: ending ? 38 : 44, color: COLORS.textMuted, wrapWidth: 1500 },
  );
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
    context.startNewRun(state.seed, undefined, state.regionId);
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
