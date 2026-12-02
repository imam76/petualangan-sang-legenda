import { Container, Graphics, NineSliceSprite, Sprite, type Text } from 'pixi.js';
import {
  type Action,
  type ActionResult,
  BAG_LIMIT,
  type ContentIndex,
  checkAction,
  describeCondition,
  displacedBy,
  EQUIP_SLOTS,
  type EquipSlot,
  type GameState,
  heroStats,
  INVENTORY_LIMIT,
  passiveAwake,
  RELIC_LIMIT,
  slotsOf,
  weaponDiceOf,
} from '../../core';
import { texture } from '../assets';
import { destroyView } from '../destroy';
import { DESIGN_HEIGHT, DESIGN_WIDTH } from '../layout';
import { PortraitView } from '../portrait';
import { CARD_COLORS, COLORS, HERO_CARD_COLORS, RARITY_COLORS, TEXT_FONT_FAMILY } from '../theme';
import { BarView, createButton, createLabel, type LabelOptions } from '../ui';
import { drawIcon, itemIcon, materialIcon } from './icons';
import { createModal, itemColor, itemTag } from './panel-kit';

/**
 * Tata letak dalam koordinat desain. Kiri: panel hero berjudul (ringkasan, stat,
 * perlengkapan yang dipakai). Kanan: barang bawaan sebagai fokus, dengan
 * keterangan barang terpilih di bagian bawahnya.
 */
const HERO_PANEL = { x: 90, y: 40, width: 560, height: 990 };
const ITEM_PANEL = { x: 690, y: 40, width: 1140, height: 990 };
/** Kartu barang di panel kanan: sisi kartu dan jarak antarkolom, delapan kolom. */
const CARD = { size: 116, step: 134 };
const GRID_LEFT = ITEM_PANEL.x + 44;
/** Puncak baris kartu tiap kelompok; judul kelompok duduk tepat di atasnya. */
const ROW_TOP = { bag: 110, carried: 344, material: 578 };
/** Jimat mulai satu kolom sesudah habis pakai; kolom kosong itu menjadi pemisahnya. */
const RELIC_COLUMN = INVENTORY_LIMIT + 1;
const DETAIL = { x: ITEM_PANEL.x + 24, y: 760, width: ITEM_PANEL.width - 48, height: 246 };
/** Pesan singkat (hasil atau alasan penolakan), menempel di tepi bawah panel kanan. */
const MESSAGE_Y = ITEM_PANEL.y + ITEM_PANEL.height + 18;
/** Kartu perlengkapan di panel hero: tiga kolom, tiga baris (pusat kolom, puncak baris). */
const GEAR = { size: 104, columns: [210, 370, 530], rows: [570, 718, 866] };
/** Letak tiap slot (kolom, baris), disusun seperti badan: kepala di atas, kaki di bawah. */
const SLOT_CELLS: Record<EquipSlot, readonly [number, number]> = {
  head: [1, 0],
  weapon: [0, 1],
  armor: [1, 1],
  offhand: [2, 1],
  accessory1: [0, 2],
  feet: [1, 2],
  accessory2: [2, 2],
};

/**
 * Kartu memakai slot inventaris paket Cozy World: perkamen untuk slot berisi,
 * cokelat tua untuk slot kosong. Gambarnya 256 px dengan sudut membulat; sudutnya
 * dipertahankan (nine-slice) dan diperkecil `SLOT_SCALE` kali.
 */
const SLOT = { filled: 'slot/isi', hover: 'slot/isi-sorot', empty: 'slot/kosong' } as const;
const SLOT_CORNER = 64;
const SLOT_SCALE = 0.4;

const SLOT_LABELS: Record<EquipSlot, string> = {
  weapon: 'Tangan kanan',
  offhand: 'Tangan kiri',
  head: 'Helm',
  armor: 'Zirah',
  feet: 'Kaki',
  accessory1: 'Aksesori 1',
  accessory2: 'Aksesori 2',
};

const STAT_LABELS = {
  strength: 'Kekuatan',
  agility: 'Kelincahan',
  wit: 'Akal',
  charisma: 'Karisma',
} as const;

