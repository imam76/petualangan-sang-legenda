import { Container } from 'pixi.js';
import { CENTER_COLUMN, type GameEvent, type GameState, previewBattle } from '../../core';
import { Animator, easeInOutCubic } from '../animator';
import { BattlePreviewPanel } from '../board/battle-preview';
import { CardView } from '../board/card-view';
import { describeStep, type FeedbackTone } from '../board/describe';
import { HeroCardView } from '../board/hero-card';
import { HeroDrag } from '../board/hero-drag';
import { Hud } from '../board/hud';
import { destroyView } from '../destroy';
import type { Scene } from '../scene';
import { COLORS } from '../theme';
import { createBackdrop, createLabel } from '../ui';
import type { SceneContext } from './context';

/**
 * Letak tiap baris papan. Indeks 0 baris terdepan; baris belakang digambar
 * lebih kecil dan redup. Baris terdepan berhenti di y 875 supaya kartu hero
 * muat di bawahnya.
 */
const ROW_SLOTS = [
  { y: 735, scale: 1, alpha: 1 },
  { y: 450, scale: 0.9, alpha: 0.9 },
  { y: 185, scale: 0.8, alpha: 0.75 },
] as const;
/** Letak baris baru sebelum masuk ke papan. */
const ENTRY_SLOT = { y: 50, scale: 0.72, alpha: 0 } as const;

const BOARD_CENTER_X = 1230;
const COLUMN_SPACING = 264;
/** Titik tengah kartu hero saat diam, tepat di bawah baris terdepan. */
const HERO_Y = 982;

const POPUP_COLORS: Record<FeedbackTone, number> = {
  bad: COLORS.danger,
  good: COLORS.success,
  neutral: COLORS.text,
};

type Slot = { readonly y: number; readonly scale: number; readonly alpha: number };

function columnX(column: number, scale = 1): number {
  return BOARD_CENTER_X + (column - CENTER_COLUMN) * COLUMN_SPACING * scale;
}

/**
 * Scene papan: menampilkan baris kartu, hero, dan HUD dari state run. Kartu
 * yang ditekan dikirim sebagai action; tampilan lalu dianimasikan mengikuti
 * event yang dikembalikan core.
 */
