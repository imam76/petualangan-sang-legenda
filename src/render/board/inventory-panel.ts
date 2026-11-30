import { Container } from 'pixi.js';
import {
  type Action,
  type ActionResult,
  BAG_LIMIT,
  type ContentIndex,
  describeCondition,
  EQUIP_SLOTS,
  type EquipSlot,
  type GameState,
  heroStats,
  INVENTORY_LIMIT,
  passiveAwake,
  RELIC_LIMIT,
  relicCount,
  weaponDiceOf,
} from '../../core';
import { destroyView } from '../destroy';
import { PortraitView } from '../portrait';
import { COLORS, CURSE_COLOR } from '../theme';
import { createButton, createLabel } from '../ui';
import { createModal, createRow, itemColor, itemTag, type RowSpec } from './panel-kit';

const PANEL = { width: 1760, height: 980 };
const COLUMN_WIDTH = 810;
const ROW_HEIGHT = 88;
const ROW_GAP = 10;

const SLOT_LABELS: Record<EquipSlot, string> = {
  weapon: 'Senjata',
  armor: 'Zirah',
  accessory: 'Aksesori',
};

const STAT_LABELS = {
  strength: 'Kekuatan',
  agility: 'Kelincahan',
  wit: 'Akal',
  charisma: 'Karisma',
} as const;

/**
 * Tas dan perlengkapan (#22): lihat, pasang, lepas, dan buang. Tiap tombol
 * mengirim action ke core dan menampilkan alasan kalau ditolak; panel digambar
 * ulang dari state setiap kali berubah, jadi tidak pernah menyimpan salinannya sendiri.
 */
export class InventoryPanel {
  readonly view: Container;

  readonly #content: ContentIndex;
  readonly #body: Container;
  readonly #dispatch: (action: Action) => ActionResult;
  readonly #message;
  readonly #sections = new Container();

