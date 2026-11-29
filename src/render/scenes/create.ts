import { Container, Graphics } from 'pixi.js';
import {
  createGame,
  HERO_NAME_MAX_LENGTH,
  type HeroStart,
  PORTRAIT_LAYERS,
  type Portrait,
  type PortraitLayer,
} from '../../core';
import { DESIGN_WIDTH } from '../layout';
import { PortraitView } from '../portrait';
import type { Scene } from '../scene';
import { TextField } from '../text-input';
import { COLORS } from '../theme';
import { createBackdrop, createButton, createLabel } from '../ui';
import type { SceneContext } from './context';

const LAYER_LABELS: Record<PortraitLayer, string> = {
  skin: 'Warna kulit',
  face: 'Bentuk wajah',
  outfit: 'Pakaian',
  hair: 'Rambut',
  accessory: 'Hiasan',
};

const STAT_NAMES = [
  ['strength', 'Kekuatan'],
  ['agility', 'Kelincahan'],
  ['wit', 'Akal'],
  ['charisma', 'Karisma'],
] as const;

interface Draft {
  name: string;
  classId: string;
  backgroundId: string;
  portrait: Record<PortraitLayer, string>;
}

/**
 * Layar buat hero (#25): nama, kelas, latar belakang, dan tampilan berlapis.
 * Pilihannya menjadi `HeroStart` untuk run baru, dan ringkasan stat di layar
 * dihitung oleh `createGame` yang sama, jadi selalu cocok dengan hero yang akan dimainkan.
 */