export function createRunScene(context: SceneContext): Scene {
  const session = context.session;
  if (!session) throw new Error('Scene papan dibuka tanpa run yang berjalan');
  const { content } = session;
  const region = content.region(session.state.regionId);

  /** Kolom kartu yang bisa dipilih sekarang, dari core. */
  const reachableColumns = () =>
    new Set(
      session
        .legalActions()
        .flatMap((action) => (action.type === 'pickCard' ? [action.column] : [])),
    );

  const view = new Container();
  const cardLayer = new Container();
  const popupLayer = new Container();
  const animator = new Animator();
  const hud = new Hud(region.name, region.length, session.state.seed);

  // Label memudahkan mencari bagian scene di PixiJS DevTools.
  cardLayer.label = 'cards';
  hud.view.label = 'hud';
  const heroCard = new HeroCardView();
  const hero = heroCard.view;
  hero.position.set(columnX(session.state.hero.column), HERO_Y);

  /** Tampilan kartu per baris dan kolom, mengikuti `state.board.rows`. */
  let rows: (CardView | null)[][] = [];
  let animating = false;
  let destroyed = false;
  /** Pratinjau battle yang sedang terbuka; selama itu papan tidak menerima pilihan lain. */
  let previewPanel: BattlePreviewPanel | null = null;

  const place = (card: CardView, slot: Slot, column: number) => {
    card.view.position.set(columnX(column, slot.scale), slot.y);
    card.view.scale.set(slot.scale);
    card.view.alpha = slot.alpha;
  };

  const moveTo = (card: CardView, slot: Slot, column: number, durationMs: number) => {
    const from = {
      x: card.view.x,
      y: card.view.y,
      scale: card.view.scale.x,
      alpha: card.view.alpha,
    };
    const to = { x: columnX(column, slot.scale), y: slot.y, scale: slot.scale, alpha: slot.alpha };
    return animator.run(
      durationMs,
      (progress) => {
        card.view.position.set(
          from.x + (to.x - from.x) * progress,
          from.y + (to.y - from.y) * progress,
        );
        card.view.scale.set(from.scale + (to.scale - from.scale) * progress);
        card.view.alpha = from.alpha + (to.alpha - from.alpha) * progress;
      },
      easeInOutCubic,
    );
  };

  /** Jelaskan aturan kolom, supaya kartu yang tak merespons tidak terasa seperti kerusakan. */
  const explainBlocked = (card: CardView) => {
    hud.setLog(
      'Kartu itu tidak terjangkau. Hero hanya bisa memilih kartu di kolomnya sendiri atau di sebelahnya.',
      'neutral',
    );
    const x = card.view.x;
    void animator.run(
      260,
      (progress) => {
        card.view.x = x + Math.sin(progress * Math.PI * 4) * 9 * (1 - progress);
      },
      (t) => t,
    );
  };

  const closePreview = () => {
    const panel = previewPanel;
    previewPanel = null;
    if (panel) {
      popupLayer.removeChild(panel.view);
      destroyView(panel.view);
    }
  };

  /**
   * Pilih kartu di `column`. Kartu monster membuka pratinjau dulu dan baru
   * dikirim ke core setelah pemain mengonfirmasi; kartu lain langsung dikirim.
   * Mengembalikan `true` kalau langkah benar-benar berjalan.
   */
  const choose = (column: number): boolean => {
    if (previewPanel) return false;
    const preview = previewBattle(session.state, content, column);
    if (!preview) return session.dispatch({ type: 'pickCard', column }).ok;
    previewPanel = new BattlePreviewPanel(preview, content, {
      onConfirm: () => {
        closePreview();
        if (!animating && !destroyed) session.dispatch({ type: 'pickCard', column });
      },
      onCancel: closePreview,
    });
    popupLayer.addChild(previewPanel.view);
    return false;
  };

  const createCard = (cardId: string, column: number): CardView => {
    const card = new CardView(content.card(cardId), content);
    card.onTap = () => {
      if (!animating && !destroyed) choose(column);
    };
    card.onBlockedTap = () => {
      if (!animating && !destroyed) explainBlocked(card);
    };
    cardLayer.addChild(card.view);
    return card;
  };

  const createRow = (cardIds: readonly (string | null)[], slot: Slot) =>
    cardIds.map((cardId, column) => {
      if (cardId === null) return null;
      const card = createCard(cardId, column);
      place(card, slot, column);
      return card;
    });

  /** Bangun ulang seluruh papan dari state. */
  const rebuild = (state: GameState) => {
    for (const card of rows.flat()) if (card) destroyView(card.view);
    rows = state.board.rows.map((row, rowIndex) =>
      createRow(row, ROW_SLOTS[rowIndex] ?? ROW_SLOTS[2]),
    );
    hero.position.set(columnX(state.hero.column), HERO_Y);
    heroCard.sync(state.hero);
  };

  /** Tandai kartu baris terdepan yang bisa dipilih; sisanya redup atau menunggu. */
  const refreshModes = () => {
    const reachable = reachableColumns();
    rows.forEach((row, rowIndex) => {
      row.forEach((card, column) => {
        if (!card) return;
        if (rowIndex > 0) card.setMode('upcoming');
        else card.setMode(reachable.has(column) ? 'selectable' : 'blocked');
      });
    });
  };

  const matchesState = (state: GameState) =>
    JSON.stringify(rows.map((row) => row.map((card) => card?.cardId ?? null))) ===
    JSON.stringify(state.board.rows);

  const showPopup = (text: string, tone: FeedbackTone, x: number, y: number) => {
    const popup = createLabel(text, { size: 54, bold: true, color: POPUP_COLORS[tone] });
    popup.position.set(x, y);
    popupLayer.addChild(popup);
    void animator
      .run(950, (progress) => {
        popup.y = y - 130 * progress;
        popup.alpha = progress < 0.6 ? 1 : 1 - (progress - 0.6) / 0.4;
      })
      .then(() => destroyView(popup));
  };

  /** Animasikan satu langkah mengikuti event dari core, lalu samakan tampilan dengan state. */
  const playStep = async (state: GameState, events: readonly GameEvent[]) => {
    animating = true;
    drag.cancel();
    for (const card of rows.flat()) card?.setMode('upcoming');

    // Kartu hero yang dilepas dari seretan sudah berada di atas kartu tujuan: ia langsung
    // meluncur ke kolom barunya, tidak menunggu kartu diselesaikan seperti pada ketukan.
    const lifted = Math.abs(hero.y - HERO_Y) > 0.5;
    const settling = lifted
      ? animator.to(hero, { x: columnX(state.hero.column), y: HERO_Y }, 190, easeInOutCubic)
      : null;

    const picked = events.find((event) => event.type === 'cardPicked');
    const front = rows[0] ?? [];
    const pickedCard = picked?.type === 'cardPicked' ? (front[picked.column] ?? null) : null;

    // Kartu terpilih menonjol, lalu akibatnya tampil di HUD.
    if (pickedCard) {
      cardLayer.addChild(pickedCard.view);
      await animator.run(110, (progress) => pickedCard.view.scale.set(1 + 0.14 * progress));
      if (destroyed) return;
    }

    // Kartu monster membuka battle; papan menunggu sampai battle selesai.
    if (events.some((event) => event.type === 'battleStarted')) {
      await animator.wait(180);
      if (!destroyed) context.goTo('battle');
      return;
    }

    hud.sync(state);
    heroCard.sync(state.hero);
    const feedback = describeStep(events, content);
    if (feedback) {
      hud.setLog(feedback.log, feedback.tone);
      if (pickedCard)
        showPopup(feedback.popup, feedback.tone, pickedCard.view.x, pickedCard.view.y - 60);
    }
    for (const event of events) {
      if (event.type === 'heroDamaged' || event.type === 'heroHealed') hud.bump('hp', animator);
      if (event.type === 'heroDamaged' && event.absorbed > 0) hud.bump('shield', animator);
      if (event.type === 'shieldGained') hud.bump('shield', animator);
      if (event.type === 'coinsGained') hud.bump('coins', animator);
    }
    if (
      events.some((event) => ['heroDamaged', 'heroHealed', 'shieldGained'].includes(event.type))
    ) {
      heroCard.bump(animator);
    }

    const outcome = events.find((event) => event.type === 'runEnded');
    if (outcome?.type === 'runEnded' && outcome.outcome === 'lost') {
      // Hero tumbang: papan tidak bergerak. Beri waktu membaca, lalu ke layar hasil.
      await animator.wait(800);
      if (!destroyed) context.goTo('result');
      return;
    }

    // Baris terdepan hilang dan hero pindah kolom.
    const moved = events.find((event) => event.type === 'heroMoved');
    const leaving = front.filter((card): card is CardView => card !== null);
    await Promise.all([
      ...leaving.map((card) =>
        animator.to(
          card.view,
          { alpha: 0, y: card.view.y + (card === pickedCard ? -50 : 40) },
          170,
        ),
      ),
      settling ??
        (moved?.type === 'heroMoved'
          ? animator.to(hero, { x: columnX(moved.column) }, 190, easeInOutCubic)
          : Promise.resolve()),
    ]);
    if (destroyed) return;
    for (const card of leaving) destroyView(card.view);

    // Baris lain turun dan baris baru masuk dari belakang.
    const advanced = events.find((event) => event.type === 'boardAdvanced');
    if (advanced?.type === 'boardAdvanced') {
      rows.shift();
      const moves: Promise<void>[] = [];
      rows.forEach((row, rowIndex) => {
        const slot = ROW_SLOTS[rowIndex] ?? ROW_SLOTS[2];
        row.forEach((card, column) => {
          if (card) moves.push(moveTo(card, slot, column, 230));
        });
      });
      if (advanced.drawn) {
        const slot = ROW_SLOTS[rows.length] ?? ROW_SLOTS[2];
        const entering = createRow(advanced.drawn, ENTRY_SLOT);
        // Kartu baru berada di belakang kartu lain selama masuk.
        for (const card of entering) if (card) cardLayer.addChildAt(card.view, 0);
        rows.push(entering);
        entering.forEach((card, column) => {
          if (card) moves.push(moveTo(card, slot, column, 250));
        });
      }
      await Promise.all(moves);
      if (destroyed) return;
    }

    if (outcome?.type === 'runEnded') {
      await animator.wait(400);
      if (!destroyed) context.goTo('result');
      return;
    }

    // Jaring pengaman: kalau animasi dan state sampai berbeda, state yang benar.
    if (!matchesState(state)) {
      console.warn('Tampilan papan tidak cocok dengan state; papan dibangun ulang.');
      rebuild(state);
    }
    animating = false;
    refreshModes();
  };

  const drag = new HeroDrag(
    heroCard,
    {
      toDesign: (global) => view.toLocal(global),
      enabled: () => !animating && !destroyed && previewPanel === null,
      frontRow: () => rows[0] ?? [],
      reachable: reachableColumns,
      home: () => ({ x: columnX(session.state.hero.column), y: HERO_Y }),
      pick: choose,
      rejected: (column) => {
        const card = rows[0]?.[column];
        if (card) explainBlocked(card);
      },
    },
    animator,
  );
  // Pointer yang hilang di tengah seretan (fokus jendela pindah, sentuhan dibatalkan sistem).
  const abortDrag = () => drag.abort();
  window.addEventListener('pointercancel', abortDrag);
  window.addEventListener('blur', abortDrag);

  rebuild(session.state);
  hud.sync(session.state);
  refreshModes();
  // Hasil battle yang baru selesai tampil sebagai catatan pertama di HUD.
  const note = context.takeNote();
  if (note) hud.setLog(note.text, note.tone);
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') closePreview();
  };
  window.addEventListener('keydown', onKey);

  const unsubscribe = session.subscribe((state, events) => {
    void playStep(state, events);
  });

  view.addChild(createBackdrop(0x16212b), hud.view, cardLayer, hero, popupLayer);

  return {
    view,
    update(deltaMs) {
      animator.update(deltaMs);
      for (const card of rows.flat()) card?.update(deltaMs);
    },
    destroy() {
      destroyed = true;
      unsubscribe();
      window.removeEventListener('pointercancel', abortDrag);
      window.removeEventListener('blur', abortDrag);
      window.removeEventListener('keydown', onKey);
      animator.clear();
    },
  };
}
