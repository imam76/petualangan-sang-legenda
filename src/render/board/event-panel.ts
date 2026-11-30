import { Container, Graphics } from 'pixi.js';
import {
  type Action,
  type ActionResult,
  type ContentIndex,
  describeChoice,
  type EventChoice,
  type EventLine,
  type GameEvent,
  type GameState,
  STAT_LABELS,
} from '../../core';
import { destroyView } from '../destroy';
import { COLORS } from '../theme';
import { createButton, createLabel } from '../ui';
import { describeStoryEffects } from './describe';
import { createModal } from './panel-kit';

const PANEL = { width: 1560, height: 980 };
const MARGIN = 70;
const TEXT_WIDTH = PANEL.width - MARGIN * 2;
const TEXT_TOP = 136;
const FOOTER_HEIGHT = 110;
const CHOICE = { height: 84, gap: 12 };
/** Lebar kolom nama pembicara di kiri baris dialog. */
const SPEAKER_WIDTH = 170;
const LINE_GAP = 16;
/** Teks muncul baris demi baris: jeda antarbaris dan lama tiap baris memudar masuk, dalam milidetik. */
const REVEAL = { stagger: 420, fade: 260 };
/** Catatan dari cerita untuk pemain (tag `catatan`), misalnya syarat sebuah benda. */
const NOTE_COLOR = 0xb8dcff;
/** Teks tidak diperkecil lebih dari ini; sisanya dipotong dari atas (baris terlama). */
const MIN_TEXT_SCALE = 0.78;

/** Nilai tag `kunci: nilai` pada sebuah baris, atau `null`. */
function tagValue(tags: readonly string[], key: string): string | null {
  for (const tag of tags) {
    const [name = '', ...rest] = tag.split(':');
    if (name.trim() === key) return rest.join(':').trim();
  }
  return null;
}

/** Hasil skill check dari event sebuah langkah, sebagai satu kalimat. */
function describeCheck(events: readonly GameEvent[]): { text: string; success: boolean } | null {
  const resolved = events.find((event) => event.type === 'skillCheckResolved');
  if (resolved?.type !== 'skillCheckResolved') return null;
  const roll = events.find(
    (event) => event.type === 'diceRolled' && event.purpose === 'skillCheck',
  );
  const detail =
    roll?.type === 'diceRolled'
      ? `dadu ${roll.rolls.join(' + ')}${roll.modifier === 0 ? '' : ` + ${roll.modifier}`} = ${resolved.total}`
      : `hasil ${resolved.total}`;
  return {
    text: `Uji ${STAT_LABELS[resolved.stat]}: ${detail}, lawan ${resolved.dc}. ${resolved.success ? 'Berhasil!' : 'Gagal.'}`,
    success: resolved.success,
  };
}

/**
 * Layar kartu event (#29): teks cerita, lalu pilihan. Semuanya dibaca dari
 * `state.event`; panel ini tidak tahu isi ceritanya. Pilihan bersyarat ditandai,
 * yang terkunci tetap terlihat beserta alasannya, dan skill check menampilkan
 * stat, DC, dan peluangnya sebelum dadu dilempar.
 */
export class EventPanel {
  readonly view: Container;

  readonly #content: ContentIndex;
  readonly #dispatch: (action: Action) => ActionResult;
  readonly #onBag: () => void;
  readonly #lines = new Container();
  readonly #choices = new Container();
  readonly #message;
  /** Baris teks yang sedang tampil, urut dari atas, untuk dimunculkan bertahap. */
  #revealing: Container[] = [];
  #elapsed = 0;
  #choiceIndexes: number[] = [];
  #ended = false;

