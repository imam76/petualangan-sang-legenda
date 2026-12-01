import { Container } from 'pixi.js';
import { type ContentIndex, heroAfterRun, itemChanges } from '../../core';
import { DESIGN_WIDTH } from '../layout';
import type { Scene } from '../scene';
import { COLORS } from '../theme';
import { createBackdrop, createButton, createLabel } from '../ui';
import type { SceneContext } from './context';

/** Daftar nama item untuk ringkasan, dengan salinan yang sama digabung: "Ramuan ×2, Pedang Besi". */
function itemList(ids: readonly string[], content: ContentIndex): string {
  const counts = new Map<string, number>();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts]
    .map(([id, count]) => `${content.item(id).name}${count > 1 ? ` ×${count}` : ''}`)
    .join(', ');
}

/** Layar menang atau kalah dengan ringkasan run: apa yang dibawa pulang, atau apa yang hilang. Lalu kembali ke desa. */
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
  const heading = createLabel(ending ? ending.name : won ? 'Pulang' : 'Kalah', {
    size: ending ? 104 : 130,
    bold: true,
    color: won ? COLORS.success : COLORS.danger,
  });
  if (heading.width > DESIGN_WIDTH - 200) heading.scale.set((DESIGN_WIDTH - 200) / heading.width);
  heading.position.set(centerX, 190);

  const atEnd = state.depth >= region.length;
  const endsWithBoss =
    region.finalCardId !== undefined && session.content.card(region.finalCardId).kind === 'monster';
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

  // Hero di profil sesudah run ini, dibanding saat berangkat.
  const before = state.departure.hero;
  const after = heroAfterRun(state);
  const { gained, lost } = itemChanges(before, after);
  // Bahan run ini: pulang memindahkannya ke gudang, kalah membuangnya.
  const materials = session.content.db.materials
    .filter((material) => (state.hero.materials[material.id] ?? 0) > 0)
    .map((material) => `${material.name} ×${state.hero.materials[material.id]}`)
    .join(', ');
  const summaryLines = [
    won
      ? `Dibawa pulang: level ${after.level}, ${after.perks.length} perk, ${after.coins} koin`
      : 'Semua yang didapat di run ini hilang.',
    ...(won ? [] : [`${after.name} kembali ke level ${after.level} dengan ${after.coins} koin.`]),
    ...(gained.length > 0 ? [`Barang baru: ${itemList(gained, session.content)}`] : []),
    ...(lost.length > 0 ? [`Barang terpakai: ${itemList(lost, session.content)}`] : []),
    ...(materials === ''
      ? []
      : [won ? `Bahan ke gudang: ${materials}` : `Bahan yang hilang: ${materials}`]),
    `Kartu diambil: ${state.stats.cardsTaken}  ·  Monster dikalahkan: ${state.stats.monstersDefeated}`,
  ];
  // Baris disusun menurut tingginya, karena daftar bahan yang panjang bisa terlipat.
  let lineTop = 408;
  const summary = summaryLines.map((line) => {
    const label = createLabel(line, { size: 44, wrapWidth: 1600 });
    label.position.set(centerX, lineTop + label.height / 2);
    lineTop += label.height + 14;
    return label;
  });

  const seed = createLabel(`Seed: ${state.seed}`, { size: 38, color: COLORS.textMuted });
  seed.position.set(centerX, Math.max(790, lineTop + 30));

  // Seed tetap tampil supaya run bisa dilaporkan; `?seed=` di alamat halaman dipakai run berikutnya.
  const home = createButton('Kembali ke desa', () => context.goTo('village'), { width: 520 });
  home.position.set(centerX, 930);

  view.addChild(
    createBackdrop(won ? 0x16261c : 0x2a1618),
    heading,
    subtitle,
    ...summary,
    seed,
    home,
  );
  return { view };
}