export function createCreateScene(context: SceneContext): Scene {
  const { content } = context;
  const view = new Container();
  const centerX = DESIGN_WIDTH / 2;
  const regionId = content.db.regions[0]?.id ?? '';

  const partsOf = (layer: PortraitLayer) =>
    content.db.portraitParts.filter((p) => p.layer === layer);
  const defaults = (): Draft => ({
    name: '',
    classId: content.db.classes[0]?.id ?? '',
    backgroundId: content.db.backgrounds[0]?.id ?? '',
    portrait: Object.fromEntries(
      PORTRAIT_LAYERS.map((layer) => [layer, partsOf(layer)[0]?.id ?? '']),
    ) as Record<PortraitLayer, string>,
  });

  const toHero = (draft: Draft): HeroStart => ({
    name: draft.name,
    classId: draft.classId,
    backgroundId: draft.backgroundId,
    portrait: draft.portrait as Portrait,
  });
  const valid = (draft: Draft) => {
    try {
      createGame({ seed: 'pratinjau', regionId, hero: toHero(draft) }, content);
      return true;
    } catch {
      return false;
    }
  };

  // Mulai dari hero terakhir kalau masih cocok dengan konten.
  let draft = defaults();
  const saved = context.heroDraft;
  if (saved?.classId && saved.backgroundId && saved.portrait) {
    const restored: Draft = {
      name: saved.name ?? '',
      classId: saved.classId,
      backgroundId: saved.backgroundId,
      portrait: { ...saved.portrait },
    };
    if (valid(restored)) draft = restored;
  }

  const title = createLabel('Buat hero', { size: 76, bold: true, color: COLORS.gold });
  title.position.set(centerX, 66);

  // Kolom kiri: potret, nama, dan ringkasan
  const portrait = new PortraitView(160);
  portrait.view.position.set(330, 290);
  const frame = new Graphics().circle(330, 290, 160).stroke({ color: COLORS.gold, width: 6 });
  const shuffle = createButton(
    'Acak tampilan',
    () => {
      for (const layer of PORTRAIT_LAYERS) {
        const options = partsOf(layer);
        draft.portrait[layer] = options[Math.floor(Math.random() * options.length)]?.id ?? '';
      }
      refresh();
    },
    { width: 360, height: 72, size: 32 },
  );
  shuffle.position.set(330, 520);

  const nameLabel = createLabel('Nama hero', { size: 30, color: COLORS.textMuted });
  nameLabel.position.set(330, 610);
  const nameField = new TextField({
    width: 480,
    height: 84,
    value: draft.name,
    placeholder: 'Ketuk untuk menulis nama',
    maxLength: HERO_NAME_MAX_LENGTH,
    onChange: (value) => {
      draft.name = value;
      refreshSummary();
    },
  });
  nameField.view.position.set(330, 685);

  const summary = createLabel('', {
    size: 28,
    align: 'left',
    wrapWidth: 480,
    color: COLORS.text,
  });
  summary.anchor.set(0, 0);
  summary.position.set(90, 770);

  // Kolom tengah: lapis portrait
  const looksHeading = createLabel('Tampilan', {
    size: 40,
    bold: true,
    color: COLORS.gold,
    align: 'left',
  });
  looksHeading.position.set(700, 170);
  const looks = new Container();
  looks.position.set(700, 0);

  // Kolom kanan: kelas dan latar belakang
  const choices = new Container();
  choices.position.set(1330, 0);

  const refreshSummary = () => {
    const hero = createGame({ seed: 'pratinjau', regionId, hero: toHero(draft) }, content).hero;
    const stat = (index: number) => {
      const entry = STAT_NAMES[index];
      return entry ? `${entry[1]} ${hero.stats[entry[0]]}` : '';
    };
    const skills = hero.skills.map((id) => content.skill(id).name).join(', ');
    summary.text = `HP ${hero.maxHp}  ·  ${stat(0)}  ·  ${stat(1)}\n${stat(2)}  ·  ${stat(3)}\nSkill: ${skills}`;
  };

  const rebuildLooks = () => {
    for (const child of looks.removeChildren()) child.destroy({ children: true });
    PORTRAIT_LAYERS.forEach((layer, index) => {
      const y = 250 + index * 104;
      const options = partsOf(layer);
      const at = Math.max(
        0,
        options.findIndex((option) => option.id === draft.portrait[layer]),
      );
      const label = createLabel(LAYER_LABELS[layer], {
        size: 30,
        color: COLORS.textMuted,
        align: 'left',
      });
      label.position.set(0, y - 36);
      const name = createLabel(options[at]?.name ?? '', { size: 34, bold: true, wrapWidth: 300 });
      name.position.set(300, y + 24);
      const step = (delta: number) => () => {
        const next = options[(at + delta + options.length) % options.length];
        if (next) draft.portrait[layer] = next.id;
        refresh();
      };
      const previous = createButton('<', step(-1), { width: 70, height: 64, size: 40 });
      previous.position.set(130, y + 24);
      const following = createButton('>', step(1), { width: 70, height: 64, size: 40 });
      following.position.set(470, y + 24);
      looks.addChild(label, name, previous, following);
    });
  };

  const rebuildChoices = () => {
    for (const child of choices.removeChildren()) child.destroy({ children: true });
    const heading = (text: string, y: number) => {
      const label = createLabel(text, { size: 40, bold: true, color: COLORS.gold, align: 'left' });
      label.position.set(0, y);
      choices.addChild(label);
    };
    heading('Kelas', 170);
    let y = 250;
    for (const def of content.db.classes) {
      const button = createButton(
        def.name,
        () => {
          draft.classId = def.id;
          refresh();
        },
        { width: 520, height: 70, size: 34, selected: def.id === draft.classId },
      );
      button.position.set(260, y);
      choices.addChild(button);
      y += 80;
    }
    const classText = createLabel(content.class(draft.classId).description, {
      size: 25,
      color: COLORS.textMuted,
      align: 'left',
      wrapWidth: 520,
    });
    classText.anchor.set(0, 0);
    classText.position.set(0, y - 4);
    choices.addChild(classText);

    y = 520;
    heading('Latar belakang', y - 70);
    for (const def of content.db.backgrounds) {
      const button = createButton(
        def.name,
        () => {
          draft.backgroundId = def.id;
          refresh();
        },
        { width: 520, height: 66, size: 32, selected: def.id === draft.backgroundId },
      );
      button.position.set(260, y);
      choices.addChild(button);
      y += 74;
    }
    const backgroundText = createLabel(content.background(draft.backgroundId).description, {
      size: 25,
      color: COLORS.textMuted,
      align: 'left',
      wrapWidth: 520,
    });
    backgroundText.anchor.set(0, 0);
    backgroundText.position.set(0, y + 2);
    choices.addChild(backgroundText);
  };

  const refresh = () => {
    portrait.set(draft.portrait as Portrait);
    rebuildLooks();
    rebuildChoices();
    refreshSummary();
  };

  const back = createButton('Kembali', () => context.goTo('title'), {
    width: 360,
    height: 90,
    size: 40,
  });
  back.position.set(300, 1000);
  const begin = createButton(
    'Mulai petualangan',
    () => {
      const hero = toHero({ ...draft, name: nameField.value });
      context.rememberHero(hero);
      context.startNewRun(undefined, hero);
      context.goTo('run');
    },
    { width: 560, height: 90, size: 42 },
  );
  begin.label = 'begin-button';
  begin.position.set(1560, 1000);

  view.addChild(
    createBackdrop(0x1b1428),
    title,
    portrait.view,
    frame,
    shuffle,
    nameLabel,
    nameField.view,
    summary,
    looksHeading,
    looks,
    choices,
    back,
    begin,
  );
  refresh();

  return {
    view,
    update: (deltaMs) => nameField.update(deltaMs),
    destroy: () => nameField.destroy(),
  };
}