const HINT = 'Pilih barang untuk melihat keterangan dan pilihannya.';
const RULES =
  'Barang di tas baru aktif setelah dipasang. Bahan tidak memakan slot dan masuk gudang desa saat pulang.';

/** Tempat item yang bisa dipilih. Untuk `equipped`, `index` adalah urutan slot di `EQUIP_SLOTS`. */
type Place = 'equipped' | 'bag' | 'consumable' | 'relic' | 'material';
interface Selection {
  readonly place: Place;
  readonly index: number;
  /** Id item atau bahan yang dipilih, supaya pilihan mengikuti barangnya saat daftar bergeser. */
  readonly id: string;
}

/**
 * Tas dan perlengkapan: ringkasan hero dan perlengkapan yang dipakai di kiri,
 * barang bawaan (tas, habis pakai, jimat, bahan) di kanan, dan keterangan barang
 * yang dipilih di bawahnya. Tiap tombol mengirim action ke core dan menampilkan
 * alasan kalau ditolak; panel digambar ulang dari state setiap kali berubah, jadi
 * tidak pernah menyimpan salinannya sendiri.
 */
export class InventoryPanel {
  readonly view: Container;

  readonly #content: ContentIndex;
  readonly #dispatch: (action: Action) => ActionResult;
  readonly #message: Text;
  readonly #messageBack = new Graphics();
  readonly #sections = new Container();
  #selection: Selection | null = null;
  #state: GameState | null = null;

  constructor(
    content: ContentIndex,
    handlers: { dispatch: (action: Action) => ActionResult; onClose: () => void },
  ) {
    this.#content = content;
    this.#dispatch = handlers.dispatch;
    const modal = createModal(DESIGN_WIDTH, DESIGN_HEIGHT, 'inventory-panel', handlers.onClose, {
      framed: false,
    });
    this.view = modal.view;

    const panels = new Graphics();
    for (const box of [HERO_PANEL, ITEM_PANEL]) {
      panels
        .roundRect(box.x, box.y, box.width, box.height, 28)
        .fill({ color: COLORS.panel, alpha: 0.96 })
        .stroke({ color: COLORS.gold, width: 2, alpha: 0.35 });
    }
    // Panel menyerap ketukan, supaya hanya ketukan di luar panel yang menutup tas.
    panels.eventMode = 'static';

    const close = createCloseButton(handlers.onClose);
    close.position.set(ITEM_PANEL.x + ITEM_PANEL.width + 42, ITEM_PANEL.y + 40);

    this.#message = info('', { size: 24 });
    this.#say('');

    modal.body.addChild(
      panels,
      createTitle(),
      this.#sections,
      close,
      this.#messageBack,
      this.#message,
    );
  }

  /** Gambar ulang seluruh isi dari `state`. Pesan terakhir dipertahankan kalau `keepMessage`. */
  sync(state: GameState, keepMessage = false): void {
    this.#state = state;
    for (const child of this.#sections.removeChildren()) destroyView(child as Container);
    if (!keepMessage) this.#say('');
    this.#selection = this.#resolve(state, this.#selection);
    this.#drawHero(state);
    this.#drawGear(state);
    this.#drawCarried(state);
    this.#drawDetail(state);
  }

  /** Tampilkan satu kalimat di tepi bawah panel. */
  say(text: string): void {
    this.#say(text);
  }

  /** Ganti pesan; tanpa tulisan, pesannya disembunyikan. Latarnya mengikuti panjang tulisan. */
  #say(text: string): void {
    const shown = text !== '';
    this.#message.text = text;
    this.#message.visible = shown;
    this.#messageBack.visible = shown;
    if (!shown) return;
    fitWidth(this.#message, ITEM_PANEL.width - 120);
    const width = this.#message.width + 64;
    const center = ITEM_PANEL.x + ITEM_PANEL.width / 2;
    this.#message.position.set(center, MESSAGE_Y);
    this.#messageBack
      .clear()
      .roundRect(center - width / 2, MESSAGE_Y - 24, width, 48, 24)
      .fill({ color: COLORS.panel, alpha: 0.98 })
      .stroke({ color: COLORS.gold, width: 2, alpha: 0.6 });
  }

  destroy(): void {
    destroyView(this.view);
  }

  /** Kirim `action`; kalau diterima, pilihan pindah ke `next` (sync berjalan di dalam dispatch). */
  #act(action: Action, next?: Selection): void {
    const previous = this.#selection;
    if (next) this.#selection = next;
    const result = this.#dispatch(action);
    if (!result.ok) {
      this.#selection = previous;
      this.#say(result.error.message);
    }
  }

