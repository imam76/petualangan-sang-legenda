import type { FederatedPointerEvent } from 'pixi.js';
import { type Animator, easeOutCubic } from '../animator';
import { DESIGN_HEIGHT, DESIGN_WIDTH } from '../layout';
import type { CardView } from './card-view';
import { clampCenter, type DropResult, movedPastThreshold, type Point, resolveDrop } from './drag';
import { HERO_CARD_HEIGHT, HERO_CARD_WIDTH, type HeroCardView } from './hero-card';

/** Yang dibutuhkan pengendali seret dari papan. */
export interface HeroDragHost {
  /** Ubah titik global dari event pointer menjadi koordinat desain scene. */
  toDesign(global: Point): Point;
  /** `false` selama papan sibuk (animasi, run selesai, scene ditutup): seretan tidak boleh mulai. */
  enabled(): boolean;
  /** Kartu baris terdepan per kolom. */
  frontRow(): readonly (CardView | null)[];
  /** Kolom yang boleh dipilih sekarang, dari core. */
  reachable(): ReadonlySet<number>;
  /** Tempat kartu hero berada saat diam. */
  home(): Point;
  /**
   * Lepasan di kartu terjangkau. Mengembalikan `false` kalau langkahnya tidak
   * berjalan (core menolak, atau papan membuka pratinjau dulu): kartu hero pulang.
   */
  pick(column: number): boolean;
  /** Lepasan di kartu baris terdepan yang tak terjangkau. */
  rejected(column: number): void;
}

interface Press {
  readonly pointerId: number;
  readonly start: Point;
  /** Jarak dari titik tengah kartu ke pointer saat ditekan, supaya kartu tidak melompat ke pointer. */
  readonly grab: Point;
}

/**
 * Seret-lepas kartu hero. Menyeret lalu melepas di kartu baris terdepan sama
 * artinya dengan memilih kartu itu: pengendali ini hanya menerjemahkan gerakan
 * pointer menjadi `pick`, sedangkan aturan kolom tetap diputuskan core.
 * Tekanan di kartu hero tanpa gerakan berarti (ketukan) tidak melakukan apa-apa.
 */
export class HeroDrag {
  readonly #card: HeroCardView;
  readonly #host: HeroDragHost;
  readonly #animator: Animator;

  #press: Press | null = null;
  #dragging = false;
  #reachable: ReadonlySet<number> = new Set();
  /** Selama kartu meluncur pulang, tekanan baru diabaikan. */
  #returning = false;

