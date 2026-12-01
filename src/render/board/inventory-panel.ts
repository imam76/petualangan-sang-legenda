import { Container, Graphics, Sprite, type Text } from 'pixi.js';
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
import { CARD_COLORS, COLORS, HERO_CARD_COLORS, RARITY_COLORS } from '../theme';
import { BarView, createButton, createLabel } from '../ui';
import { drawIcon, itemIcon, materialIcon } from './icons';
import { createModal, itemColor, itemTag } from './panel-kit';

/** Kotak-kotak panel dalam koordinat desain, mengikuti mockup tas dari pemilik proyek. */
const HERO_BOX = { x: 100, y: 112, width: 600, height: 888 };
const GRID_BOX = { x: 730, y: 60, width: 1080, height: 640 };
const DETAIL_BOX = { x: 730, y: 715, width: 1080, height: 285 };
/** Kotak item di grid kanan: lebar, jarak antarkotak, dan jarak antara habis pakai dan jimat. */
const GRID_TILE = { width: 112, step: 124, height: 140, groupGap: 40 };
const GRID_LEFT = 767;
const RELIC_LEFT =
  GRID_LEFT +
  INVENTORY_LIMIT * GRID_TILE.step +
  GRID_TILE.groupGap -
  (GRID_TILE.step - GRID_TILE.width);
/** Kotak perlengkapan yang dipakai di kolom kiri: tiga kolom, tiga baris. */
const GEAR_TILE = { width: 165, height: 120, left: 125, top: 585, column: 192.5, row: 130 };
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

const TILE_FILL = HERO_CARD_COLORS.base;
const TILE_HOVER = COLORS.panelHover;
const TILE_EMPTY = 0x1d1629;
const TILE_EDGE = HERO_CARD_COLORS.band;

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

const HINT = 'Pilih item untuk melihat keterangan dan pilihannya.';

/** Tempat item yang bisa dipilih. Untuk `equipped`, `index` adalah urutan slot di `EQUIP_SLOTS`. */
type Place = 'equipped' | 'bag' | 'consumable' | 'relic' | 'material';
interface Selection {
  readonly place: Place;
  readonly index: number;
  /** Id item atau bahan yang dipilih, supaya pilihan mengikuti barangnya saat daftar bergeser. */
  readonly id: string;
}