  #select(selection: Selection): void {
    this.#selection = selection;
    // Pesan lama (misalnya alasan penolakan) milik barang sebelumnya, jadi ikut hilang.
    if (this.#state) this.sync(this.#state);
  }

  // Panel kiri: hero

  #drawHero(state: GameState): void {
    const { hero } = state;
    const content = this.#content;
    const left = HERO_PANEL.x + 32;

    const portrait = new PortraitView(60);
    portrait.set(hero.portrait);
    portrait.view.position.set(left + 60, 242);

    const textX = left + 148;
    const textWidth = HERO_PANEL.x + HERO_PANEL.width - 32 - textX;
    const name = createLabel(`${hero.name}  ·  Lv ${hero.level}`, {
      size: 36,
      bold: true,
      color: COLORS.gold,
      align: 'left',
    });
    name.position.set(textX, 196);
    fitWidth(name, textWidth);
    const klass = hero.classId ? content.class(hero.classId).name : 'Tanpa kelas';
    const background = hero.backgroundId ? content.background(hero.backgroundId).name : null;
    const sub = info([klass, background].filter(Boolean).join(' · '), {
      size: 24,
      color: COLORS.textMuted,
      align: 'left',
    });
    sub.position.set(textX, 234);
    fitWidth(sub, textWidth);

    const heart = iconSprite('ikon/hati', 26);
    heart.position.set(textX + 13, 278);
    const hpBar = new BarView(170, 22, COLORS.danger);
    hpBar.set(hero.hp / hero.maxHp);
    hpBar.view.position.set(textX + 34, 267);
    const hp = info(`HP ${hero.hp} / ${hero.maxHp}`, { size: 24, bold: true, align: 'left' });
    hp.position.set(textX + 216, 278);
    fitWidth(hp, textWidth - 216);

    const coin = iconSprite('ikon/koin', 26);
    coin.position.set(textX + 13, 320);
    const coins = info(`Koin ${hero.coins}`, { size: 24, align: 'left' });
    coins.position.set(textX + 34, 320);
    const shieldIcon = drawIcon('shield', CARD_COLORS.shield.icon, COLORS.letterbox);
    shieldIcon.scale.set(0.26);
    shieldIcon.position.set(textX + 163, 320);
    const shield = info(`Perisai ${hero.shield}`, { size: 24, align: 'left' });
    shield.position.set(textX + 184, 320);