  constructor(
    content: ContentIndex,
    handlers: { dispatch: (action: Action) => ActionResult; onClose: () => void },
  ) {
    this.#content = content;
    this.#dispatch = handlers.dispatch;
    const modal = createModal(PANEL.width, PANEL.height, 'inventory-panel', handlers.onClose);
    this.view = modal.view;
    this.#body = modal.body;

    const close = createButton('Tutup', handlers.onClose, { width: 220, height: 70, size: 34 });
    close.position.set(PANEL.width - 140, 62);
    this.#message = createLabel('', {
      size: 28,
      color: COLORS.textMuted,
      align: 'left',
      wrapWidth: PANEL.width - 120,
    });
    this.#message.position.set(60, PANEL.height - 40);
    this.#body.addChild(this.#sections, close, this.#message);
  }

  /** Gambar ulang seluruh isi dari `state`. Pesan terakhir dipertahankan kalau `keepMessage`. */
  sync(state: GameState, keepMessage = false): void {
    for (const child of this.#sections.removeChildren()) destroyView(child as Container);
    if (!keepMessage)
      this.#message.text = 'Pilih Pasang, Lepas, atau Buang. Item terkutuk tidak bisa dilepas.';
    const { hero } = state;
    const content = this.#content;

    // Identitas dan stat
    const portrait = new PortraitView(48);
    portrait.set(hero.portrait);
    portrait.view.position.set(96, 74);
    const klass = hero.classId ? content.class(hero.classId).name : 'Tanpa kelas';
    const background = hero.backgroundId ? content.background(hero.backgroundId).name : null;
    const name = createLabel(`${hero.name}  ·  Lv ${hero.level}`, {
      size: 42,
      bold: true,
      color: COLORS.gold,
      align: 'left',
    });
    name.position.set(170, 50);
    const sub = createLabel([klass, background].filter(Boolean).join(' · '), {
      size: 26,
      color: COLORS.textMuted,
      align: 'left',
    });
    sub.position.set(170, 92);

    const effective = heroStats(hero, content);
    const statLine = (Object.keys(STAT_LABELS) as (keyof typeof STAT_LABELS)[])
      .map((stat) => {
        const bonus = effective[stat] - hero.stats[stat];
        const suffix = bonus === 0 ? '' : bonus > 0 ? ` (+${bonus})` : ` (${bonus})`;
        return `${STAT_LABELS[stat]} ${effective[stat]}${suffix}`;
      })
      .join('   ');
    const stats = createLabel(statLine, { size: 28, align: 'left' });
    stats.position.set(700, 50);
    const dice = createLabel(
      `Dadu serang ${weaponDiceOf(hero, content)}   ·   Koin ${hero.coins}`,
      {
        size: 28,
        align: 'left',
        color: COLORS.textMuted,
      },
    );
    dice.position.set(700, 92);
    this.#sections.addChild(portrait.view, name, sub, stats, dice);

    // Kolom kiri: perlengkapan dan tas cadangan
    let y = 150;
    const left = 40;
    const right = left + COLUMN_WIDTH + 40;
    y = this.#section(
      left,
      y,
      'Perlengkapan terpasang',
      EQUIP_SLOTS.map((slot) => this.#slotRow(state, slot)),
    );
    this.#section(
      left,
      y + 14,
      `Tas cadangan (${hero.bag.length}/${BAG_LIMIT})`,
      hero.bag.length === 0
        ? [{ title: 'Kosong', titleColor: COLORS.textMuted }]
        : hero.bag.map((itemId) => this.#bagRow(state, itemId)),
    );

    // Kolom kanan: jimat, habis pakai, dan perk
    let ry = 150;
    ry = this.#section(
      right,
      ry,
      `Jimat (${relicCount(hero, content)}/${RELIC_LIMIT})`,
      hero.items.length === 0
        ? [{ title: 'Kosong', titleColor: COLORS.textMuted }]
        : hero.items.map((itemId) => this.#discardRow(state, itemId)),
      true,
    );
    ry = this.#section(
      right,
      ry + 14,
      `Habis pakai (${hero.consumables.length}/${INVENTORY_LIMIT})`,
      hero.consumables.length === 0
        ? [{ title: 'Kosong', titleColor: COLORS.textMuted }]
        : hero.consumables.map((itemId) => this.#discardRow(state, itemId)),
      true,
    );
    const perkNames = hero.perks.map((id) => content.perk(id).name);
    const perkLine = createLabel(
      perkNames.length > 0
        ? `Perk: ${perkNames.join(', ')}`
        : 'Belum punya perk. Naik level untuk memilih.',
      { size: 24, color: COLORS.textMuted, align: 'left', wrapWidth: COLUMN_WIDTH },
    );
    perkLine.anchor.set(0, 0);
    perkLine.position.set(right, ry + 20);
    this.#sections.addChild(perkLine);
  }

  /** Judul bagian lalu baris-barisnya; mengembalikan y di bawah baris terakhir. */
  #section(x: number, y: number, title: string, rows: readonly RowSpec[], compact = false): number {
    const heading = createLabel(title, { size: 30, bold: true, color: COLORS.gold, align: 'left' });
    heading.position.set(x, y + 14);
    this.#sections.addChild(heading);
    let top = y + 44;
    const minHeight = compact ? 78 : ROW_HEIGHT;
    for (const spec of rows) {
      const row = createRow(COLUMN_WIDTH, spec.description || spec.buttons ? minHeight : 56, spec);
      row.view.position.set(x, top);
      this.#sections.addChild(row.view);
      top += row.height + ROW_GAP;
    }
    return top;
  }

  #act(action: Action): void {
    const result = this.#dispatch(action);
    if (!result.ok) this.#message.text = result.error.message;
  }

  #slotRow(state: GameState, slot: EquipSlot): RowSpec {
    const itemId = state.hero.equipment[slot];
    if (itemId === null) {
      return { title: `${SLOT_LABELS[slot]}: kosong`, titleColor: COLORS.textMuted };
    }
    const item = this.#content.item(itemId);
    return {
      title: `${SLOT_LABELS[slot]}: ${item.name}`,
      titleColor: itemColor(item),
      tag: itemTag(item),
      ...(item.description ? { description: item.description } : {}),
      buttons: [
        {
          text: 'Lepas',
          dimmed: item.cursed === true,
          onTap: () => this.#act({ type: 'unequip', slot }),
        },
      ],
    };
  }

  #bagRow(state: GameState, itemId: string): RowSpec {
    const item = this.#content.item(itemId);
    const current =
      item.kind === 'weapon' || item.kind === 'armor' || item.kind === 'accessory'
        ? state.hero.equipment[item.kind]
        : null;
    const blocked = current !== null && this.#content.item(current).cursed === true;
    return {
      title: item.name,
      titleColor: itemColor(item),
      tag: itemTag(item),
      ...(item.description ? { description: item.description } : {}),
      buttons: [
        { text: 'Pasang', dimmed: blocked, onTap: () => this.#act({ type: 'equip', itemId }) },
        {
          text: 'Buang',
          dimmed: item.cursed === true,
          accent: COLORS.danger,
          onTap: () => this.#act({ type: 'discard', itemId }),
        },
      ],
    };
  }

  #discardRow(state: GameState, itemId: string): RowSpec {
    const item = this.#content.item(itemId);
    // Kemampuan yang masih tertidur disebut beserta syarat bangunnya.
    const asleep =
      item.activeWhen !== undefined && !passiveAwake(state.hero, item)
        ? `Masih tertidur. ${describeCondition(item.activeWhen, this.#content)}.`
        : null;
    const description = [item.description, asleep].filter(Boolean).join(' ');
    return {
      title: item.name,
      titleColor: itemColor(item),
      tag: itemTag(item),
      ...(description ? { description } : {}),
      // Benda cerita tidak bisa dibuang, jadi tidak diberi tombol.
      buttons:
        item.keepsake === true
          ? []
          : [
              {
                text: 'Buang',
                dimmed: item.cursed === true,
                accent: item.cursed === true ? CURSE_COLOR : COLORS.danger,
                onTap: () => this.#act({ type: 'discard', itemId }),
              },
            ],
    };
  }

  /** Tampilkan satu kalimat di bagian bawah panel. */
  say(text: string): void {
    this.#message.text = text;
  }

  destroy(): void {
    destroyView(this.view);
  }
}
