import {
  CanvasTextMetrics,
  Container,
  Graphics,
  NineSliceSprite,
  Sprite,
  type Text,
} from 'pixi.js';
import {
  type Action,
  type ActionResult,
  type ContentIndex,
  describeChoice,
  type EventChoice,
  type GameEvent,
  type GameState,
  STAT_LABELS,
} from '../../core';
import { texture } from '../assets';
import { destroyView } from '../destroy';
import { DESIGN_HEIGHT, DESIGN_WIDTH } from '../layout';
import { SPEAKER_ART, STORY_SCENERY } from '../theme';
import { createLabel } from '../ui';
import { type DialogPage, type DialogTone, describeDialogPages } from './describe';

/** Gambar hero di bingkai potret; sementara satu gambar untuk semua tampilan, seperti `PortraitView`. */
const HERO_ART = 'tokoh/petualang-pemula';
/** Titik di gambar hero yang jatuh di pusat bingkai, dan skalanya dalam satuan gambar bingkai. */
const HERO_FOCUS = { x: 495, y: 447, scale: 1.3 };

/**
 * Kotak dialog `ui/bingkai-dialog-box.svg` (satuan SVG): badan krem dari `bodyTop`
 * sampai `bodyBottom`, bagian dalamnya dari `innerTop` sampai `innerBottom`, dan
 * plakat nama di kiri atas (tulisan nama mulai di `nameX`, tinggi tengahnya `nameY`).
 * Ujung kiri (`leftCap`, termasuk plakat) dan ujung kanan (`rightCap`) tidak ikut
 * melebar; hanya bagian tengah yang polos yang dilebarkan.
 */
const BOX_ART = {
  height: 488,
  bodyTop: 85,
  innerTop: 114,
  innerBottom: 434,
  leftCap: 760,
  rightCap: 367,
  nameX: 250,
  nameY: 68,
  nameRoom: 430,
};
/** Letak kotak di layar (koordinat desain): pojok kiri atas gambar, lebar, dan skalanya. */
const BOX = { x: 316, top: 749, width: 1564, scale: 0.6 };
/** Tinggi di layar untuk tinggi `y` di gambar kotak. */
const boxY = (y: number) => BOX.top + y * BOX.scale;
const TEXT_LEFT = 470;
/** Teks berhenti sebelum bintang samar di ujung kanan kotak. */
const TEXT_RIGHT = BOX.x + BOX.width - 220;
const TEXT_WIDTH = TEXT_RIGHT - TEXT_LEFT;
const TEXT_CENTER_Y = (boxY(BOX_ART.innerTop) + boxY(BOX_ART.innerBottom)) / 2;
const TEXT_HEIGHT = 150;
const TEXT_SIZE = { max: 38, min: 28 };
/** Tanda "masih ada lanjutannya" di pojok kanan bawah bagian dalam kotak. */
const NEXT_MARK = { x: BOX.x + BOX.width - 130, y: boxY(BOX_ART.innerBottom) - 24 };

/**
 * Bingkai potret hero (`ui/bingkai-potret-dialog.svg`): pusat bagian dalamnya di
 * gambar (satuan SVG), letak pusat itu di layar, dan skalanya.
 */
const FRAME = { centerX: 768, centerY: 504, x: 250, y: 900, scale: 0.36 };
/** Bagian dalam bingkai (path `innerP` di SVG) relatif ke pusatnya, sebagai kurva bezier dari (0, -376). */
const FRAME_INNER = [
  [92, -374, 212, -264, 302, -159],
  [352, -99, 372, -54, 363, 0],
  [372, 54, 352, 99, 302, 159],
  [212, 264, 92, 374, 0, 376],
  [-92, 374, -212, 264, -302, 159],
  [-352, 99, -372, 54, -363, 0],
  [-372, -54, -352, -99, -302, -159],
  [-212, -264, -92, -374, 0, -376],
] as const;
/** Ornamen belah ketupat di keempat sisi bingkai; digambar ulang di atas potret. */
const FRAME_ORNAMENTS = [
  [0, -400],
  [0, 400],
  [-408, 0],
  [408, 0],
] as const;
const ORNAMENT_RADIUS = 70;