  constructor(
    content: ContentIndex,
    title: string,
    handlers: { dispatch: (action: Action) => ActionResult; onBag: () => void },
  ) {
    this.#content = content;
    this.#dispatch = handlers.dispatch;
    this.#onBag = handlers.onBag;
    const modal = createModal(PANEL.width, PANEL.height, 'event-panel', () => this.skipReveal());
    this.view = modal.view;

    const kind = createLabel('CERITA', {
      size: 24,
      bold: true,
      color: COLORS.textMuted,
      align: 'left',
      letterSpacing: 4,
    });
    kind.position.set(MARGIN, 44);
    const heading = createLabel(title, { size: 54, bold: true, color: COLORS.gold, align: 'left' });
    heading.position.set(MARGIN, 90);

    this.#message = createLabel('', {
      size: 26,
      color: COLORS.textMuted,
      align: 'left',
      wrapWidth: TEXT_WIDTH - 480,
    });
    this.#message.position.set(MARGIN, PANEL.height - FOOTER_HEIGHT / 2);

    // Ketukan di mana pun pada panel menampilkan sisa teks seketika.
    const skipArea = new Graphics()
      .rect(0, 0, PANEL.width, PANEL.height)
      .fill({ color: 0x000000, alpha: 0.001 });
    skipArea.eventMode = 'static';
    skipArea.on('pointertap', () => this.skipReveal());

    modal.body.addChild(skipArea, kind, heading, this.#lines, this.#choices, this.#message);
  }

  /**
   * Gambar ulang dari `state`. `events` adalah event dari action yang baru saja
   * diterima: hanya teks yang baru muncul yang ditampilkan, diawali hasil skill
   * check kalau ada. Tanpa `events` (panel baru dibuka, atau run dimuat dari
   * save) yang tampil adalah teks terakhir sebanyak yang muat.
   */
  sync(state: GameState, events: readonly GameEvent[] | null = null): void {
    const event = state.event;
    if (!event) return;
    this.#ended = event.ended;
    this.#message.text = '';

    const fresh = events?.filter((one) => one.type === 'eventText').length ?? null;
    const shown: EventLine[] =
      fresh === null ? [...event.lines] : event.lines.slice(event.lines.length - fresh);
    const check = events ? describeCheck(events) : null;
    const chosen = events?.find((one) => one.type === 'eventChosen');
    const effects = events ? describeStoryEffects(events, this.#content) : [];

    // Pilihan dulu, supaya tinggi yang tersisa untuk teks diketahui.
    const choicesTop = this.#renderChoices(state);

    // Teks cerita.
    for (const child of this.#lines.removeChildren()) destroyView(child as Container);
    this.#revealing = [];
    let y = 0;
    const place = (line: Container) => {
      line.position.set(0, y);
      y += line.height + LINE_GAP;
      this.#lines.addChild(line);
      this.#revealing.push(line);
    };
    // Urutannya: pilihan yang diambil, hasil dadu, cerita, lalu apa yang didapat atau hilang.
    if (chosen?.type === 'eventChosen') place(this.#buildChosen(chosen.text));
    if (check) place(this.#buildNote(check.text, check.success ? COLORS.success : COLORS.danger));
    for (const line of shown) place(this.#buildLine(line));
    if (effects.length > 0) place(this.#buildNote(effects.join('  ·  '), COLORS.gold));

    // Teks yang terlalu panjang diperkecil sedikit; kalau masih tidak muat, baris terlama dibuang.
    const room = choicesTop - TEXT_TOP - 24;
    let scale = Math.min(1, room / Math.max(1, y));
    while (scale < MIN_TEXT_SCALE && this.#revealing.length > 1) {
      const dropped = this.#revealing.shift();
      if (!dropped) break;
      const shift = dropped.height + LINE_GAP;
      this.#lines.removeChild(dropped);
      destroyView(dropped);
      for (const line of this.#revealing) line.y -= shift;
      y -= shift;
      scale = Math.min(1, room / Math.max(1, y));
    }
    this.#lines.scale.set(Math.max(scale, 0.5));
    this.#lines.position.set(MARGIN, TEXT_TOP);

    this.#elapsed = 0;
    this.#applyReveal();
  }

  /**
   * Gambar ulang pilihan saja, tanpa mengulang teks. Dipakai sesudah tas diatur:
   * pilihan yang terkunci karena slot penuh bisa terbuka.
   */
  refreshChoices(state: GameState): void {
    if (!state.event) return;
    this.#message.text = '';
    this.#renderChoices(state);
    this.#applyReveal();
  }

  /** Pilihan dan tombol di kaki panel. Mengembalikan batas atas pilihan. */
  #renderChoices(state: GameState): number {
    const event = state.event;
    for (const child of this.#choices.removeChildren()) destroyView(child as Container);
    this.#choiceIndexes = [];
    if (!event) return PANEL.height - FOOTER_HEIGHT;
    const open = event.ended ? [] : event.choices;
    const choicesHeight = open.length * (CHOICE.height + CHOICE.gap);
    const choicesTop = PANEL.height - FOOTER_HEIGHT - choicesHeight;
    open.forEach((choice, order) => {
      const row = this.#buildChoice(state, choice, order);
      row.position.set(MARGIN, choicesTop + order * (CHOICE.height + CHOICE.gap));
      this.#choices.addChild(row);
      this.#choiceIndexes.push(choice.index);
    });
    // Selama ada pilihan, tas bisa dibuka, misalnya untuk memberi tempat pada pemberian cerita.
    const footer = event.ended
      ? createButton('Lanjutkan', () => this.#act({ type: 'leaveEvent' }), {
          width: 380,
          height: 84,
          size: 38,
        })
      : createButton('Tas', this.#onBag, { width: 260, height: 76, size: 34 });
    footer.position.set(
      PANEL.width - MARGIN - footer.width / 2,
      PANEL.height - FOOTER_HEIGHT / 2 - 4,
    );
    footer.label = event.ended ? 'event-continue' : 'event-bag';
    this.#choices.addChild(footer);
    return choicesTop;
  }

  #buildLine(line: EventLine): Container {
    const row = new Container();
    const speaker = tagValue(line.tags, 'pembicara');
    const isNote = line.tags.some((tag) => tag.trim() === 'catatan');
    if (isNote) return this.#buildNote(line.text, NOTE_COLOR);

    if (speaker) {
      const name = createLabel(speaker, {
        size: 30,
        bold: true,
        color: COLORS.gold,
        align: 'left',
      });
      name.anchor.set(0, 0);
      if (name.width > SPEAKER_WIDTH - 20) name.scale.set((SPEAKER_WIDTH - 20) / name.width);
      row.addChild(name);
    }
    const indent = speaker ? SPEAKER_WIDTH : 0;
    const text = createLabel(line.text, {
      size: 32,
      color: COLORS.text,
      align: 'left',
      wrapWidth: TEXT_WIDTH - indent,
    });
    text.anchor.set(0, 0);
    text.position.set(indent, 0);
    row.addChild(text);
    return row;
  }

  /** Pilihan yang baru diambil, sebagai pengingat di atas kelanjutan ceritanya. */
  #buildChosen(text: string): Container {
    const row = new Container();
    const label = createLabel(`›  ${text}`, {
      size: 28,
      color: COLORS.textMuted,
      align: 'left',
      wrapWidth: TEXT_WIDTH,
    });
    label.anchor.set(0, 0);
    row.addChild(label);
    return row;
  }

  #buildNote(text: string, color: number): Container {
    const row = new Container();
    const bar = new Graphics();
    const label = createLabel(text, {
      size: 28,
      bold: true,
      color,
      align: 'left',
      wrapWidth: TEXT_WIDTH - 36,
    });
    label.anchor.set(0, 0);
    label.position.set(28, 0);
    bar.roundRect(0, 4, 8, Math.max(24, label.height - 8), 4).fill(color);
    row.addChild(bar, label);
    return row;
  }

  #buildChoice(state: GameState, choice: EventChoice, order: number): Container {
    const info = describeChoice(state, this.#content, choice);
    const row = new Container();
    row.label = `event-choice:${choice.index}`;
    const face = new Graphics();
    const draw = (hover: boolean) => {
      face
        .clear()
        .roundRect(0, 0, TEXT_WIDTH, CHOICE.height, 16)
        .fill(hover && !info.locked ? COLORS.panelHover : 0x211a33)
        .stroke({ color: info.locked ? COLORS.textMuted : COLORS.gold, width: hover ? 5 : 3 });
    };
    draw(false);

    const number = createLabel(String(order + 1), {
      size: 30,
      bold: true,
      color: COLORS.textMuted,
    });
    number.position.set(38, CHOICE.height / 2);

    // Keterangan di kanan: syarat, skill check, atau battle yang menanti.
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
    const note = createLabel(notes.join('  ·  '), {
      size: 25,
      bold: true,
      color: info.locked ? COLORS.danger : info.battle ? COLORS.danger : COLORS.gold,
      align: 'left',
    });
    const noteRoom = 620;
    if (note.width > noteRoom) note.scale.set(noteRoom / note.width);
    note.position.set(TEXT_WIDTH - 24 - note.width, CHOICE.height / 2);

    const text = createLabel(choice.text, { size: 32, bold: true, align: 'left' });
    const textRoom = TEXT_WIDTH - 84 - (notes.length > 0 ? note.width + 48 : 24);
    if (text.width > textRoom) text.scale.set(textRoom / text.width);
    text.position.set(84, CHOICE.height / 2);

    row.addChild(face, number, text, note);
    row.alpha = info.locked ? 0.62 : 1;
    row.eventMode = 'static';
    row.cursor = info.locked ? 'not-allowed' : 'pointer';
    row.on('pointerover', () => draw(true));
    row.on('pointerout', () => draw(false));
    // Pilihan terkunci tetap bisa ditekan, supaya alasannya tampil.
    row.on('pointertap', () => this.#act({ type: 'chooseEvent', index: choice.index }));
    return row;
  }

  #act(action: Action): void {
    const result = this.#dispatch(action);
    if (!result.ok) {
      this.#message.text = result.error.message;
      this.#message.style.fill = COLORS.danger;
    }
  }

  /** Ambil pilihan ke-`order` (dari 0) menurut urutan tampil, misalnya lewat papan tombol. */
  chooseByOrder(order: number): void {
    const index = this.#choiceIndexes[order];
    if (index !== undefined) this.#act({ type: 'chooseEvent', index });
  }

  /** Tombol lanjut: tampilkan sisa teks dulu; kalau sudah tampil semua dan cerita tamat, tutup event. */
  proceed(): void {
    if (this.#isRevealing()) this.skipReveal();
    else if (this.#ended) this.#act({ type: 'leaveEvent' });
  }

  #isRevealing(): boolean {
    return this.#elapsed < (this.#revealing.length - 1) * REVEAL.stagger + REVEAL.fade;
  }

  /** Tampilkan semua teks seketika. */
  skipReveal(): void {
    this.#elapsed = Number.POSITIVE_INFINITY;
    this.#applyReveal();
  }

  #applyReveal(): void {
    this.#revealing.forEach((line, index) => {
      const progress = (this.#elapsed - index * REVEAL.stagger) / REVEAL.fade;
      line.alpha = Math.max(0, Math.min(1, progress));
    });
    // Pilihan baru terang sesudah teksnya tampil, tetapi tetap bisa ditekan sejak awal.
    this.#choices.alpha = this.#isRevealing() ? 0.45 : 1;
  }

  update(deltaMs: number): void {
    if (!this.#isRevealing()) return;
    this.#elapsed += deltaMs;
    this.#applyReveal();
  }

  destroy(): void {
    destroyView(this.view);
  }
}
