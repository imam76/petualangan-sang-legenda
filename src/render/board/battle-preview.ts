import { Container, Graphics } from 'pixi.js';
import type { BattlePreview, ContentIndex, MonsterDef } from '../../core';
import { DESIGN_HEIGHT, DESIGN_WIDTH } from '../layout';
import { CARD_COLORS, COLORS } from '../theme';
import { createButton, createLabel } from '../ui';
import { drawIcon } from './icons';

const PANEL = { width: 1240, height: 640 };

type Look = 'monster' | 'elite' | 'boss';

/** Kartu monster kecil untuk pratinjau: jenis, ikon, nama, HP, dan angka serangan. */
function miniCard(monster: MonsterDef, scale: number): Container {
  const look: Look = monster.tier === 'normal' ? 'monster' : monster.tier;
  const colors = CARD_COLORS[look];
  const card = new Container();
  const w = 230;
  const h = 290;
  const body = new Graphics()
    .roundRect(-w / 2, -h / 2, w, h, 22)
    .fill(colors.base)
    .stroke({ color: look === 'monster' ? COLORS.textMuted : colors.icon, width: 4 });
  const band = new Graphics().roundRect(-w / 2, -h / 2, w, 46, 22).fill(colors.band);
  const kind = createLabel(look === 'monster' ? 'MONSTER' : look.toUpperCase(), {
    size: 24,
    bold: true,
    letterSpacing: 3,
  });
  kind.position.set(0, -h / 2 + 23);
  const icon = drawIcon(look, colors.icon, colors.base);
  icon.position.set(0, -42);
  icon.scale.set(1.05);
  const name = createLabel(monster.name, { size: 28, bold: true, wrapWidth: w - 24 });
  name.position.set(0, 52);
  const stats = createLabel(`HP ${monster.maxHp}   Serang ${monster.attack}`, {
    size: 26,
    color: colors.icon,
    bold: true,
  });
  stats.position.set(0, 108);
  card.addChild(body, band, kind, icon, name, stats);
  card.scale.set(scale);
  return card;
}

/**
 * Pratinjau sebelum battle: musuh utama dan siapa yang menyusul di ronde ke-2.
 * Pemain mengonfirmasi untuk memulai battle, atau membatalkan dan memilih kartu
 * lain. Isinya dibaca dari `previewBattle` di core, yang juga dipakai saat
 * battle benar-benar dimulai, jadi keduanya selalu cocok.
 */
export class BattlePreviewPanel {
  readonly view = new Container();

  constructor(
    preview: BattlePreview,
    content: ContentIndex,
    handlers: { onConfirm: () => void; onCancel: () => void },
  ) {
    this.view.label = 'battle-preview';
    const dim = new Graphics()
      .rect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT)
      .fill({ color: 0x07040a, alpha: 0.78 });
    dim.eventMode = 'static';
    dim.on('pointertap', handlers.onCancel);

    const centerX = DESIGN_WIDTH / 2;
    const centerY = DESIGN_HEIGHT / 2;
    const panel = new Graphics()
      .roundRect(
        centerX - PANEL.width / 2,
        centerY - PANEL.height / 2,
        PANEL.width,
        PANEL.height,
        30,
      )
      .fill(COLORS.panel)
      .stroke({ color: COLORS.gold, width: 5 });
    // Panel menyerap ketukan supaya tidak menembus ke latar yang membatalkan.
    panel.eventMode = 'static';

    const top = centerY - PANEL.height / 2;
    const title = createLabel('Lawan monster ini?', { size: 56, bold: true, color: COLORS.gold });
    title.position.set(centerX, top + 56);

    const main = content.monster(preview.main.monsterId);
    const helpers = preview.reinforcements.map((pending) => content.monster(pending.monsterId));
    const mainCard = miniCard(main, 1);
    const mainX = helpers.length > 0 ? centerX - 330 : centerX;
    mainCard.position.set(mainX, centerY - 36);
    const mainCaption = createLabel('Melawan Anda dari ronde 1', {
      size: 26,
      color: COLORS.textMuted,
    });
    mainCaption.position.set(mainX, centerY - 36 + 170);
    this.view.addChild(dim, panel, title, mainCard, mainCaption);

    if (helpers.length > 0) {
      const heading = createLabel('Menyusul di ronde 2', {
        size: 32,
        bold: true,
        color: COLORS.danger,
      });
      heading.position.set(centerX + 220, top + 130);
      this.view.addChild(heading);
      const spacing = 220;
      const startX = centerX + 220 - ((helpers.length - 1) * spacing) / 2;
      helpers.forEach((monster, index) => {
        const card = miniCard(monster, 0.8);
        card.position.set(startX + index * spacing, centerY - 36);
        const label = createLabel('Bala bantuan', { size: 24, color: COLORS.textMuted });
        label.position.set(startX + index * spacing, centerY - 36 + 150);
        this.view.addChild(card, label);
      });
    } else {
      const alone = createLabel('Tidak ada bala bantuan.', { size: 30, color: COLORS.success });
      alone.position.set(centerX + 320, centerY - 36);
      this.view.addChild(alone);
    }

    const fight = createButton('Lawan!', handlers.onConfirm, { width: 360, height: 100 });
    fight.position.set(centerX + 200, top + PANEL.height - 80);
    const cancel = createButton('Batal', handlers.onCancel, { width: 360, height: 100 });
    cancel.position.set(centerX - 200, top + PANEL.height - 80);
    this.view.addChild(fight, cancel);
  }
}
