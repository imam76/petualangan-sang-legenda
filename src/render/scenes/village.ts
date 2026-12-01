import { Container, Graphics, Sprite } from 'pixi.js';
import { villageRegions } from '../../core';
import { texture } from '../assets';
import { xpProgress } from '../board/describe';
import { materialIcon } from '../board/icons';
import { createModal, createRow } from '../board/panel-kit';
import { destroyView } from '../destroy';
import { DESIGN_WIDTH } from '../layout';
import { PortraitView } from '../portrait';
import type { Scene } from '../scene';
import { COLORS } from '../theme';
import { BarView, createBackdrop, createButton, createLabel } from '../ui';
import type { SceneContext } from './context';

/** Kolom ringkasan hero (kiri) dan kolom pilihan desa (kanan), dalam koordinat desain. */
const HERO_PANEL = { x: 170, y: 170, width: 640, height: 720 };
const HERO_X = HERO_PANEL.x + HERO_PANEL.width / 2;
const MENU_X = 1340;
const XP_BAR = { width: 460, height: 44 };
/** Panel gudang: kotak per bahan, sekian kolom. */
const STORAGE = { columns: 4, cellWidth: 250, cellHeight: 230, icon: 120 };

/**
 * Desa: markas di antara run. Hero berangkat dari sini ke wilayah pilihan dan
 * kembali ke sini saat run berakhir. Gudang menampilkan bahan yang dibawa pulang
 * (#69; menyimpan dan mengambil barang menyusul di #75). Toko dan Pengrajin
 * terlihat tetapi masih terkunci (#76, #77).
 */