    this.#sections.addChild(
      portrait.view,
      name,
      sub,
      heart,
      hpBar.view,
      hp,
      coin,
      coins,
      shieldIcon,
      shield,
    );
    this.#drawStats(state, left);
  }

  /** Stat efektif (dengan bonus perlengkapan dan perk) di satu pita, lalu dadu serang dan perk. */
  #drawStats(state: GameState, left: number): void {
    const { hero } = state;
    const effective = heroStats(hero, this.#content);
    const band = { y: 360, width: HERO_PANEL.width - 64, height: 84 };
    const back = new Graphics()
      .roundRect(left, band.y, band.width, band.height, 16)
      .fill({ color: COLORS.letterbox, alpha: 0.35 });
    this.#sections.addChild(back);
    const stats = Object.keys(STAT_LABELS) as (keyof typeof STAT_LABELS)[];
    const width = band.width / stats.length;
    stats.forEach((stat, index) => {
      const bonus = effective[stat] - hero.stats[stat];
      const x = left + width * (index + 0.5);
      const label = info(STAT_LABELS[stat], { size: 20, color: COLORS.textMuted });
      label.position.set(x, band.y + 26);
      const value = info(
        bonus === 0 ? `${effective[stat]}` : `${effective[stat]} (${signed(bonus)})`,
        {
          size: 28,
          bold: true,
          color: bonus > 0 ? COLORS.success : bonus < 0 ? COLORS.danger : COLORS.text,
        },
      );
      value.position.set(x, band.y + 60);
      fitWidth(value, width - 8);
      this.#sections.addChild(label, value);
    });

    const diceLabel = info('Dadu serang', { size: 22, color: COLORS.textMuted, align: 'left' });
    diceLabel.position.set(left, 476);
    const dice = info(weaponDiceOf(hero, this.#content), { size: 24, bold: true, align: 'left' });
    dice.position.set(left + diceLabel.width + 12, 476);

    const perkNames = hero.perks.map((id) => this.#content.perk(id).name);
    const perks = info(
      perkNames.length > 0
        ? `Perk: ${perkNames.join(', ')}`
        : 'Belum punya perk. Naik level untuk memilih.',
      { size: 22, color: COLORS.textMuted, align: 'left', wrapWidth: band.width },
    );
    perks.anchor.set(0, 0);
    perks.position.set(left, 496);
    if (perks.height > 54) perks.scale.set(54 / perks.height);
    this.#sections.addChild(diceLabel, dice, perks);
  }

  /** Perlengkapan yang dipakai: satu kartu per slot, disusun seperti badan. */
  #drawGear(state: GameState): void {
    const { hero } = state;
    // Judul di sel kiri atas, yang kosong karena baris pertama hanya berisi helm.
    const [first] = GEAR.columns;
    const title = createLabel('Dipakai', {
      size: 30,
      bold: true,
      color: COLORS.gold,
      align: 'left',
    });
    title.position.set((first ?? 0) - GEAR.size / 2, (GEAR.rows[0] ?? 0) + GEAR.size / 2);
    this.#sections.addChild(title);

    const weapon = hero.equipment.weapon;
    const locked = weapon !== null && this.#content.item(weapon).twoHanded === true;
    EQUIP_SLOTS.forEach((slot, index) => {
      const itemId = hero.equipment[slot];
      const item = itemId === null ? null : this.#content.item(itemId);
      const view = createCard({
        size: GEAR.size,
        captionWidth: 150,
        oneLine: true,
        ...(item
          ? {
              icon: itemIcon(item.id, itemColor(item), 72),
              caption: { text: item.name, color: itemColor(item) },
              onTap: () => this.#select({ place: 'equipped', index, id: item.id }),
            }
          : { caption: { text: SLOT_LABELS[slot], color: COLORS.textMuted } }),
        ...(item === null && slot === 'offhand' && locked ? { inner: 'Terkunci: dua tangan' } : {}),
        selected: this.#isSelected('equipped', index),
      });
      const [column, row] = SLOT_CELLS[slot];
      view.position.set((GEAR.columns[column] ?? 0) - GEAR.size / 2, GEAR.rows[row] ?? 0);
      this.#sections.addChild(view);
    });
  }

  // Panel kanan: barang bawaan

  #drawCarried(state: GameState): void {
    const { hero } = state;
    const column = (index: number) => GRID_LEFT + index * CARD.step;
    const row = (
      place: 'bag' | 'consumable' | 'relic',
      ids: readonly string[],
      limit: number,
      firstColumn: number,
      top: number,
    ) => {
      for (let index = 0; index < limit; index++) {
        const view = this.#itemCard(ids[index], place, index);
        view.position.set(column(firstColumn + index), top);
        this.#sections.addChild(view);
      }
    };

    this.#sections.addChild(
      sectionTitle('Tas', `${hero.bag.length}/${BAG_LIMIT}`, GRID_LEFT, ROW_TOP.bag),
      sectionTitle(
        'Habis pakai',
        `${hero.consumables.length}/${INVENTORY_LIMIT}`,
        GRID_LEFT,
        ROW_TOP.carried,
      ),
      sectionTitle(
        'Jimat',
        `${hero.items.length}/${RELIC_LIMIT}`,
        column(RELIC_COLUMN),
        ROW_TOP.carried,
      ),
      sectionTitle('Bahan', null, GRID_LEFT, ROW_TOP.material),
    );
    row('bag', hero.bag, BAG_LIMIT, 0, ROW_TOP.bag);
    row('consumable', hero.consumables, INVENTORY_LIMIT, 0, ROW_TOP.carried);
    row('relic', hero.items, RELIC_LIMIT, RELIC_COLUMN, ROW_TOP.carried);

    const materials = carriedMaterials(state, this.#content);
    materials.forEach(({ id, count }, index) => {
      const material = this.#content.material(id);
      const view = createCard({
        size: CARD.size,
        captionWidth: CARD.step - 10,
        oneLine: true,
        icon: materialIcon(id, 80),
        caption: { text: material.name, color: RARITY_COLORS[material.rarity].color },
        badge: `×${count}`,
        selected: this.#isSelected('material', index),
        onTap: () => this.#select({ place: 'material', index, id }),
      });
      view.position.set(column(index), ROW_TOP.material);
      this.#sections.addChild(view);
    });
    if (materials.length === 0) {
      const none = info('Belum membawa bahan.', {
        size: 24,
        color: COLORS.textMuted,
        align: 'left',
      });
      none.position.set(GRID_LEFT, ROW_TOP.material + 30);
      this.#sections.addChild(none);
    }
  }

  /** Kartu satu slot barang: ikon dan nama di bawahnya, atau slot kosong. */
  #itemCard(
    itemId: string | undefined,
    place: 'bag' | 'consumable' | 'relic',
    index: number,
  ): Container {
    if (itemId === undefined) return createCard({ size: CARD.size });
    const item = this.#content.item(itemId);
    return createCard({
      size: CARD.size,
      captionWidth: CARD.step - 10,
      icon: itemIcon(item.id, itemColor(item), 80),
      caption: { text: item.name, color: itemColor(item) },
      selected: this.#isSelected(place, index),
      onTap: () => this.#select({ place, index, id: itemId }),
    });
  }

  // Keterangan barang yang dipilih

  #drawDetail(state: GameState): void {
    const selection = this.#selection;
    const box = DETAIL;
    const center = box.x + box.width / 2;
    if (selection === null) {
      const hint = info(HINT, { size: 26, color: COLORS.textMuted });
      hint.position.set(center, box.y + box.height / 2 - 20);
      const rules = info(RULES, { size: 22, color: COLORS.textMuted });
      rules.alpha = 0.8;
      rules.position.set(center, box.y + box.height / 2 + 20);
      fitWidth(rules, box.width - 80);
      this.#sections.addChild(hint, rules);
      return;
    }

    const content = this.#content;
    const material = selection.place === 'material';
    const item = material ? null : content.item(selection.id);
    const color = item
      ? itemColor(item)
      : RARITY_COLORS[content.material(selection.id).rarity].color;

    // Latar sedikit lebih terang: kelompok ini hanya muncul saat ada barang terpilih.
    const back = new Graphics()
      .roundRect(box.x, box.y, box.width, box.height, 22)
      .fill({ color: COLORS.panelHover, alpha: 0.55 });
    const iconSize = 170;
    const icon = createCard({
      size: iconSize,
      icon: item ? itemIcon(item.id, color, 124) : materialIcon(selection.id, 124),
    });
    icon.position.set(box.x + 28, box.y + (box.height - iconSize) / 2);

    const textX = box.x + 28 + iconSize + 32;
    const textWidth = 540;
    const name = createLabel(item ? item.name : content.material(selection.id).name, {
      size: 34,
      bold: true,
      color,
      align: 'left',
    });
    name.anchor.set(0, 0);
    name.position.set(textX, box.y + 28);
    fitWidth(name, textWidth);

    const place = PLACE_NOTES[selection.place];
    const tag = info(
      item
        ? [itemTag(item), place].filter(Boolean).join(' · ')
        : `Bahan · ${RARITY_COLORS[content.material(selection.id).rarity].label}`,
      { size: 22, color: COLORS.textMuted, align: 'left' },
    );
    tag.anchor.set(0, 0);
    tag.position.set(textX, box.y + 74);
    fitWidth(tag, textWidth);

    const description = info(
      item
        ? this.#describeItem(state, item.id, selection.place === 'bag')
        : describeMaterial(state, selection.id),
      { size: 24, align: 'left', wrapWidth: textWidth },
    );
    description.anchor.set(0, 0);
    description.position.set(textX, box.y + 112);
    const room = box.height - 112 - 20;
    if (description.height > room) description.scale.set(room / description.height);

    this.#sections.addChild(back, icon, name, tag, description);
    this.#drawButtons(state, selection);
  }

  #describeItem(state: GameState, itemId: string, inBag: boolean): string {
    const item = this.#content.item(itemId);
    // Senjata dua tangan dan tameng saling menurunkan: sebutkan sebelum pemain menekan Pasang.
    const slot = inBag ? displacedBy(state.hero, this.#content, itemId) : null;
    const other = slot === null ? null : state.hero.equipment[slot];
    const displaced =
      other === null || other === undefined
        ? null
        : `Memasangnya menurunkan ${this.#content.item(other).name} ke tas.`;
    // Kemampuan yang masih tertidur disebut beserta syarat bangunnya.
    const asleep =
      item.activeWhen !== undefined && !passiveAwake(state.hero, item)
        ? `Masih tertidur. ${describeCondition(item.activeWhen, this.#content)}.`
        : null;
    const cursed = item.cursed === true ? 'Terkutuk: tidak bisa dilepas atau dibuang.' : null;
    return (
      [item.description, asleep, cursed, displaced].filter(Boolean).join(' ') || 'Tanpa keterangan.'
    );
  }

  /** Tombol untuk barang terpilih. Yang ditolak core diredupkan; mengetuknya menampilkan alasannya. */
  #drawButtons(state: GameState, selection: Selection): void {
    const { hero } = state;
    const id = selection.id;
    const discard = {
      text: 'Buang',
      action: { type: 'discard', itemId: id } as Action,
      danger: true,
    };
    const buttons: { text: string; action: Action; next?: Selection; danger?: boolean }[] = [];
    switch (selection.place) {
      case 'equipped': {
        const slot = EQUIP_SLOTS[selection.index] ?? 'weapon';
        buttons.push({
          text: 'Lepas',
          action: { type: 'unequip', slot },
          next: { place: 'bag', index: hero.bag.length, id },
        });
        break;
      }
      case 'bag': {
        // Aksesori: kalau semua slotnya terisi, pemain memilih mana yang diganti,
        // menurut nama barang yang terlihat di bawah kartunya.
        const slots = slotsOf(this.#content.item(id).kind);
        const free = slots.find((slot) => hero.equipment[slot] === null);
        const targets = free !== undefined ? [free] : slots;
        for (const slot of targets) {
          const current = hero.equipment[slot];
          buttons.push({
            text:
              targets.length > 1 && current !== null
                ? `Ganti ${this.#content.item(current).name}`
                : 'Pasang',
            action: { type: 'equip', itemId: id, slot },
            next: { place: 'equipped', index: EQUIP_SLOTS.indexOf(slot), id },
          });
        }
        buttons.push(discard);
        break;
      }
      case 'consumable':
        buttons.push({ text: 'Pakai', action: { type: 'useItem', itemId: id } }, discard);
        break;
      case 'relic':
        buttons.push(discard);
        break;
      case 'material':
        return;
    }
    const width = 290;
    const height = 58;
    const gap = 12;
    const first =
      DETAIL.y + (DETAIL.height - buttons.length * height - (buttons.length - 1) * gap) / 2;
    buttons.forEach((spec, index) => {
      const button = createButton(spec.text, () => this.#act(spec.action, spec.next), {
        width,
        height,
        size: 26,
        dimmed: checkAction(state, spec.action, this.#content) !== null,
        ...(spec.danger ? { accent: COLORS.danger } : {}),
      });
      button.position.set(
        DETAIL.x + DETAIL.width - 28 - width / 2,
        first + height / 2 + index * (height + gap),
      );
      this.#sections.addChild(button);
    });
  }

  #isSelected(place: Place, index: number): boolean {
    return this.#selection?.place === place && this.#selection.index === index;
  }

  /**
   * Pilihan yang masih berlaku di `state`: tetap di tempatnya kalau barangnya masih
   * di sana, pindah ke salinan lain di tempat yang sama, atau hilang.
   */
  #resolve(state: GameState, selection: Selection | null): Selection | null {
    if (selection === null) return null;
    const { hero } = state;
    const list: readonly (string | null | undefined)[] = {
      equipped: EQUIP_SLOTS.map((slot) => hero.equipment[slot]),
      bag: hero.bag,
      consumable: hero.consumables,
      relic: hero.items,
      material: carriedMaterials(state, this.#content).map((material) => material.id),
    }[selection.place];
    if (list[selection.index] === selection.id) return selection;
    const index = list.indexOf(selection.id);
    return index >= 0 ? { ...selection, index } : null;
  }
}