/**
 * Tas dan perlengkapan: kartu hero dan perlengkapan yang dipakai di kiri, barang
 * bawaan (tas, habis pakai, jimat, bahan) di kanan, dan keterangan barang yang
 * dipilih di bawahnya. Tiap tombol
 * mengirim action ke core dan menampilkan alasan kalau ditolak; panel digambar
 * ulang dari state setiap kali berubah, jadi tidak pernah menyimpan salinannya sendiri.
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

    const boxes = new Graphics();
    for (const box of [HERO_BOX, GRID_BOX, DETAIL_BOX]) drawBox(boxes, box);
    // Kotak menyerap ketukan, supaya hanya ketukan di luar kotak yang menutup tas.
    boxes.eventMode = 'static';

    const close = createCloseButton(handlers.onClose);
    close.position.set(GRID_BOX.x + GRID_BOX.width + 34, GRID_BOX.y + 4);

    const info = new Graphics().circle(0, 0, 14).stroke({ color: COLORS.gold, width: 3 });
    info.position.set(HERO_BOX.x + 24, 1035);
    const infoDot = createLabel('i', { size: 22, bold: true, color: COLORS.gold });
    infoDot.position.set(HERO_BOX.x + 24, 1035);
    this.#message = createLabel(HINT, { size: 26, align: 'left' });
    this.#message.position.set(HERO_BOX.x + 52, 1035);
    this.#say(HINT);

    modal.body.addChild(
      boxes,
      createTitle(),
      this.#sections,
      close,
      this.#messageBack,
      info,
      infoDot,
      this.#message,
    );
  }

  /** Gambar ulang seluruh isi dari `state`. Pesan terakhir dipertahankan kalau `keepMessage`. */
  sync(state: GameState, keepMessage = false): void {
    this.#state = state;
    for (const child of this.#sections.removeChildren()) destroyView(child as Container);
    if (!keepMessage) this.#say(HINT);
    this.#selection = this.#resolve(state, this.#selection);
    this.#drawHero(state);
    this.#drawGear(state);
    this.#drawGrid(state);
    this.#drawDetail(state);
  }

  /** Tampilkan satu kalimat di bawah panel. */
  say(text: string): void {
    this.#say(text);
  }

  /** Ganti pesan; latarnya mengikuti panjang tulisan, supaya HUD di belakangnya tidak tembus. */
  #say(text: string): void {
    this.#message.text = text;
    const width = Math.max(HERO_BOX.width, this.#message.width + 80);
    this.#messageBack
      .clear()
      .roundRect(HERO_BOX.x, 1006, width, 58, 29)
      .fill({ color: COLORS.panel, alpha: 0.95 })
      .stroke({ color: COLORS.gold, width: 2, alpha: 0.5 });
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
    if (this.#state) this.sync(this.#state, true);
  }

  // Kolom kiri: hero

  #drawHero(state: GameState): void {
    const { hero } = state;
    const content = this.#content;
    const left = HERO_BOX.x;

    const portrait = new PortraitView(68);
    portrait.set(hero.portrait);
    portrait.view.position.set(left + 125, 290);

    const textX = left + 230;
    const name = createLabel(`${hero.name}  ·  Lv ${hero.level}`, {
      size: 40,
      bold: true,
      color: COLORS.gold,
      align: 'left',
    });
    name.position.set(textX, 232);
    fitWidth(name, 350);
    const klass = hero.classId ? content.class(hero.classId).name : 'Tanpa kelas';
    const background = hero.backgroundId ? content.background(hero.backgroundId).name : null;
    const sub = createLabel([klass, background].filter(Boolean).join(' · '), {
      size: 26,
      color: COLORS.textMuted,
      align: 'left',
    });
    sub.position.set(textX, 272);
    fitWidth(sub, 350);

    const heart = iconSprite('ikon/hati', 30);
    heart.position.set(textX + 15, 316);
    const hp = createLabel(`HP ${hero.hp} / ${hero.maxHp}`, {
      size: 30,
      bold: true,
      align: 'left',
    });
    hp.position.set(textX + 40, 316);
    const hpBar = new BarView(340, 28, COLORS.danger);
    hpBar.set(hero.hp / hero.maxHp);
    hpBar.view.position.set(textX, 338);

    const coin = iconSprite('ikon/koin', 30);
    coin.position.set(textX + 15, 398);
    const coins = createLabel(`Koin ${hero.coins}`, { size: 30, align: 'left' });
    coins.position.set(textX + 40, 398);
    const shieldIcon = drawIcon('shield', CARD_COLORS.shield.icon, COLORS.letterbox);
    shieldIcon.scale.set(0.3);
    shieldIcon.position.set(textX + 205, 398);
    const shield = createLabel(`Perisai ${hero.shield}`, { size: 30, align: 'left' });
    shield.position.set(textX + 228, 398);
    fitWidth(shield, 125);

    this.#sections.addChild(
      portrait.view,
      name,
      sub,
      heart,
      hp,
      hpBar.view,
      coin,
      coins,
      shieldIcon,
      shield,
    );
    this.#drawStats(state);
  }

  /** Stat efektif (dengan bonus perlengkapan dan perk) dan dadu serang, lalu daftar perk. */
  #drawStats(state: GameState): void {
    const { hero } = state;
    const effective = heroStats(hero, this.#content);
    const columns = [
      ...(Object.keys(STAT_LABELS) as (keyof typeof STAT_LABELS)[]).map((stat) => {
        const bonus = effective[stat] - hero.stats[stat];
        return {
          label: STAT_LABELS[stat],
          value: bonus === 0 ? `${effective[stat]}` : `${effective[stat]} (${signed(bonus)})`,
          color: bonus > 0 ? COLORS.success : bonus < 0 ? COLORS.danger : COLORS.text,
        };
      }),
      { label: 'Dadu serang', value: weaponDiceOf(hero, this.#content), color: COLORS.text },
    ];
    const box = { x: GEAR_TILE.left, y: 432, width: 550, height: 86 };
    const back = new Graphics()
      .roundRect(box.x, box.y, box.width, box.height, 14)
      .fill({ color: COLORS.letterbox, alpha: 0.4 });
    this.#sections.addChild(back);
    const width = box.width / columns.length;
    columns.forEach((column, index) => {
      const x = box.x + width * (index + 0.5);
      const label = createLabel(column.label, { size: 20, color: COLORS.textMuted });
      label.position.set(x, box.y + 24);
      fitWidth(label, width - 8);
      const value = createLabel(column.value, { size: 28, bold: true, color: column.color });
      value.position.set(x, box.y + 60);
      fitWidth(value, width - 8);
      this.#sections.addChild(label, value);
    });

    const perkNames = hero.perks.map((id) => this.#content.perk(id).name);
    const perks = createLabel(
      perkNames.length > 0
        ? `Perk: ${perkNames.join(', ')}`
        : 'Belum punya perk. Naik level untuk memilih.',
      { size: 22, color: COLORS.textMuted, align: 'left', wrapWidth: box.width },
    );
    perks.anchor.set(0, 0);
    perks.position.set(box.x, 530);
    if (perks.height > 56) perks.scale.set(56 / perks.height);
    this.#sections.addChild(perks);
  }

  /** Perlengkapan yang dipakai: satu kotak per slot, disusun seperti badan. */
  #drawGear(state: GameState): void {
    const { hero } = state;
    const tile = GEAR_TILE;
    // Judul di pojok kiri atas, yang kosong karena baris pertama hanya berisi helm.
    this.#sections.addChild(
      sectionHeader('Dipakai', null, tile.left, tile.top + 24, tile.left + tile.column - 12),
    );
    const weapon = hero.equipment.weapon;
    const locked = weapon !== null && this.#content.item(weapon).twoHanded === true;
    EQUIP_SLOTS.forEach((slot, index) => {
      const itemId = hero.equipment[slot];
      const item = itemId === null ? null : this.#content.item(itemId);
      const empty =
        slot === 'offhand' && locked
          ? { text: 'Terkunci: senjata dua tangan', size: 16, color: COLORS.textMuted }
          : { text: 'Kosong', size: 18, color: COLORS.textMuted };
      const view = createTile({
        width: tile.width,
        height: tile.height,
        iconSize: 52,
        ...(item ? { icon: itemIcon(item.id, itemColor(item), 52) } : {}),
        lines: [
          { text: SLOT_LABELS[slot], size: 20, color: COLORS.text, bold: true, oneLine: true },
          item ? { text: item.name, size: 18, color: itemColor(item), oneLine: true } : empty,
        ],
        selected: this.#isSelected('equipped', index),
        ...(item ? { onTap: () => this.#select({ place: 'equipped', index, id: item.id }) } : {}),
      });
      const [column, row] = SLOT_CELLS[slot];
      view.position.set(tile.left + column * tile.column, tile.top + row * tile.row);
      this.#sections.addChild(view);
    });
  }

  // Kolom kanan: barang bawaan

  #drawGrid(state: GameState): void {
    const { hero } = state;
    const top = GRID_BOX.y;
    const gridRight = GRID_BOX.x + GRID_BOX.width - 37;
    const { width, step, height } = GRID_TILE;
    const row = (
      place: 'bag' | 'consumable' | 'relic',
      ids: readonly string[],
      limit: number,
      x: number,
      y: number,
    ) => {
      for (let index = 0; index < limit; index++) {
        const view = this.#itemTile(ids[index], place, index, width, height, 56);
        view.position.set(x + index * step, y);
        this.#sections.addChild(view);
      }
    };

    this.#sections.addChild(
      sectionHeader('Tas', `${hero.bag.length}/${BAG_LIMIT}`, GRID_LEFT, top + 40, gridRight),
    );
    row('bag', hero.bag, BAG_LIMIT, GRID_LEFT, top + 60);

    this.#sections.addChild(
      sectionHeader(
        'Habis pakai',
        `${hero.consumables.length}/${INVENTORY_LIMIT}`,
        GRID_LEFT,
        top + 232,
        RELIC_LEFT - 36,
      ),
      sectionHeader(
        'Jimat',
        `${hero.items.length}/${RELIC_LIMIT}`,
        RELIC_LEFT,
        top + 232,
        gridRight,
      ),
    );
    row('consumable', hero.consumables, INVENTORY_LIMIT, GRID_LEFT, top + 252);
    row('relic', hero.items, RELIC_LIMIT, RELIC_LEFT, top + 252);
    const divider = new Graphics()
      .moveTo(RELIC_LEFT - 20, top + 216)
      .lineTo(RELIC_LEFT - 20, top + 252 + height)
      .stroke({ color: COLORS.gold, width: 2, alpha: 0.3 });
    this.#sections.addChild(divider);

    const materials = carriedMaterials(state, this.#content);
    this.#sections.addChild(sectionHeader('Bahan', null, GRID_LEFT, top + 424, gridRight));
    materials.forEach(({ id, count }, index) => {
      const material = this.#content.material(id);
      const view = createTile({
        width,
        height: 150,
        iconSize: 56,
        icon: materialIcon(id, 56),
        lines: [
          { text: material.name, size: 18, color: RARITY_COLORS[material.rarity].color },
          { text: `×${count}`, size: 22, color: COLORS.gold, bold: true },
        ],
        selected: this.#isSelected('material', index),
        onTap: () => this.#select({ place: 'material', index, id }),
      });
      view.position.set(GRID_LEFT + index * step, top + 444);
      this.#sections.addChild(view);
    });
    if (materials.length === 0) {
      const none = createLabel('Belum membawa bahan.', {
        size: 26,
        italic: true,
        color: COLORS.textMuted,
        align: 'left',
      });
      none.position.set(GRID_LEFT, top + 490);
      this.#sections.addChild(none);
    }

    const note = createLabel(
      'Barang di tas tidak aktif sampai dipasang. Bahan tidak memakan slot dan masuk gudang desa saat pulang.',
      { size: 22, italic: true, color: COLORS.textMuted, align: 'left' },
    );
    note.position.set(GRID_LEFT, top + 614);
    fitWidth(note, gridRight - GRID_LEFT);
    this.#sections.addChild(note);
  }

  /** Kotak satu slot barang: ikon dan nama, atau kotak kosong. */
  #itemTile(
    itemId: string | undefined,
    place: 'bag' | 'consumable' | 'relic',
    index: number,
    width: number,
    height: number,
    iconSize: number,
  ): Container {
    if (itemId === undefined) {
      return createTile({
        width,
        height,
        iconSize,
        lines: [{ text: 'Kosong', size: 18, color: COLORS.textMuted }],
      });
    }
    const item = this.#content.item(itemId);
    return createTile({
      width,
      height,
      iconSize,
      icon: itemIcon(item.id, itemColor(item), iconSize),
      lines: [{ text: item.name, size: 18, color: itemColor(item) }],
      selected: this.#isSelected(place, index),
      onTap: () => this.#select({ place, index, id: itemId }),
    });
  }

  // Keterangan barang yang dipilih

  #drawDetail(state: GameState): void {
    const selection = this.#selection;
    const box = DETAIL_BOX;
    if (selection === null) {
      const hint = createLabel(HINT, { size: 30, italic: true, color: COLORS.textMuted });
      hint.position.set(box.x + box.width / 2, box.y + box.height / 2);
      this.#sections.addChild(hint);
      return;
    }

    const content = this.#content;
    const material = selection.place === 'material';
    const item = material ? null : content.item(selection.id);
    const color = item
      ? itemColor(item)
      : RARITY_COLORS[content.material(selection.id).rarity].color;
    const iconBox = 200;
    const icon = createTile({
      width: iconBox,
      height: iconBox,
      iconSize: iconBox - 24,
      icon: item ? itemIcon(item.id, color, 150) : materialIcon(selection.id, 150),
      lines: [],
    });
    icon.position.set(box.x + 40, box.y + (box.height - iconBox) / 2);

    const textX = box.x + 270;
    const name = createLabel(item ? item.name : content.material(selection.id).name, {
      size: 44,
      bold: true,
      color,
      align: 'left',
    });
    name.position.set(textX, box.y + 50);
    fitWidth(name, 520);

    const place = PLACE_NOTES[selection.place];
    const tagText = item
      ? [itemTag(item), place].filter(Boolean).join(' · ')
      : `Bahan · ${RARITY_COLORS[content.material(selection.id).rarity].label}`;
    const tag = sectionHeader(tagText, null, textX, box.y + 94, textX + 450, 26, false);

    const description = createLabel(
      item
        ? this.#describeItem(state, item.id, selection.place === 'bag')
        : describeMaterial(state, selection.id),
      { size: 26, align: 'left', wrapWidth: 470 },
    );
    description.anchor.set(0, 0);
    description.position.set(textX, box.y + 122);
    const room = box.height - 140;
    if (description.height > room) description.scale.set(room / description.height);

    this.#sections.addChild(icon, name, tag, description);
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
        // Aksesori: kalau semua slotnya terisi, pemain memilih mana yang diganti.
        const slots = slotsOf(this.#content.item(id).kind);
        const free = slots.find((slot) => hero.equipment[slot] === null);
        const targets = free !== undefined ? [free] : slots;
        for (const slot of targets) {
          buttons.push({
            text: targets.length > 1 ? `Ganti ${SLOT_LABELS[slot]}` : 'Pasang',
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
    const buttonHeight = 70;
    const gap = 12;
    const first =
      DETAIL_BOX.y +
      (DETAIL_BOX.height - buttons.length * buttonHeight - (buttons.length - 1) * gap) / 2 +
      buttonHeight / 2;
    buttons.forEach((spec, index) => {
      const button = createButton(spec.text, () => this.#act(spec.action, spec.next), {
        width: 280,
        height: buttonHeight,
        size: 30,
        dimmed: checkAction(state, spec.action, this.#content) !== null,
        ...(spec.danger ? { accent: COLORS.danger } : {}),
      });
      button.position.set(
        DETAIL_BOX.x + DETAIL_BOX.width - 180,
        first + index * (buttonHeight + gap),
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

/** Kotak panel ungu berbingkai emas, dengan garis tipis di dalamnya. */
function drawBox(
  g: Graphics,
  box: { readonly x: number; readonly y: number; readonly width: number; readonly height: number },
): void {
  g.roundRect(box.x, box.y, box.width, box.height, 28)
    .fill({ color: COLORS.panel, alpha: 0.97 })
    .stroke({ color: COLORS.gold, width: 5 });
  g.roundRect(box.x + 10, box.y + 10, box.width - 20, box.height - 20, 22).stroke({
    color: COLORS.gold,
    width: 2,
    alpha: 0.3,
  });
}

/** Judul tas: pita berbingkai emas dengan lambang tas di ujung kirinya. */
function createTitle(): Container {
  const title = new Container();
  const ribbon = new Graphics()
    .roundRect(150, 52, 520, 82, 41)
    .fill(COLORS.panel)
    .stroke({ color: COLORS.gold, width: 4 });
  const frame = iconSprite('ui/bingkai-bulat', 116);
  frame.position.set(150, 93);
  const bag = iconSprite('ikon/tas', 66);
  bag.position.set(150, 93);
  const text = createLabel('Tas dan Perlengkapan', {
    size: 46,
    bold: true,
    color: COLORS.gold,
    align: 'left',
  });
  text.position.set(222, 93);
  fitWidth(text, 430);
  title.addChild(ribbon, frame, bag, text);
  return title;
}

/** Tombol tutup bulat bertanda silang. Titik acuan di tengah. */
function createCloseButton(onTap: () => void): Container {
  const button = new Container();
  button.label = 'inventory-close';
  const face = new Graphics()
    .circle(0, 0, 36)
    .fill(HERO_CARD_COLORS.band)
    .stroke({ color: COLORS.text, width: 4 })
    .moveTo(-12, -12)
    .lineTo(12, 12)
    .moveTo(12, -12)
    .lineTo(-12, 12)
    .stroke({ color: COLORS.text, width: 7, cap: 'round' });
  button.addChild(face);
  button.eventMode = 'static';
  button.cursor = 'pointer';
  button.on('pointerover', () => button.scale.set(1.08));
  button.on('pointerout', () => button.scale.set(1));
  button.on('pointertap', onTap);
  return button;
}

/**
 * Judul bagian: belah ketupat emas, tulisan, angka kapasitas (kalau ada), lalu
 * garis tipis sampai `right`. Titik acuannya di kiri tengah, pada `x`, `y`.
 */
function sectionHeader(
  text: string,
  count: string | null,
  x: number,
  y: number,
  right: number,
  size = 28,
  bold = true,
): Container {
  const header = new Container();
  const diamond = new Graphics().poly([0, -9, 9, 0, 0, 9, -9, 0]).fill(COLORS.gold);
  diamond.position.set(x + 9, y);
  const label = createLabel(text, {
    size,
    bold,
    color: bold ? COLORS.gold : COLORS.text,
    align: 'left',
  });
  label.position.set(x + 26, y);
  fitWidth(label, right - x - 120);
  header.addChild(diamond, label);
  let end = label.x + label.width;
  if (count !== null) {
    const amount = createLabel(count, { size: size - 2, color: COLORS.textMuted, align: 'left' });
    amount.position.set(end + 12, y);
    header.addChild(amount);
    end = amount.x + amount.width;
  }
  if (right - end > 40) {
    const line = new Graphics()
      .moveTo(end + 16, y)
      .lineTo(right, y)
      .stroke({ color: COLORS.gold, width: 2, alpha: 0.4 });
    header.addChild(line);
  }
  return header;
}

interface TileLine {
  readonly text: string;
  readonly size: number;
  readonly color: number;
  readonly bold?: boolean;
  /** Satu baris saja, dikecilkan kalau terlalu lebar (untuk kotak yang pendek). */
  readonly oneLine?: boolean;
}

interface TileSpec {
  readonly width: number;
  readonly height: number;
  readonly iconSize: number;
  /** Ikon di bagian atas kotak. Tanpa ikon, kotaknya digambar sebagai slot kosong. */
  readonly icon?: Container;
  readonly lines: readonly TileLine[];
  readonly selected?: boolean;
  readonly onTap?: () => void;
}

/** Kotak barang: ikon di atas, tulisan di bawahnya. Titik acuan di pojok kiri atas. */
function createTile(spec: TileSpec): Container {
  const { width, height } = spec;
  const tile = new Container();
  const back = new Graphics();
  const empty = spec.icon === undefined;
  const paint = (hover: boolean) => {
    back.clear();
    if (spec.selected) {
      back.roundRect(-6, -6, width + 12, height + 12, 22).stroke({
        color: COLORS.gold,
        width: 10,
        alpha: 0.35,
      });
    }
    back
      .roundRect(0, 0, width, height, 16)
      .fill(empty ? TILE_EMPTY : hover ? TILE_HOVER : TILE_FILL)
      .stroke({
        color: spec.selected ? COLORS.gold : TILE_EDGE,
        width: spec.selected ? 5 : 3,
        alpha: empty ? 0.5 : 1,
      });
  };
  paint(false);
  tile.addChild(back);

  const labels = spec.lines.map((line) => {
    const label = createLabel(line.text, {
      size: line.size,
      color: line.color,
      ...(line.bold ? { bold: true } : {}),
      ...(line.oneLine ? {} : { wrapWidth: width - 14 }),
    });
    if (line.oneLine) {
      fitWidth(label, width - 14);
    } else {
      // Nama yang terlalu panjang untuk dua baris dikecilkan.
      const room = line.size * 2.5;
      if (label.height > room) label.scale.set(room / label.height);
    }
    return label;
  });
  const textHeight = labels.reduce((sum, label) => sum + label.height, 0);
  let y = empty ? (height - textHeight) / 2 : 12 + spec.iconSize + 6;
  if (spec.icon) {
    spec.icon.position.set(width / 2, 12 + spec.iconSize / 2);
    tile.addChild(spec.icon);
  }
  for (const label of labels) {
    label.position.set(width / 2, y + label.height / 2);
    y += label.height;
    if (empty) label.alpha = 0.7;
    tile.addChild(label);
  }

  if (spec.onTap) {
    tile.eventMode = 'static';
    tile.cursor = 'pointer';
    tile.on('pointerover', () => paint(true));
    tile.on('pointerout', () => paint(false));
    tile.on('pointertap', spec.onTap);
  }
  return tile;
}
