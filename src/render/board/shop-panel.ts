import { Container } from 'pixi.js';
import {
  type Action,
  type ActionResult,
  type ContentIndex,
  cursedCarried,
  type GameState,
  healPrice,
  heroStat,
  stockPrice,
  uncursePrice,
} from '../../core';
import { destroyView } from '../destroy';
import { COLORS, CURSE_COLOR } from '../theme';
import { createButton, createLabel } from '../ui';
import { createModal, createRow, itemColor, itemTag, type RowSpec } from './panel-kit';

const PANEL = { width: 1500, height: 980 };
const ROW_WIDTH = PANEL.width - 120;

/**
 * Toko pedagang (#23). Dibaca dari `state.shop`: stoknya sudah ditetapkan saat
 * toko dibuka. Pembelian yang tidak bisa (koin kurang, tidak ada tempat)
 * tetap bisa ditekan, dan alasan dari core ditampilkan di bawah.
 */
export class ShopPanel {
  readonly view: Container;

  readonly #content: ContentIndex;
  readonly #dispatch: (action: Action) => ActionResult;
  readonly #sections = new Container();
  readonly #message;
  readonly #handlers: { onBag: () => void; onLeave: () => void };

  constructor(
    content: ContentIndex,
    title: string,
    handlers: {
      dispatch: (action: Action) => ActionResult;
      onBag: () => void;
      onLeave: () => void;
    },
  ) {
    this.#content = content;
    this.#dispatch = handlers.dispatch;
    this.#handlers = handlers;
    const modal = createModal(PANEL.width, PANEL.height, 'shop-panel');
    this.view = modal.view;

    const heading = createLabel(title, { size: 60, bold: true, color: COLORS.gold, align: 'left' });
    heading.position.set(60, 64);
    this.#message = createLabel('', {
      size: 28,
      color: COLORS.textMuted,
      align: 'left',
      wrapWidth: PANEL.width - 120,
    });
    this.#message.position.set(60, PANEL.height - 130);
    modal.body.addChild(heading, this.#sections, this.#message);
  }

  /** Gambar ulang dari `state`. `keepMessage` mempertahankan pesan terakhir (misalnya penolakan). */
  sync(state: GameState, keepMessage = false): void {
    for (const child of this.#sections.removeChildren()) destroyView(child as Container);
    const { hero, shop } = state;
    const content = this.#content;
    if (!shop) return;
    if (!keepMessage) {
      const discount = Math.min(
        content.db.shop.maxDiscountPercent,
        heroStat(hero, content, 'charisma') * content.db.shop.charismaDiscountPercent,
      );
      this.#message.text =
        discount > 0
          ? `Karisma Anda memberi potongan ${discount}% untuk semua harga di sini.`
          : 'Karisma yang lebih tinggi memberi potongan harga.';
    }

    const coins = createLabel(`Koin ${hero.coins}`, {
      size: 40,
      bold: true,
      color: COLORS.gold,
    });
    coins.position.set(PANEL.width - 240, 64);
    this.#sections.addChild(coins);

    let y = 130;
    const place = (spec: RowSpec, minHeight = 92) => {
      const row = createRow(ROW_WIDTH, minHeight, spec);
      row.view.position.set(60, y);
      this.#sections.addChild(row.view);
      y += row.height + 10;
    };

    shop.stock.forEach((entry, index) => {
      const item = content.item(entry.itemId);
      const price = stockPrice(state, content, index) ?? item.price;
      place({
        title: item.name,
        titleColor: entry.sold ? COLORS.textMuted : itemColor(item),
        tag: itemTag(item),
        ...(item.description ? { description: item.description } : {}),
        trailing: entry.sold ? 'Terjual' : `${price} koin`,
        trailingColor: entry.sold
          ? COLORS.textMuted
          : hero.coins >= price
            ? COLORS.gold
            : COLORS.danger,
        buttons: entry.sold
          ? []
          : [
              {
                text: 'Beli',
                dimmed: hero.coins < price,
                onTap: () => this.#act({ type: 'buy', index }),
              },
            ],
      });
    });

    const heal = healPrice(state, content);
    place(
      {
        title: `Pulihkan ${content.db.shop.healAmount} HP`,
        description: `HP Anda ${hero.hp} / ${hero.maxHp}.`,
        trailing: hero.hp >= hero.maxHp ? 'HP penuh' : `${heal} koin`,
        trailingColor:
          hero.hp >= hero.maxHp
            ? COLORS.textMuted
            : hero.coins >= heal
              ? COLORS.gold
              : COLORS.danger,
        buttons: [
          {
            text: 'Beli',
            dimmed: hero.coins < heal || hero.hp >= hero.maxHp,
            onTap: () => this.#act({ type: 'buyHeal' }),
          },
        ],
      },
      80,
    );

    const uncurse = uncursePrice(state, content);
    for (const itemId of cursedCarried(hero, content)) {
      const item = content.item(itemId);
      place(
        {
          title: `Hapus kutukan: ${item.name}`,
          titleColor: CURSE_COLOR,
          description: 'Kutukannya hilang, dan itemnya ikut lenyap.',
          trailing: `${uncurse} koin`,
          trailingColor: hero.coins >= uncurse ? COLORS.gold : COLORS.danger,
          buttons: [
            {
              text: 'Hapus',
              dimmed: hero.coins < uncurse,
              accent: CURSE_COLOR,
              onTap: () => this.#act({ type: 'buyUncurse', itemId }),
            },
          ],
        },
        80,
      );
    }

    const bag = createButton('Tas', this.#handlers.onBag, { width: 300, height: 80, size: 36 });
    bag.position.set(60 + 150, PANEL.height - 54);
    const leave = createButton('Tinggalkan toko', this.#handlers.onLeave, {
      width: 460,
      height: 80,
      size: 36,
    });
    leave.position.set(PANEL.width - 60 - 230, PANEL.height - 54);
    this.#sections.addChild(bag, leave);
  }

  #act(action: Action): void {
    const result = this.#dispatch(action);
    if (!result.ok) this.#message.text = result.error.message;
  }

  /** Tampilkan satu kalimat di bagian bawah panel. */
  say(text: string): void {
    this.#message.text = text;
  }

  destroy(): void {
    destroyView(this.view);
  }
}