/** Keterangan tempat barang di baris jenisnya. */
const PLACE_NOTES: Record<Place, string | null> = {
  equipped: 'Terpasang',
  bag: 'Di tas, tidak aktif',
  consumable: null,
  relic: null,
  material: null,
};

/** Bahan yang dibawa, urut seperti di data; yang belum didapat tidak ikut. */
function carriedMaterials(
  state: GameState,
  content: ContentIndex,
): { readonly id: string; readonly count: number }[] {
  return content.db.materials.flatMap((material) => {
    const count = state.hero.materials[material.id] ?? 0;
    return count > 0 ? [{ id: material.id, count }] : [];
  });
}

function describeMaterial(state: GameState, materialId: string): string {
  const count = state.hero.materials[materialId] ?? 0;
  return `Dibawa ${count}. Bahan untuk pengrajin di desa. Tidak memakan slot; pulang memindahkannya ke gudang, dan kalah membuangnya.`;
}

const signed = (value: number) => (value > 0 ? `+${value}` : `${value}`);

/** Tulisan informasi: Alegreya Sans, lebih mudah dibaca di ukuran kecil daripada huruf judul. */
function info(text: string, options: LabelOptions = {}): Text {
  return createLabel(text, { fontFamily: TEXT_FONT_FAMILY, ...options });
}

