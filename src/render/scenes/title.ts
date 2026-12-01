import { Container, Sprite } from 'pixi.js';
import { texture } from '../assets';
import { createModal } from '../board/panel-kit';
import { destroyView } from '../destroy';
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

  const { profile, hasSave } = context;
  const canContinue = hasSave || profile !== null;
  const message = createLabel(context.profileProblem ?? '', {
    size: 34,
    color: COLORS.danger,
    wrapWidth: 1200,
  });
  message.position.set(centerX, 960);

  // Hero baru menggantikan hero lama, jadi pemain diminta yakin dulu. Profil baru benar-benar
  // diganti di layar buat hero; kembali dari sana tidak mengubah apa pun.
  const confirmReplace = () => {
    const lines = [
      profile
        ? `Hero baru akan menggantikan ${profile.hero.name} (level ${profile.hero.level}) beserta barang dan koinnya.`
        : '',
      hasSave ? 'Run yang belum selesai ikut dibuang.' : '',
    ].filter((line) => line !== '');
    const close = () => destroyView(modal.view);
    const modal = createModal(1100, 440, 'confirm-new-hero', close);
    const heading = createLabel('Ganti hero?', { size: 60, bold: true, color: COLORS.gold });
    heading.position.set(modal.width / 2, 80);
    const body = createLabel(lines.join(' '), { size: 36, wrapWidth: modal.width - 120 });
    body.position.set(modal.width / 2, 190);
    const replace = createButton('Ganti hero', () => context.goTo('create'), {
      width: 380,
      accent: COLORS.danger,
    });
    replace.position.set(modal.width / 2 - 220, 350);
    const cancel = createButton('Batal', close, { width: 380 });
    cancel.position.set(modal.width / 2 + 220, 350);
    modal.body.addChild(heading, body, replace, cancel);
    view.addChild(modal.view);
  };

  const start = createButton(canContinue ? 'Hero baru' : 'Mulai', () =>
    canContinue ? confirmReplace() : context.goTo('create'),
  );
  start.label = 'new-hero-button';
  // Dengan run tersimpan atau hero di profil, "Lanjutkan" menjadi pilihan utama dan "Hero baru" bergeser ke samping.
  start.position.set(canContinue ? centerX + 240 : centerX, 780);

  view.addChild(createBackdrop(0x1b1428), emblem, title, start, message);

  if (canContinue) {
    let busy = false;
    const resume = createButton('Lanjutkan', () => {
      if (busy) return;
      busy = true;
      void context.continueRun().then((result) => {
        busy = false;
        if (result.ok) context.goTo(result.scene);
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