export function createVillageScene(context: SceneContext): Scene {
  const view = new Container();
  const profile = context.profile;
  if (!profile) {
    // Desa butuh hero; tanpa profil, kembali ke layar judul untuk membuatnya.
    queueMicrotask(() => context.goTo('title'));
    return { view };
  }
  const { content } = context;
  const { hero } = profile;

  const title = createLabel('Desa', { size: 76, bold: true, color: COLORS.gold });
  title.position.set(DESIGN_WIDTH / 2, 80);

  // Kolom kiri: siapa hero ini sekarang.
  const panel = new Graphics()
    .roundRect(HERO_PANEL.x, HERO_PANEL.y, HERO_PANEL.width, HERO_PANEL.height, 30)
    .fill({ color: COLORS.panel, alpha: 0.85 })
    .stroke({ color: COLORS.gold, width: 4 });
  const portrait = new PortraitView(112);
  portrait.set(hero.portrait);
  portrait.view.position.set(HERO_X, 335);
  const name = createLabel(hero.name, { size: 56, bold: true });
  name.position.set(HERO_X, 540);
  const level = createLabel(`Level ${hero.level}  ·  ${hero.perks.length} perk`, {
    size: 38,
    color: COLORS.gold,
  });
  level.position.set(HERO_X, 612);
  const progress = xpProgress(hero.xp, hero.level, content.db.progression.xpToLevel);
  const xpBar = new BarView(XP_BAR.width, XP_BAR.height, COLORS.success);
  xpBar.set(progress.fraction);
  xpBar.view.position.set(HERO_X - XP_BAR.width / 2, 660);
  const xpText = createLabel(progress.text, { size: 30, color: COLORS.textMuted });
  xpText.position.set(HERO_X, 735);
  const coinIcon = new Sprite(texture('ikon/koin'));
  coinIcon.anchor.set(0.5);
  coinIcon.setSize(44, 44);
  const coins = createLabel(`${hero.coins} koin`, { size: 40, align: 'left' });
  const coinsWidth = 44 + 14 + coins.width;
  coinIcon.position.set(HERO_X - coinsWidth / 2 + 22, 810);
  coins.position.set(HERO_X - coinsWidth / 2 + 58, 810);

  // Kolom kanan: pilihan desa.
  const note = createLabel('', { size: 32, color: COLORS.textMuted, wrapWidth: 900 });
  note.position.set(MENU_X, 960);
  const adventure = createButton('Berpetualang', () => openRegions(), {
    width: 560,
    height: 120,
    size: 50,
  });
  adventure.label = 'adventure-button';
  adventure.position.set(MENU_X, 290);
  const storage = createButton('Gudang', () => openStorage(), { width: 560, height: 110 });
  storage.label = 'storage-button';
  storage.position.set(MENU_X, 450);
  const locked = (label: string, y: number) => {
    const button = createButton(label, () => (note.text = `${label} belum dibuka.`), {
      width: 560,
      height: 110,
      dimmed: true,
    });
    button.position.set(MENU_X, y);
    const caption = createLabel('Belum dibuka', { size: 28, color: COLORS.textMuted });
    caption.position.set(MENU_X, y + 78);
    return [button, caption];
  };

  const toTitle = createButton('Layar judul', () => context.goTo('title'), {
    width: 320,
    height: 80,
    size: 34,
  });
  toTitle.position.set(250, 990);

  view.addChild(
    createBackdrop(0x1c2219),
    title,
    panel,
    portrait.view,
    name,
    level,
    xpBar.view,
    xpText,
    coinIcon,
    coins,
    adventure,
    storage,
    ...locked('Toko', 610),
    ...locked('Pengrajin', 790),
    note,
    toTitle,
  );

  /** Pilihan tujuan: wilayah yang bisa dipilih dari desa, masing-masing dengan keterangannya. */
  const openRegions = () => {
    const rowWidth = 1040;
    let y = 130;
    const rows = villageRegions(content.db.regions).map((region) => {
      const row = createRow(rowWidth, 120, {
        title: region.name,
        ...(region.description === undefined ? {} : { description: region.description }),
        buttons: [
          {
            text: 'Berangkat',
            onTap: () => {
              context.startNewRun(region.id);
              context.goTo('run');
            },
          },
        ],
      });
      row.view.label = `region:${region.id}`;
      row.view.position.set(40, y);
      y += row.height + 24;
      return row.view;
    });
    // Tinggi panel mengikuti isinya: judul, baris wilayah, dan tombol kembali.
    const close = () => destroyView(modal.view);
    const modal = createModal(rowWidth + 80, y + 110, 'region-choice', close);
    const heading = createLabel('Pilih tujuan', { size: 56, bold: true, color: COLORS.gold });
    heading.position.set(modal.width / 2, 70);
    const back = createButton('Kembali', close, { width: 320, height: 84, size: 36 });
    back.position.set(modal.width / 2, y + 50);
    modal.body.addChild(heading, ...rows, back);
    view.addChild(modal.view);
  };

  /** Gudang: bahan yang tersimpan, urut seperti di data. Hanya dilihat. */
  const openStorage = () => {
    const stored = content.db.materials.flatMap((material) => {
      const count = profile.storage.materials[material.id] ?? 0;
      return count > 0 ? [{ material, count }] : [];
    });
    const width = STORAGE.columns * STORAGE.cellWidth + 80;
    const rowsHeight =
      stored.length === 0 ? 120 : Math.ceil(stored.length / STORAGE.columns) * STORAGE.cellHeight;
    const top = 150;
    const close = () => destroyView(modal.view);
    const modal = createModal(width, top + rowsHeight + 140, 'storage-panel', close);
    const heading = createLabel('Gudang', { size: 56, bold: true, color: COLORS.gold });
    heading.position.set(width / 2, 70);
    modal.body.addChild(heading);
    if (stored.length === 0) {
      const empty = createLabel(
        'Gudang masih kosong. Bahan yang dibawa pulang tersimpan di sini.',
        {
          size: 34,
          color: COLORS.textMuted,
          wrapWidth: width - 120,
        },
      );
      empty.position.set(width / 2, top + 50);
      modal.body.addChild(empty);
    }
    stored.forEach(({ material, count }, index) => {
      const x = 40 + (index % STORAGE.columns) * STORAGE.cellWidth + STORAGE.cellWidth / 2;
      const y = top + Math.floor(index / STORAGE.columns) * STORAGE.cellHeight;
      const icon = materialIcon(material.id, STORAGE.icon);
      icon.position.set(x, y + STORAGE.icon / 2);
      const name = createLabel(material.name, { size: 32 });
      name.position.set(x, y + STORAGE.icon + 30);
      const amount = createLabel(`×${count}`, { size: 34, bold: true, color: COLORS.gold });
      amount.position.set(x, y + STORAGE.icon + 72);
      icon.label = `storage:${material.id}`;
      modal.body.addChild(icon, name, amount);
    });
    const back = createButton('Kembali', close, { width: 320, height: 84, size: 36 });
    back.position.set(width / 2, top + rowsHeight + 60);
    modal.body.addChild(back);
    view.addChild(modal.view);
  };

  return { view };
}