/** Kecilkan teks secukupnya supaya lebarnya tidak melewati `maxWidth`. */
function fitWidth(text: Text, maxWidth: number): void {
  text.scale.set(1);
  if (text.width > maxWidth) text.scale.set(maxWidth / text.width);
}

function iconSprite(alias: string, size: number): Sprite {
  const sprite = new Sprite(texture(alias));
  sprite.anchor.set(0.5);
  sprite.scale.set(size / Math.max(sprite.texture.width, sprite.texture.height));
  return sprite;
}

/** Judul tas di puncak panel hero: lambang tas dalam bingkai bulat, lalu tulisan emas. */
function createTitle(): Container {
  const title = new Container();
  const x = HERO_PANEL.x + 72;
  const y = HERO_PANEL.y + 58;
  const frame = iconSprite('ui/bingkai-bulat', 80);
  frame.position.set(x, y);
  const bag = iconSprite('ikon/tas', 48);
  bag.position.set(x, y);
  const text = createLabel('Tas dan Perlengkapan', {
    size: 42,
    bold: true,
    color: COLORS.gold,
    align: 'left',
  });
  text.position.set(x + 56, y + 2);
  fitWidth(text, HERO_PANEL.x + HERO_PANEL.width - 32 - (x + 56));
  title.addChild(frame, bag, text);
  return title;
}

