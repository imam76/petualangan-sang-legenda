import { Container, Graphics } from 'pixi.js';
import type { ContentIndex, PerkDef } from '../../core';
import { destroyView } from '../destroy';
import { COLORS, RARITY_COLORS } from '../theme';
import { createLabel } from '../ui';
import { createModal } from './panel-kit';

const PANEL = { width: 1600, height: 760 };
const CARD = { width: 470, height: 430, gap: 34 };

/**
 * Layar pilih perk saat naik level (#20). Menampilkan perk yang ditawarkan
 * (dibaca dari `state.perkOffer`) dan menunggu satu dipilih; tidak bisa
 * ditutup, karena core menahan semua action lain sampai perk dipilih.
 */
export class PerkPanel {
  readonly view: Container;

  readonly #cards: Container[] = [];

  constructor(
    offer: readonly string[],
    level: number,
    content: ContentIndex,
    classNameOf: (classId: string) => string,
    handlers: { onChoose: (perkId: string) => void },
  ) {
    const modal = createModal(PANEL.width, PANEL.height, 'perk-panel');
    this.view = modal.view;
    const body = modal.body;

    const title = createLabel(`Naik level! Level ${level}`, {
      size: 66,
      bold: true,
      color: COLORS.gold,
    });
    title.position.set(PANEL.width / 2, 78);
    const subtitle = createLabel('Pilih satu perk. Efeknya langsung berlaku.', {
      size: 32,
      color: COLORS.textMuted,
    });
    subtitle.position.set(PANEL.width / 2, 142);
    body.addChild(title, subtitle);

    const perks = offer.map((id) => content.perk(id));
    const totalWidth = perks.length * CARD.width + (perks.length - 1) * CARD.gap;
    const startX = (PANEL.width - totalWidth) / 2;
    perks.forEach((perk, index) => {
      const card = this.#buildCard(perk, index, classNameOf, handlers.onChoose);
      card.position.set(startX + index * (CARD.width + CARD.gap), 200);
      body.addChild(card);
      this.#cards.push(card);
    });

    const hint = createLabel(
      perks.length > 1
        ? `Ketuk salah satu, atau tekan tombol 1 sampai ${perks.length}.`
        : 'Ketuk perk untuk memilihnya.',
      { size: 26, color: COLORS.textMuted },
    );
    hint.position.set(PANEL.width / 2, PANEL.height - 40);
    body.addChild(hint);
  }

  #buildCard(
    perk: PerkDef,
    index: number,
    classNameOf: (classId: string) => string,
    onChoose: (perkId: string) => void,
  ): Container {
    const rarity = RARITY_COLORS[perk.rarity];
    const card = new Container();
    card.label = `perk:${perk.id}`;
    const face = new Graphics();
    const draw = (hover: boolean) => {
      face
        .clear()
        .roundRect(0, 0, CARD.width, CARD.height, 22)
        .fill(hover ? COLORS.panelHover : 0x211a33)
        .stroke({ color: rarity.color, width: hover ? 7 : 4 });
    };
    draw(false);
    const ribbon = new Graphics()
      .roundRect(0, 0, CARD.width, 56, 22)
      .fill({ color: rarity.color, alpha: 0.28 });
    const rarityLabel = createLabel(rarity.label.toUpperCase(), {
      size: 26,
      bold: true,
      color: rarity.color,
      letterSpacing: 3,
    });
    rarityLabel.position.set(CARD.width / 2, 28);

    const number = createLabel(String(index + 1), {
      size: 30,
      bold: true,
      color: COLORS.textMuted,
    });
    number.position.set(CARD.width - 30, 28);

    const name = createLabel(perk.name, { size: 42, bold: true, wrapWidth: CARD.width - 50 });
    name.position.set(CARD.width / 2, 120);
    const description = createLabel(perk.description, {
      size: 31,
      color: COLORS.text,
      wrapWidth: CARD.width - 60,
    });
    description.anchor.set(0.5, 0);
    description.position.set(CARD.width / 2, 190);

    card.addChild(face, ribbon, rarityLabel, number, name, description);
    if (perk.classId !== undefined) {
      const tag = createLabel(`Khusus ${classNameOf(perk.classId)}`, {
        size: 26,
        bold: true,
        color: COLORS.gold,
      });
      tag.position.set(CARD.width / 2, CARD.height - 40);
      card.addChild(tag);
    }

    card.eventMode = 'static';
    card.cursor = 'pointer';
    card.on('pointerover', () => draw(true));
    card.on('pointerout', () => draw(false));
    card.on('pointertap', () => onChoose(perk.id));
    return card;
  }

  /** Pilih perk ke-`index` (dari 0), misalnya lewat papan tombol. Mengembalikan `false` kalau tidak ada. */
  chooseByIndex(index: number, onChoose: (perkId: string) => void): boolean {
    const card = this.#cards[index];
    if (!card) return false;
    onChoose(card.label.slice('perk:'.length));
    return true;
  }

  destroy(): void {
    destroyView(this.view);
  }
}