/** Tokoh berdiri di tengah adegan: pusat x, tepi atas gambar, dan tinggi gambarnya. */
const STAGE = { x: 990, top: -70, height: 1330 };
/** Pilihan bertumpuk di kanan, di atas kotak dialog. */
const CHOICES = {
  right: 1860,
  width: 600,
  bottom: boxY(BOX_ART.bodyTop) - 24,
  gap: 14,
  minHeight: 84,
};
const TOP_BAR = { y: 64, height: 66, margin: 44 };

/** Kecepatan teks muncul (huruf per milidetik) dan jeda mode Auto sebelum halaman berganti. */
const TYPE_SPEED = 0.045;
const AUTO_PAUSE = { base: 1100, perChar: 22 };

const CREAM = 0xfbf2de;
const GOLD_EDGE = 0xc99a4e;
const INK = 0x4a3220;
const PLATE = 0x5b3d2a;
const PILL = 0x1a1530;
const TONE_COLORS: Record<DialogTone, number> = {
  line: INK,
  note: 0x2f5f8a,
  success: 0x3d7a37,
  danger: 0xa63a30,
  gain: 0x8a5a12,
};

/** Mode Auto bertahan dari satu percakapan ke percakapan berikutnya selama game terbuka. */
let autoPlay = false;

/**
 * Adegan percakapan untuk kartu event (#29): latar di belakang, tokoh yang
 * sedang berbicara berdiri di tengah, kotak dialog di bawah dengan potret hero,
 * dan pilihan bertumpuk di kanan. Semuanya dibaca dari `state.event`, jadi
 * naskah baru tidak butuh kode: tokoh dipilih dari tag `pembicara` (gambarnya
 * di `SPEAKER_ART`), latar dari `STORY_SCENERY` kalau ceritanya punya latar
 * sendiri. Tanpa itu panel ini tembus pandang, dan latar papan (wilayah dan
 * babak run) yang terlihat.
 *
 * Tiap baris naskah tampil sebagai satu halaman yang diketik huruf demi huruf.
 * Ketukan menyelesaikan halaman atau membuka halaman berikutnya; pilihan muncul
 * di halaman terakhir. "Auto" membalik halaman sendiri, "Lewati" langsung ke
 * halaman terakhir.
 */
export class DialogPanel {
  readonly view = new Container();

  readonly #content: ContentIndex;
  readonly #dispatch: (action: Action) => ActionResult;
  readonly #onBag: () => void;

  readonly #scenery = new Sprite();
  readonly #npc = new Sprite();
  #npcAlias: string | null = null;
  #npcTarget = 0;
  readonly #box: NineSliceSprite;
  readonly #plateName: Text;
  readonly #text: Text;
  readonly #next = new Graphics();
  readonly #choices = new Container();
  readonly #pointer = new Graphics();
  readonly #message = new Container();
  readonly #autoButton: Pill;
  readonly #bagButton: Pill;

  #state: GameState | null = null;
  #pages: DialogPage[] = [];
  #page = 0;
  #wrapped = '';
  #typed = 0;
  #autoWait = 0;
  #ended = false;
  #choicesShown = false;
  #choiceIndexes: number[] = [];
  #time = 0;

  constructor(
    content: ContentIndex,
    handlers: { dispatch: (action: Action) => ActionResult; onBag: () => void },
  ) {
    this.#content = content;
    this.#dispatch = handlers.dispatch;
    this.#onBag = handlers.onBag;
    this.view.label = 'dialog-panel';

    // Ketukan di mana pun (selain tombol dan pilihan) melanjutkan percakapan.
    const tapArea = new Graphics()
      .rect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT)
      .fill({ color: 0x000000, alpha: 0.001 });
    tapArea.eventMode = 'static';
    tapArea.on('pointertap', () => this.proceed());

    this.#scenery.visible = false;
    this.#npc.anchor.set(0.5, 0);
    this.#npc.alpha = 0;