  constructor(card: HeroCardView, host: HeroDragHost, animator: Animator) {
    this.#card = card;
    this.#host = host;
    this.#animator = animator;

    const view = card.view;
    view.on('pointerdown', this.#onDown);
    view.on('globalpointermove', this.#onMove);
    view.on('pointerup', this.#onUp);
    view.on('pointerupoutside', this.#onUp);
  }

  /** `true` selama kartu sedang diseret. */
  get dragging(): boolean {
    return this.#dragging;
  }

  /**
   * Batalkan seretan tanpa menggerakkan kartu: penanda dihapus dan kartu
   * dilepas di tempatnya. Dipakai kalau papan mendadak sibuk atau ditutup.
   */
  cancel(): void {
    const wasDragging = this.#dragging;
    this.#press = null;
    this.#dragging = false;
    if (wasDragging) {
      this.#clearHints();
      this.#card.setDragging(false);
    }
  }

  /**
   * Hentikan seretan karena pointer hilang (jendela kehilangan fokus, sentuhan
   * dibatalkan sistem): penanda dihapus dan kartu pulang tanpa mengubah state.
   */
  abort(): void {
    const wasDragging = this.#dragging;
    this.cancel();
    if (wasDragging) this.#glideHome();
  }

  readonly #onDown = (event: FederatedPointerEvent): void => {
    if (!this.#host.enabled() || this.#returning) return;
    // Tekanan baru menggantikan seretan lama yang tak sempat selesai (misalnya pointer hilang).
    this.cancel();
    const point = this.#host.toDesign(event.global);
    const view = this.#card.view;
    this.#press = {
      pointerId: event.pointerId,
      start: point,
      grab: { x: point.x - view.x, y: point.y - view.y },
    };
  };

  readonly #onMove = (event: FederatedPointerEvent): void => {
    const press = this.#press;
    if (!press || event.pointerId !== press.pointerId) return;
    if (!this.#host.enabled()) {
      // Papan mendadak sibuk: papan sendiri yang mengatur ke mana kartu hero pergi.
      this.cancel();
      return;
    }
    if (event.pointerType === 'mouse' && event.buttons === 0) {
      // Tombol mouse sudah dilepas tetapi lepasannya tak sampai ke sini: anggap seretan batal.
      this.abort();
      return;
    }

    const point = this.#host.toDesign(event.global);
    if (!this.#dragging) {
      if (!movedPastThreshold(press.start, point)) return;
      this.#begin();
    }

    const center = clampCenter(
      { x: point.x - press.grab.x, y: point.y - press.grab.y },
      HERO_CARD_WIDTH / 2,
      HERO_CARD_HEIGHT / 2,
      { width: DESIGN_WIDTH, height: DESIGN_HEIGHT },
    );
    this.#card.view.position.set(center.x, center.y);
    this.#markHovered(event.global);
  };

  readonly #onUp = (event: FederatedPointerEvent): void => {
    const press = this.#press;
    if (!press || event.pointerId !== press.pointerId) return;
    const wasDragging = this.#dragging;
    // Hasil lepasan dihitung dari tempat pointer sebelum penanda dihapus.
    const drop = wasDragging ? this.#dropAt(event.global) : null;
    this.cancel();
    if (!drop) return;

    if (drop.kind === 'pick' && this.#host.pick(drop.column)) {
      // Papan yang melanjutkan: kartu hero meluncur ke kolom barunya mengikuti animasi langkah.
      return;
    }
    if (drop.kind === 'unreachable') this.#host.rejected(drop.column);
    this.#glideHome();
  };

  #begin(): void {
    this.#dragging = true;
    this.#reachable = this.#host.reachable();
    this.#card.setDragging(true);
    // Tidak perlu memindah urutan gambar: scene papan sudah menaruh hero di atas kartu papan
    // dan di bawah panel. Memindahnya ke anak terakhir membuat hero menutupi panel event/toko.
    this.#markHovered(null);
  }

  /** Kolom kartu baris terdepan di bawah titik global, atau `null`. */
  #columnAt(global: Point): number | null {
    const row = this.#host.frontRow();
    for (let column = 0; column < row.length; column++) {
      if (row[column]?.containsGlobal(global)) return column;
    }
    return null;
  }

  #dropAt(global: Point): DropResult {
    return resolveDrop(this.#columnAt(global), this.#reachable);
  }

  /** Tandai tujuan yang sah, dan beri penekanan pada kartu yang sedang ditunjuk. */
  #markHovered(global: Point | null): void {
    const over = global ? this.#dropAt(global) : null;
    this.#host.frontRow().forEach((card, column) => {
      if (!card) return;
      if (over && over.kind !== 'outside' && over.column === column) {
        card.setDropHint(over.kind === 'pick' ? 'target' : 'rejected');
      } else {
        card.setDropHint(this.#reachable.has(column) ? 'valid' : 'none');
      }
    });
  }

  #clearHints(): void {
    for (const card of this.#host.frontRow()) card?.setDropHint('none');
  }

  /** Luncurkan kartu kembali ke tempatnya; state papan tidak berubah. */
  #glideHome(): void {
    const home = this.#host.home();
    this.#returning = true;
    void this.#animator
      .to(this.#card.view, { x: home.x, y: home.y }, 190, easeOutCubic)
      .then(() => {
        this.#returning = false;
      });
  }
}