/** Tombol tutup bulat bertanda silang. Titik acuan di tengah. */
function createCloseButton(onTap: () => void): Container {
  const button = new Container();
  button.label = 'inventory-close';
  const face = new Graphics()
    .circle(0, 0, 32)
    .fill(HERO_CARD_COLORS.band)
    .stroke({ color: COLORS.text, width: 3 })
    .moveTo(-11, -11)
    .lineTo(11, 11)
    .moveTo(11, -11)
    .lineTo(-11, 11)
    .stroke({ color: COLORS.text, width: 6, cap: 'round' });
  button.addChild(face);
  button.eventMode = 'static';
  button.cursor = 'pointer';
  button.on('pointerover', () => button.scale.set(1.08));
  button.on('pointerout', () => button.scale.set(1));
  button.on('pointertap', onTap);
  return button;
}

/** Judul kelompok: nama emas, lalu isi/kapasitas (kalau ada). Duduk tepat di atas `top`. */
function sectionTitle(text: string, count: string | null, x: number, top: number): Container {
  const title = new Container();
  const y = top - 26;
  const label = createLabel(text, { size: 30, bold: true, color: COLORS.gold, align: 'left' });
  label.position.set(x, y);
  title.addChild(label);
  if (count !== null) {
    const amount = info(count, { size: 24, color: COLORS.textMuted, align: 'left' });
    amount.position.set(x + label.width + 12, y + 2);
    title.addChild(amount);
  }
  return title;
}