    // Kotak dialog: dengan plakat nama saat ada pembicara, tanpa plakat untuk narasi.
    this.#box = new NineSliceSprite({
      texture: texture('ui/bingkai-dialog-box'),
      leftWidth: BOX_ART.leftCap,
      rightWidth: BOX_ART.rightCap,
      topHeight: 0,
      bottomHeight: 0,
      width: BOX.width / BOX.scale,
      height: BOX_ART.height,
    });
    this.#box.scale.set(BOX.scale);
    this.#box.position.set(BOX.x, BOX.top);
    this.#box.label = 'dialog-box';
    this.#plateName = createLabel('', { size: 32, bold: true, color: CREAM, align: 'left' });
    this.#plateName.position.set(BOX.x + BOX_ART.nameX * BOX.scale, boxY(BOX_ART.nameY));
    this.#plateName.visible = false;

    this.#text = createLabel('', {
      size: TEXT_SIZE.max,
      color: INK,
      align: 'left',
      wrapWidth: TEXT_WIDTH,
    });
    this.#text.anchor.set(0, 0);

    // Tanda "masih ada lanjutannya" di pojok kanan bawah kotak.
    this.#next
      .moveTo(-16, -8)
      .lineTo(0, 8)
      .lineTo(16, -8)
      .stroke({ color: GOLD_EDGE, width: 6, cap: 'round', join: 'round' });
    this.#next.position.set(NEXT_MARK.x, NEXT_MARK.y);
    this.#next.visible = false;

    this.#pointer
      .poly([0, -16, 22, 0, 0, 16])
      .fill(0xf2c14e)
      .stroke({ color: 0x8a5a2b, width: 3, join: 'round' });
    this.#pointer.visible = false;
    this.#message.visible = false;

    this.#autoButton = createPill('Auto', playIcon(), () => this.#toggleAuto());
    this.#autoButton.view.position.set(TOP_BAR.margin, TOP_BAR.y - TOP_BAR.height / 2);
    this.#autoButton.setActive(autoPlay);
    const skipButton = createPill('Lewati', skipIcon(), () => this.skip(), 'right');
    skipButton.view.position.set(
      DESIGN_WIDTH - TOP_BAR.margin - skipButton.width,
      TOP_BAR.y - TOP_BAR.height / 2,
    );
    skipButton.view.label = 'dialog-skip';
    // Tas bisa dibuka selama pilihan terbuka, misalnya untuk memberi tempat pada pemberian cerita.
    const bagIcon = new Sprite(texture('ikon/tas'));
    bagIcon.anchor.set(0.5);
    bagIcon.setSize(40, 40);
    this.#bagButton = createPill('Tas', bagIcon, () => this.#onBag());
    this.#bagButton.view.position.set(
      skipButton.view.x - 20 - this.#bagButton.width,
      TOP_BAR.y - TOP_BAR.height / 2,
    );
    this.#bagButton.view.label = 'event-bag';
    this.#bagButton.view.visible = false;

    this.view.addChild(
      this.#scenery,
      tapArea,
      this.#npc,
      this.#box,
      this.#plateName,
      this.#text,
      this.#next,
      buildHeroFrame(),
      this.#choices,
      this.#pointer,
      this.#message,
      this.#autoButton.view,
      this.#bagButton.view,
      skipButton.view,
    );
  }

  /**
   * Gambar ulang dari `state`. `events` adalah event dari action yang baru saja
   * diterima: hanya teks yang baru muncul yang dibacakan. Tanpa `events`
   * (percakapan baru dibuka, atau run dimuat dari save) seluruh teksnya
   * dibacakan dari awal.
   */
  sync(state: GameState, events: readonly GameEvent[] | null = null): void {
    const event = state.event;
    if (!event) return;
    this.#state = state;
    this.#ended = event.ended;
    const scenery = STORY_SCENERY[event.storyId];
    this.#scenery.visible = scenery !== undefined;
    if (scenery) {
      this.#scenery.texture = texture(scenery);
      this.#scenery.setSize(DESIGN_WIDTH, DESIGN_HEIGHT);
    }
    this.#pages = describeDialogPages(event.lines, events, this.#content);
    // Langkah tanpa teks baru: halaman terakhir yang sudah tampil tetap di layar.
    if (this.#pages.length === 0) {
      const all = describeDialogPages(event.lines, null, this.#content);
      this.#pages = all.slice(-1);
    }
    this.#hideMessage();
    this.#showPage(0);
  }

  /**
   * Gambar ulang pilihan saja, tanpa mengulang teks. Dipakai sesudah tas diatur:
   * pilihan yang terkunci karena slot penuh bisa terbuka.
   */
  refreshChoices(state: GameState): void {
    if (!state.event) return;
    this.#state = state;
    this.#hideMessage();
    if (this.#choicesShown) this.#renderChoices();
  }

  /** Lanjutkan: selesaikan halaman yang sedang diketik, buka halaman berikutnya, atau tutup cerita yang tamat. */
  proceed(): void {
    if (this.#isTyping()) {
      this.#finishTyping();
    } else if (this.#page < this.#pages.length - 1) {
      this.#showPage(this.#page + 1);
    } else if (this.#ended) {
      this.#act({ type: 'leaveEvent' });
    }
  }

  /** Langsung ke halaman terakhir, lengkap dengan pilihannya. */
  skip(): void {
    if (this.#page < this.#pages.length - 1) this.#showPage(this.#pages.length - 1);
    this.#finishTyping();
  }

  /** Ambil pilihan ke-`order` (dari 0) menurut urutan tampil, misalnya lewat papan tombol. */
  chooseByOrder(order: number): void {
    if (!this.#choicesShown) {
      this.skip();
      return;
    }
    const index = this.#choiceIndexes[order];
    if (index !== undefined) this.#act({ type: 'chooseEvent', index });
  }

  update(deltaMs: number): void {
    this.#time += deltaMs;
    if (this.#isTyping()) {
      const before = Math.floor(this.#typed);
      this.#typed = Math.min(this.#wrapped.length, this.#typed + deltaMs * TYPE_SPEED);
      if (Math.floor(this.#typed) !== before) {
        this.#text.text = this.#wrapped.slice(0, Math.floor(this.#typed));
      }
      if (!this.#isTyping()) this.#pageShown();
    } else if (autoPlay && this.#page < this.#pages.length - 1) {
      this.#autoWait -= deltaMs;
      if (this.#autoWait <= 0) this.#showPage(this.#page + 1);
    }
    this.#next.y = NEXT_MARK.y + Math.sin(this.#time / 220) * 5;
    // Tokoh masuk dan keluar adegan dengan memudar sambil sedikit naik.
    const npcAlpha =
      this.#npc.alpha + Math.sign(this.#npcTarget - this.#npc.alpha) * (deltaMs / 260);
    this.#npc.alpha = Math.max(0, Math.min(1, npcAlpha));
    this.#npc.y = STAGE.top + (1 - this.#npc.alpha) * 24;
    if (this.#choicesShown && this.#choices.alpha < 1) {
      this.#choices.alpha = Math.min(1, this.#choices.alpha + deltaMs / 200);
    }
  }

  destroy(): void {
    destroyView(this.view);
  }

  #showPage(index: number): void {
    const page = this.#pages[index];
    if (!page) return;
    this.#page = index;
    this.#setStage(page.stage);

    const speaking = page.speaker !== null;
    this.#box.texture = texture(
      speaking ? 'ui/bingkai-dialog-box' : 'ui/bingkai-dialog-box-tanpa-plakat',
    );
    this.#plateName.visible = speaking;
    if (page.speaker !== null) {
      // Nama yang lebih panjang dari plakat dikecilkan, bukan dibiarkan meluap.
      this.#plateName.text = page.speaker;
      this.#plateName.scale.set(1);
      const room = BOX_ART.nameRoom * BOX.scale;
      if (this.#plateName.width > room) this.#plateName.scale.set(room / this.#plateName.width);
    }

    // Teks dipecah per baris lebih dulu, supaya kata tidak melompat baris saat diketik.
    // Teks yang terlalu panjang untuk kotak diperkecil.
    const style = this.#text.style;
    style.fill = TONE_COLORS[page.tone];
    style.fontStyle = page.tone === 'line' ? 'normal' : 'italic';
    style.fontWeight = page.tone === 'line' ? '400' : '700';
    const measure = (size: number) => {
      style.fontSize = size;
      style.lineHeight = size * 1.3;
      return CanvasTextMetrics.measureText(page.text, style);
    };
    let size = TEXT_SIZE.max;
    let metrics = measure(size);
    while (metrics.height > TEXT_HEIGHT && size > TEXT_SIZE.min) {
      size -= 2;
      metrics = measure(size);
    }
    this.#wrapped = metrics.lines.join('\n');
    this.#text.position.set(TEXT_LEFT, TEXT_CENTER_Y - metrics.height / 2);
    this.#typed = 0;
    this.#text.text = '';
    this.#next.visible = false;

    this.#choicesShown = false;
    this.#choices.visible = false;
    this.#pointer.visible = false;
    this.#bagButton.view.visible = false;
    this.#autoWait = AUTO_PAUSE.base + page.text.length * AUTO_PAUSE.perChar;
  }

  #isTyping(): boolean {
    return this.#typed < this.#wrapped.length;
  }

  #finishTyping(): void {
    if (!this.#isTyping()) return;
    this.#typed = this.#wrapped.length;
    this.#text.text = this.#wrapped;
    this.#pageShown();
  }

  /** Halaman selesai diketik: tanda lanjut muncul, atau pilihan di halaman terakhir. */
  #pageShown(): void {
    const last = this.#page >= this.#pages.length - 1;
    this.#next.visible = !last || this.#ended;
    if (last && !this.#ended) {
      this.#choicesShown = true;
      this.#choices.alpha = 0;
      this.#renderChoices();
    }
  }

  #setStage(speaker: string | null): void {
    const alias = speaker ? (SPEAKER_ART[speaker] ?? null) : null;
    if (alias === this.#npcAlias) return;
    this.#npcAlias = alias;
    this.#npcTarget = alias ? 1 : 0;
    if (!alias) return;
    this.#npc.texture = texture(alias);
    this.#npc.scale.set(STAGE.height / this.#npc.texture.height);
    this.#npc.position.set(STAGE.x, STAGE.top);
    this.#npc.alpha = 0;
  }

  #toggleAuto(): void {
    autoPlay = !autoPlay;
    this.#autoButton.setActive(autoPlay);
    if (autoPlay && !this.#isTyping()) {
      this.#autoWait = AUTO_PAUSE.base;
    }
  }

  /** Pilihan bertumpuk di kanan, dari bawah ke atas. */
  #renderChoices(): void {
    const state = this.#state;
    for (const child of this.#choices.removeChildren()) destroyView(child as Container);
    this.#choiceIndexes = [];
    this.#pointer.visible = false;
    const event = state?.event;
    if (!state || !event || event.ended) {
      this.#choices.visible = false;
      this.#bagButton.view.visible = false;
      return;
    }
    const rows = event.choices.map((choice) => this.#buildChoice(state, choice));
    let y =
      CHOICES.bottom - rows.reduce((sum, row) => sum + row.height + CHOICES.gap, -CHOICES.gap);
    const left = CHOICES.right - CHOICES.width;
    rows.forEach((row, order) => {
      row.view.position.set(left, y);
      this.#choices.addChild(row.view);
      this.#choiceIndexes.push(row.index);
      if (order === 0) this.#pointAt(row.view, row.height);
      y += row.height + CHOICES.gap;
    });
    this.#choices.visible = true;
    this.#bagButton.view.visible = true;
  }

  #pointAt(row: Container, height: number): void {
    this.#pointer.position.set(row.x - 34, row.y + height / 2);
    this.#pointer.visible = true;
  }

  #buildChoice(
    state: GameState,
    choice: EventChoice,
  ): { view: Container; height: number; index: number } {
    const info = describeChoice(state, this.#content, choice);
    const row = new Container();
    row.label = `event-choice:${choice.index}`;

    // Keterangan di bawah teks: syarat, skill check, atau battle yang menanti.
    const notes: string[] = [];
    if (info.requirement) notes.push(info.requirement);
    if (info.check) {
      notes.push(
        `Uji ${STAT_LABELS[info.check.stat]} (lawan ${info.check.dc}): peluang ${info.check.chance}%`,
      );
    }
    if (info.battle) {
      notes.push(
        `Bertarung: ${info.battle.map((id) => this.#content.monster(id).name).join(', ')}`,
      );
    }
    const textWidth = CHOICES.width - 130;
    const text = createLabel(choice.text, {
      size: 30,
      bold: true,
      color: INK,
      align: 'left',
      wrapWidth: textWidth,
    });
    text.anchor.set(0, 0);
    const note =
      notes.length > 0
        ? createLabel(notes.join('  ·  '), {
            size: 23,
            bold: true,
            color: info.locked || info.battle ? TONE_COLORS.danger : TONE_COLORS.gain,
            align: 'left',
            wrapWidth: textWidth,
          })
        : null;
    note?.anchor.set(0, 0);
    const inner = text.height + (note ? note.height + 4 : 0);
    const height = Math.max(CHOICES.minHeight, inner + 30);
    text.position.set(100, (height - inner) / 2);
    note?.position.set(100, text.y + text.height + 4);

    const face = new Graphics();
    const draw = (hover: boolean) => {
      face
        .clear()
        .roundRect(0, 4, CHOICES.width, height, height / 2)
        .fill({ color: 0x000000, alpha: 0.22 })
        .roundRect(0, 0, CHOICES.width, height, Math.min(height / 2, 42))
        .fill(hover && !info.locked ? 0xfffaee : CREAM)
        .stroke({ color: hover && !info.locked ? 0xe8a93a : GOLD_EDGE, width: hover ? 5 : 4 });
    };
    draw(false);
    const icon = new Sprite(texture(info.battle ? 'ikon/pedang' : 'ikon/obrolan'));
    icon.anchor.set(0.5);
    icon.scale.set(44 / Math.max(icon.texture.width, icon.texture.height));
    icon.position.set(54, height / 2);

    row.addChild(face, icon, text);
    if (note) row.addChild(note);
    row.alpha = info.locked ? 0.62 : 1;
    row.eventMode = 'static';
    row.cursor = info.locked ? 'not-allowed' : 'pointer';
    row.on('pointerover', () => {
      draw(true);
      this.#pointAt(row, height);
    });
    row.on('pointerout', () => draw(false));
    // Pilihan terkunci tetap bisa ditekan, supaya alasannya tampil.
    row.on('pointertap', () => this.#act({ type: 'chooseEvent', index: choice.index }));
    return { view: row, height, index: choice.index };
  }

  #act(action: Action): void {
    const result = this.#dispatch(action);
    if (!result.ok) this.#showMessage(result.error.message);
  }

  /** Alasan action ditolak, di atas tumpukan pilihan. */
  #showMessage(text: string): void {
    this.#hideMessage();
    const label = createLabel(text, {
      size: 26,
      bold: true,
      color: 0xffd2c8,
      align: 'left',
      wrapWidth: CHOICES.width - 40,
    });
    label.anchor.set(0, 0);
    label.position.set(20, 12);
    const back = new Graphics()
      .roundRect(0, 0, CHOICES.width, label.height + 24, 20)
      .fill({ color: PILL, alpha: 0.85 })
      .stroke({ color: TONE_COLORS.danger, width: 3 });
    this.#message.addChild(back, label);
    const top = this.#choicesShown ? this.#choices.getLocalBounds().y : CHOICES.bottom;
    this.#message.position.set(CHOICES.right - CHOICES.width, top - back.height - 16);
    this.#message.visible = true;
  }

  #hideMessage(): void {
    for (const child of this.#message.removeChildren()) destroyView(child as Container);
    this.#message.visible = false;
  }
}

/**
 * Bingkai potret hero di kiri kotak dialog. Potret hanya tampil di bagian dalam
 * bingkai; ornamen di keempat sisinya digambar sekali lagi di atas potret,
 * supaya tidak tertutup rambut atau badan hero.
 */
function buildHeroFrame(): Container {
  const frame = new Container();
  frame.label = 'dialog-hero';
  frame.position.set(FRAME.x, FRAME.y);
  frame.scale.set(FRAME.scale);
  const art = texture('ui/bingkai-potret-dialog');
  const anchor = { x: FRAME.centerX / art.width, y: FRAME.centerY / art.height };

  const back = new Sprite(art);
  back.anchor.set(anchor.x, anchor.y);

  const hero = new Sprite(texture(HERO_ART));
  hero.anchor.set(HERO_FOCUS.x / hero.texture.width, HERO_FOCUS.y / hero.texture.height);
  hero.scale.set(HERO_FOCUS.scale);
  const inner = new Graphics().moveTo(0, -376);
  for (const [a, b, c, d, e, f] of FRAME_INNER) inner.bezierCurveTo(a, b, c, d, e, f);
  inner.closePath().fill(0xffffff);
  hero.mask = inner;

  const ornaments = new Sprite(art);
  ornaments.anchor.set(anchor.x, anchor.y);
  const ornamentMask = new Graphics();
  for (const [x, y] of FRAME_ORNAMENTS) {
    const r = ORNAMENT_RADIUS;
    ornamentMask.poly([x, y - r, x + r, y, x, y + r, x - r, y]).fill(0xffffff);
  }
  ornaments.mask = ornamentMask;

  frame.addChild(back, hero, inner, ornaments, ornamentMask);
  return frame;
}

interface Pill {
  readonly view: Container;
  readonly width: number;
  setActive(active: boolean): void;
}

/** Tombol pil gelap tembus pandang di atas layar (Auto, Tas, Lewati). */
function createPill(
  text: string,
  icon: Container,
  onTap: () => void,
  iconSide: 'left' | 'right' = 'left',
): Pill {
  const label = createLabel(text, { size: 30, bold: true, color: CREAM, align: 'left' });
  const width = Math.round(label.width + 110);
  const height = TOP_BAR.height;
  const face = new Graphics();
  let active = false;
  let hover = false;
  const draw = () => {
    face
      .clear()
      .roundRect(0, 0, width, height, height / 2)
      .fill({ color: active ? PLATE : PILL, alpha: active ? 0.85 : 0.55 })
      .stroke({
        color: active ? 0xf2c14e : CREAM,
        alpha: active || hover ? 0.9 : 0.35,
        width: 3,
      });
  };
  draw();
  if (iconSide === 'left') {
    icon.position.set(40, height / 2);
    label.position.set(72, height / 2);
  } else {
    label.position.set(28, height / 2);
    icon.position.set(width - 40, height / 2);
  }
  const view = new Container();
  view.addChild(face, icon, label);
  view.eventMode = 'static';
  view.cursor = 'pointer';
  view.on('pointerover', () => {
    hover = true;
    draw();
  });
  view.on('pointerout', () => {
    hover = false;
    draw();
  });
  view.on('pointertap', onTap);
  return {
    view,
    width,
    setActive(next) {
      active = next;
      draw();
    },
  };
}

function playIcon(): Container {
  const icon = new Sprite(texture('ikon/main'));
  icon.anchor.set(0.5);
  icon.scale.set(38 / Math.max(icon.texture.width, icon.texture.height));
  return icon;
}

/** Ikon "lewati": segitiga dengan garis tegak di ujungnya. */
function skipIcon(): Container {
  return new Graphics()
    .poly([-12, -12, 6, 0, -12, 12])
    .fill(CREAM)
    .roundRect(8, -12, 5, 24, 2)
    .fill(CREAM);
}