interface CardSpec {
  readonly size: number;
  /** Ikon di tengah kartu. Tanpa ikon, kartunya slot kosong. */
  readonly icon?: Container;
  /** Nama di bawah kartu. */
  readonly caption?: { readonly text: string; readonly color: number };
  readonly captionWidth?: number;
  /** Nama satu baris (dikecilkan kalau terlalu lebar); bawaannya paling banyak dua baris. */
  readonly oneLine?: boolean;
  /** Jumlah kecil di pojok kanan bawah kartu, misalnya `×3`. */
  readonly badge?: string;
  /** Tulisan pendek di dalam slot kosong. */
  readonly inner?: string;
  readonly selected?: boolean;
  readonly onTap?: () => void;
}

/**
 * Kartu barang: slot perkamen dengan ikon besar, nama di bawahnya. Slot kosong
 * cokelat tua tanpa tulisan; kartu terpilih berbingkai emas. Titik acuan di pojok
 * kiri atas slot.
 */
function createCard(spec: CardSpec): Container {
  const { size } = spec;
  const card = new Container();
  const empty = spec.icon === undefined;
  const rest = empty ? SLOT.empty : spec.selected ? SLOT.hover : SLOT.filled;
  const frame = new NineSliceSprite({
    texture: texture(rest),
    leftWidth: SLOT_CORNER,
    rightWidth: SLOT_CORNER,
    topHeight: SLOT_CORNER,
    bottomHeight: SLOT_CORNER,
    width: size / SLOT_SCALE,
    height: size / SLOT_SCALE,
  });
  frame.scale.set(SLOT_SCALE);
  if (empty) frame.alpha = 0.45;
  card.addChild(frame);
  if (spec.selected) {
    card.addChild(
      new Graphics()
        .roundRect(-6, -6, size + 12, size + 12, 26)
        .stroke({ color: COLORS.gold, width: 4 }),
    );
  }
  if (spec.icon) {
    spec.icon.position.set(size / 2, size / 2);
    card.addChild(spec.icon);
  }
  if (spec.inner) {
    const inner = info(spec.inner, {
      size: 18,
      color: COLORS.textMuted,
      wrapWidth: size - 16,
    });
    inner.position.set(size / 2, size / 2);
    card.addChild(inner);
  }
  if (spec.badge) {
    const badge = info(spec.badge, { size: 20, bold: true });
    const width = badge.width + 18;
    const pill = new Graphics()
      .roundRect(size - 8 - width, size - 38, width, 30, 15)
      .fill({ color: COLORS.letterbox, alpha: 0.8 });
    badge.position.set(size - 8 - width / 2, size - 23);
    card.addChild(pill, badge);
  }
  if (spec.caption) {
    const width = spec.captionWidth ?? size;
    const caption = info(spec.caption.text, {
      size: 20,
      color: spec.caption.color,
      ...(spec.oneLine ? {} : { wrapWidth: width }),
    });
    caption.anchor.set(0.5, 0);
    if (spec.oneLine) {
      fitWidth(caption, width);
    } else if (caption.height > 50) {
      // Nama yang lebih dari dua baris dikecilkan.
      caption.scale.set(50 / caption.height);
    }
    caption.position.set(size / 2, size + 8);
    card.addChild(caption);
  }

  if (spec.onTap) {
    card.eventMode = 'static';
    card.cursor = 'pointer';
    card.on('pointerover', () => {
      frame.texture = texture(SLOT.hover);
    });
    card.on('pointerout', () => {
      frame.texture = texture(rest);
    });
    card.on('pointertap', spec.onTap);
  }
  return card;
}
