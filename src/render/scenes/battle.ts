import { Container, Graphics } from 'pixi.js';
import {
  type Action,
  DEFEND_BASE_SHIELD,
  type GameEvent,
  type GameState,
  HERO_ACTIONS_PER_TURN,
  heroSkills,
  heroStats,
  legalActions,
  weaponDiceOf,
} from '../../core';
import { Animator, easeInOutCubic, easeOutCubic } from '../animator';
import { ActionButton, BUTTON_WIDTH } from '../battle/action-button';
import {
  describeEnemy,
  describeEvent,
  describeIntent,
  skillAvailability,
} from '../battle/describe';
import { DiceTray } from '../battle/dice-tray';
import { EnemyView } from '../battle/enemy-view';
import { HeroPanel } from '../battle/hero-panel';
import { applyEvent, type BattleViewModel, viewOf } from '../battle/view-model';
import type { FeedbackTone } from '../board/describe';
import { destroyView } from '../destroy';
import type { Scene } from '../scene';
import { BATTLE_BACKDROP, COLORS } from '../theme';
import { createBackdrop, createLabel } from '../ui';
import type { SceneContext } from './context';

// Tata letak pada bidang desain 1920 x 1080.
const ENEMY_CENTER_X = 1200;
const ENEMY_SPACING = 440;
const ENEMY_Y = 435;
const DICE_Y = 650;
const BANNER_Y = 340;
const HEADER_Y = 706;
const ROW_Y = [806, 906, 1006] as const;
const BUTTON_LEFT = 560;
const BUTTON_GAP = 20;
const HINT_LEFT = 1010;
const HINT_WIDTH = 860;
const LOG_LEFT = 50;
const LOG_TOP = 478;
const LOG_BOTTOM = 1050;
const LOG_WIDTH = 410;
const FAST_FORWARD = 3;

const TONE_COLORS: Record<FeedbackTone, number> = {
  bad: COLORS.danger,
  good: COLORS.success,
  neutral: COLORS.text,
};

/** Sisi kanan tempat tombol boleh berakhir. */
const BUTTON_RIGHT = 1880;

const enemyX = (slot: number) => ENEMY_CENTER_X + (slot - 1) * ENEMY_SPACING;

/**
 * Lebar dan letak tombol dalam satu baris berisi `count` tombol. Tombol selebar
 * `BUTTON_WIDTH` kalau muat; baris yang penuh (skill tambahan dari item) menyempitkannya.
 */
const rowLayout = (count: number) => {
  const width = Math.min(
    BUTTON_WIDTH,
    Math.floor(
      (BUTTON_RIGHT - BUTTON_LEFT - (Math.max(1, count) - 1) * BUTTON_GAP) / Math.max(1, count),
    ),
  );
  return { width, x: (column: number) => BUTTON_LEFT + width / 2 + column * (width + BUTTON_GAP) };
};

/** Aksi yang menunggu pemain memilih musuh sasaran. */
type Pending = { readonly kind: 'attack' } | { readonly kind: 'skill'; readonly skillId: string };

/**
 * Scene battle: hero di kiri, musuh (sampai tiga) dengan niatnya di atas
 * masing-masing, dan tombol aksi di bawah. Pemain memilih aksi lewat mouse atau
 * sentuhan; tiap aksi dikirim ke core, lalu event yang dikembalikan diputar
 * berurutan sebagai animasi. Tampilan hanya membaca state dan event; aturannya
 * seluruhnya di core.
 */
export function createBattleScene(context: SceneContext): Scene {
  const session = context.session;
  if (!session) throw new Error('Scene battle dibuka tanpa run yang berjalan');
  const { content } = session;

  const view = new Container();
  const animator = new Animator();
  const initial = viewOf(session.state);
  if (!initial) {
    // Tidak ada battle (misalnya dibuka langsung): kembali ke tempat yang semestinya.
    queueMicrotask(() => context.goTo(session.state.phase === 'ended' ? 'result' : 'run'));
    return { view };
  }
  let model: BattleViewModel = initial;

  const backdrop = createBackdrop(BATTLE_BACKDROP);
  backdrop.eventMode = 'static';
  const heroPanel = new HeroPanel(content);
  heroPanel.setIdentity(session.state.hero.name, session.state.hero.portrait);
  const enemyLayer = new Container();
  const effectLayer = new Container();
  const tray = new DiceTray(animator);
  tray.view.position.set(ENEMY_CENTER_X, DICE_Y);
  heroPanel.view.label = 'hero-panel';
  enemyLayer.label = 'enemies';

  const roundLabel = createLabel('', { size: 44, bold: true, color: COLORS.gold });
  roundLabel.position.set(ENEMY_CENTER_X, 66);
  const turnLabel = createLabel('', { size: 34, bold: true, align: 'left' });
  turnLabel.position.set(BUTTON_LEFT, HEADER_Y);
  const hintLabel = createLabel('', {
    size: 23,
    color: COLORS.textMuted,
    align: 'left',
    wrapWidth: HINT_WIDTH,
  });
  hintLabel.anchor.set(0, 0.5);
  hintLabel.position.set(HINT_LEFT, HEADER_Y + 14);
  const pips = new Graphics();
  pips.position.set(BUTTON_LEFT + 330, HEADER_Y);
  const pipsLabel = createLabel('Aksi', { size: 24, color: COLORS.textMuted, align: 'left' });
  pipsLabel.position.set(BUTTON_LEFT + 262, HEADER_Y + 2);

  const logLayer = new Container();
  const logLines: { text: string; tone: FeedbackTone }[] = [];

  let destroyed = false;
  let busy = false;
  let fast = false;
  let pending: Pending | null = null;
  /** Giliran siapa yang sedang ditampilkan. */
  let turn: 'hero' | 'enemy' = 'hero';
  let actionsShown = HERO_ACTIONS_PER_TURN;

  // Hint dan log

  const idleHint =
    'Arahkan (mouse) atau tahan (sentuhan) sebuah tombol untuk membaca keterangannya. Ketuk musuh untuk melihat niat dan statusnya.';
  let hintOverride: { text: string; tone: FeedbackTone } | null = null;
  const refreshHint = () => {
    const targeting = pending
      ? {
          text: 'Pilih musuh yang jadi sasaran: ketuk salah satu musuh yang bersinar emas. Ketuk di tempat lain untuk batal.',
          tone: 'neutral' as const,
        }
      : null;
    const shown = hintOverride ?? targeting ?? { text: idleHint, tone: 'neutral' as const };
    hintLabel.text = shown.text;
    hintLabel.style.fill = shown.tone === 'neutral' ? COLORS.textMuted : TONE_COLORS[shown.tone];
  };
  const setHint = (text: string | null, tone: FeedbackTone = 'neutral') => {
    hintOverride = text === null ? null : { text, tone };
    refreshHint();
  };

  const redrawLog = () => {
    for (const child of logLayer.removeChildren()) destroyView(child as Container);
    // Muat sebanyak mungkin baris terbaru di ruang yang tersedia.
    const labels = logLines.map((line) =>
      createLabel(line.text, {
        size: 23,
        color: TONE_COLORS[line.tone] === COLORS.text ? COLORS.textMuted : TONE_COLORS[line.tone],
        align: 'left',
        wrapWidth: LOG_WIDTH,
      }),
    );
    let y = LOG_BOTTOM;
    const placed: { label: (typeof labels)[number]; y: number }[] = [];
    for (let i = labels.length - 1; i >= 0; i--) {
      const label = labels[i];
      if (!label) continue;
      const height = label.height + 6;
      if (y - height < LOG_TOP) {
        destroyView(label);
        continue;
      }
      y -= height;
      placed.push({ label, y: y + height / 2 });
    }
    for (const { label, y: at } of placed) {
      label.position.set(LOG_LEFT, at);
      logLayer.addChild(label);
    }
  };
  const pushLog = (text: string, tone: FeedbackTone) => {
    logLines.push({ text, tone });
    if (logLines.length > 40) logLines.shift();
    redrawLog();
  };

  // Musuh

  const enemyViews = new Map<number, EnemyView>();
  const names = new Map<number, string>();

  const showEnemyInfo = (slot: number) => {
    const enemy = model.enemies.find((candidate) => candidate.slot === slot);
    if (enemy) setHint(describeEnemy(content, model.hero, enemy));
  };

  const makeEnemyView = (slot: number, monsterId: string): EnemyView => {
    const monster = content.monster(monsterId);
    const enemyView = new EnemyView(monster, slot, content);
    enemyView.view.position.set(enemyX(slot), ENEMY_Y);
    enemyView.onTap = () => onEnemyTap(slot);
    names.set(slot, monster.name);
    enemyViews.set(slot, enemyView);
    enemyLayer.addChild(enemyView.view);
    return enemyView;
  };

  /** Samakan semua tampilan musuh dengan model: tambah yang baru, buang yang hilang. */
  const renderEnemies = () => {
    const live = new Set(model.enemies.map((enemy) => enemy.slot));
    const waiting = new Set(model.reinforcements.map((pending) => pending.slot));
    for (const [slot, enemyView] of [...enemyViews]) {
      if (!live.has(slot) && !waiting.has(slot)) {
        enemyViews.delete(slot);
        enemyLayer.removeChild(enemyView.view);
        destroyView(enemyView.view);
      }
    }
    for (const pendingEnemy of model.reinforcements) {
      const existing = enemyViews.get(pendingEnemy.slot);
      if (!existing) makeEnemyView(pendingEnemy.slot, pendingEnemy.monsterId).setGhost(true);
    }
    for (const enemy of model.enemies) {
      const existing = enemyViews.get(enemy.slot);
      const enemyView = existing ?? makeEnemyView(enemy.slot, enemy.monsterId);
      if (enemyView.monsterId !== enemy.monsterId) continue;
      if (enemyView.ghost) enemyView.setGhost(false);
      enemyView.sync(enemy, model.hero);
      enemyView.setTargetable(pending !== null && !busy);
    }
  };

  // Tombol aksi

  const buttonLayer = new Container();
  buttonLayer.label = 'actions';
  const buttons: { button: ActionButton; update: () => void }[] = [];
  let builtFor = '';

  const addButton = (
    column: number,
    row: number,
    label: string,
    cost: number,
    info: { title: string; body: string },
    evaluate: () => { enabled: boolean; note: string | null; armed: boolean },
    act: () => void,
    rowCount = 4,
  ) => {
    const layout = rowLayout(rowCount);
    const button = new ActionButton({
      label,
      width: layout.width,
      cost,
      onInfo: (show) => setHint(show ? `${info.title}. ${info.body}` : null),
      onTap: () => {
        if (busy || destroyed) return;
        const state = evaluate();
        if (!state.enabled) {
          setHint(
            state.note ? `${label}: ${state.note}.` : `${label} belum bisa dipakai sekarang.`,
            'bad',
          );
          return;
        }
        act();
      },
    });
    button.view.position.set(layout.x(column), ROW_Y[row] ?? ROW_Y[2]);
    buttonLayer.addChild(button.view);
    buttons.push({
      button,
      update: () => {
        const state = evaluate();
        button.setState({ enabled: state.enabled && !busy, note: state.note, armed: state.armed });
      },
    });
  };

  const dispatch = (action: Action) => {
    pending = null;
    setHint(null);
    for (const enemyView of enemyViews.values()) enemyView.setTargetable(false);
    session.dispatch(action);
  };

  const livingSlots = () =>
    (session.state.battle?.enemies ?? []).filter((e) => e.hp > 0).map((e) => e.slot);

  /** Pilih sasaran kalau perlu: satu musuh langsung ditarget, lebih dari satu menunggu ketukan pemain. */
  const needTarget = (choice: Pending) => {
    const slots = livingSlots();
    if (slots.length === 1) {
      const only = slots[0] as number;
      dispatch(
        choice.kind === 'attack'
          ? { type: 'attack', target: only }
          : { type: 'useSkill', skillId: choice.skillId, target: only },
      );
      return;
    }
    pending =
      pending &&
      pending.kind === choice.kind &&
      (choice.kind === 'attack' || (pending.kind === 'skill' && pending.skillId === choice.skillId))
        ? null
        : choice;
    renderEnemies();
    refreshButtons();
    refreshHint();
  };

  const onEnemyTap = (slot: number) => {
    if (destroyed) return;
    if (pending && !busy) {
      const choice = pending;
      if (!livingSlots().includes(slot)) return;
      dispatch(
        choice.kind === 'attack'
          ? { type: 'attack', target: slot }
          : { type: 'useSkill', skillId: choice.skillId, target: slot },
      );
      return;
    }
    showEnemyInfo(slot);
  };

  const buildButtons = () => {
    const state = session.state;
    const battle = state.battle;
    const skillIds = heroSkills(state.hero, content);
    const stats = heroStats(state.hero, content);
    const weaponDice = weaponDiceOf(state.hero, content);
    // Tombol dibangun ulang kalau yang menentukan tulisannya berubah (senjata, stat, skill, inventory).
    const key = `${skillIds.join(',')}|${state.hero.consumables.join(',')}|${weaponDice}|${Object.values(stats).join(',')}`;
    if (key === builtFor) return;
    builtFor = key;
    for (const child of buttonLayer.removeChildren()) destroyView(child as Container);
    buttons.length = 0;
    if (!battle) return;

    const legal = () => legalActions(session.state, content);

    addButton(
      0,
      0,
      'Serang',
      1,
      {
        title: 'Serang',
        body: `Dadu senjata ${weaponDice} + Kekuatan ${stats.strength} ke satu musuh. Damage minimal 1; tidak ada serangan yang meleset.`,
      },
      () => ({
        enabled: legal().some((action) => action.type === 'attack'),
        note: null,
        armed: pending?.kind === 'attack',
      }),
      () => needTarget({ kind: 'attack' }),
      3,
    );
    addButton(
      1,
      0,
      'Bertahan',
      1,
      {
        title: 'Bertahan',
        body: `Perisai sementara ${DEFEND_BASE_SHIELD} + Kelincahan ${stats.agility} = ${DEFEND_BASE_SHIELD + stats.agility}. Menyerap damage sebelum Perisai dan HP, dan hilang di awal giliran Anda berikutnya.`,
      },
      () => ({
        enabled: legal().some((action) => action.type === 'defend'),
        note: null,
        armed: false,
      }),
      () => dispatch({ type: 'defend' }),
      3,
    );
    addButton(
      2,
      0,
      'Akhiri giliran',
      0,
      {
        title: 'Akhiri giliran',
        body: 'Sisa aksi hangus dan musuh langsung bergerak. Giliran juga berakhir sendiri begitu aksi habis.',
      },
      () => ({ enabled: true, note: null, armed: false }),
      () => dispatch({ type: 'endTurn' }),
      3,
    );

    [...new Set(state.hero.consumables)].forEach((itemId, index) => {
      const item = content.item(itemId);
      const count = state.hero.consumables.filter((id) => id === itemId).length;
      addButton(
        index,
        1,
        count > 1 ? `${item.name} ×${count}` : item.name,
        1,
        { title: item.name, body: `${item.description ?? 'Item habis pakai.'} Terpakai habis.` },
        () => ({
          enabled: legal().some((action) => action.type === 'useItem' && action.itemId === itemId),
          note: item.description ?? null,
          armed: false,
        }),
        () => dispatch({ type: 'useItem', itemId }),
        4,
      );
    });

    skillIds.forEach((skillId, index) => {
      const skill = content.skill(skillId);
      addButton(
        index,
        2,
        skill.name,
        skill.actionCost,
        {
          title: skill.name,
          body: `${skill.description} Biaya ${skill.actionCost} aksi, cooldown ${skill.cooldown} giliran.`,
        },
        () => {
          const current = session.state.battle;
          const availability = skillAvailability(
            skill,
            current?.cooldowns[skillId] ?? 0,
            current?.actionsLeft ?? 0,
            livingSlots().length > 0,
          );
          return {
            enabled: availability.available,
            note: availability.reason,
            armed: pending?.kind === 'skill' && pending.skillId === skillId,
          };
        },
        () => {
          if (skill.target === 'enemy') needTarget({ kind: 'skill', skillId });
          else dispatch({ type: 'useSkill', skillId });
        },
        skillIds.length,
      );
    });
    refreshButtons();
  };

  const refreshButtons = () => {
    for (const entry of buttons) entry.update();
  };

  // Header dan angka

  const drawPips = (left: number) => {
    pips.clear();
    for (let i = 0; i < HERO_ACTIONS_PER_TURN; i++) {
      const x = i * 40;
      const filled = i < left;
      pips.poly([x, -14, x + 14, 0, x, 14, x - 14, 0]);
      if (filled) pips.fill(COLORS.gold);
      else pips.stroke({ color: COLORS.gold, width: 3, alpha: 0.5 });
    }
  };

  const refreshHeader = () => {
    roundLabel.text = `Ronde ${model.round}`;
    if (turn === 'hero' && !busy) {
      turnLabel.text = 'Giliran Anda';
      turnLabel.style.fill = COLORS.gold;
      drawPips(actionsShown);
      pips.visible = true;
      pipsLabel.visible = true;
    } else {
      turnLabel.text = turn === 'hero' ? 'Giliran Anda…' : 'Giliran musuh…';
      turnLabel.style.fill = turn === 'hero' ? COLORS.gold : COLORS.danger;
      pips.visible = false;
      pipsLabel.visible = false;
    }
  };

  /** Samakan semuanya dengan model dan state sekarang. */
  const renderAll = () => {
    heroPanel.sync(model.hero);
    renderEnemies();
    refreshHeader();
  };

  // Efek

  const popup = (text: string, tone: FeedbackTone, x: number, y: number, size = 50) => {
    const label = createLabel(text, { size, bold: true, color: TONE_COLORS[tone] });
    label.position.set(x, y);
    effectLayer.addChild(label);
    void animator
      .run(
        900,
        (progress) => {
          label.y = y - 110 * progress;
          label.alpha = progress < 0.6 ? 1 : 1 - (progress - 0.6) / 0.4;
          label.scale.set(1 + 0.25 * Math.sin(Math.min(1, progress * 4) * Math.PI * 0.5));
        },
        (t) => t,
      )
      .then(() => destroyView(label));
  };

  const heroSpot = { x: 330, y: 205 };
  const popupAtEnemy = (slot: number, text: string, tone: FeedbackTone) => {
    popup(text, tone, enemyX(slot), ENEMY_Y - 40);
  };

  const banner = async (text: string, tone: FeedbackTone, ms = 650) => {
    const holder = new Container();
    const label = createLabel(text, { size: 84, bold: true, color: TONE_COLORS[tone] });
    const width = Math.max(560, label.width + 120);
    const band = new Graphics()
      .roundRect(-width / 2, -70, width, 140, 24)
      .fill({ color: 0x120a0c, alpha: 0.82 })
      .stroke({ color: TONE_COLORS[tone], width: 4, alpha: 0.8 });
    holder.addChild(band, label);
    holder.position.set(ENEMY_CENTER_X, BANNER_Y);
    effectLayer.addChild(holder);
    await animator.run(
      fast ? 60 : 180,
      (progress) => {
        holder.alpha = progress;
        holder.scale.set(0.85 + 0.15 * progress);
      },
      easeOutCubic,
    );
    await animator.wait(fast ? 80 : ms);
    await animator.to(holder, { alpha: 0 }, fast ? 60 : 200, (t) => t);
    destroyView(holder);
  };

  // Memutar event

  const nameOf = (slot: number) => names.get(slot) ?? `Musuh ${slot + 1}`;

  const wait = (ms: number) => animator.wait(fast ? ms / FAST_FORWARD : ms);

  const present = async (event: GameEvent) => {
    const line = describeEvent(event, { content, nameOf });
    // Lemparan dicatat setelah dadu berhenti, supaya log tidak membocorkan hasilnya lebih dulu.
    if (line && event.type !== 'diceRolled') pushLog(line.text, line.tone);

    switch (event.type) {
      case 'diceRolled':
        await tray.roll(event, fast);
        if (line) pushLog(line.text, line.tone);
        return;
      case 'turnStarted':
        turn = event.actor.side === 'hero' ? 'hero' : 'enemy';
        refreshHeader();
        return;
      case 'turnEnded':
        if (event.actor.side === 'hero') {
          turn = 'enemy';
          refreshHeader();
        }
        return;
      case 'roundStarted':
        applyEvent(model, event, content);
        refreshHeader();
        if (event.round >= 2) await banner(`Ronde ${event.round}`, 'neutral', 420);
        return;
      case 'turnSkipped':
        await banner(
          event.actor.side === 'hero'
            ? 'Pingsan! Giliran terlewat'
            : `${nameOf(event.actor.slot)} pingsan`,
          event.actor.side === 'hero' ? 'bad' : 'good',
          600,
        );
        return;
      case 'enemyActed': {
        const enemyView = enemyViews.get(event.slot);
        enemyView?.lunge();
        await wait(230);
        return;
      }
      case 'heroDamaged': {
        applyEvent(model, event, content);
        heroPanel.hit();
        const taken = event.amount - event.absorbed;
        popup(
          taken > 0 ? `-${taken} HP` : 'Tertahan',
          taken > 0 ? 'bad' : 'neutral',
          heroSpot.x,
          heroSpot.y,
        );
        if (event.absorbed > 0 && taken > 0)
          popup(`${event.absorbed} diserap`, 'neutral', heroSpot.x + 30, heroSpot.y + 54, 30);
        renderAll();
        await wait(300);
        return;
      }
      case 'heroHealed':
        applyEvent(model, event, content);
        popup(
          event.amount > 0 ? `+${event.amount} HP` : 'HP penuh',
          event.amount > 0 ? 'good' : 'neutral',
          heroSpot.x,
          heroSpot.y,
        );
        renderAll();
        await wait(240);
        return;
      case 'shieldGained':
      case 'tempShieldGained':
        applyEvent(model, event, content);
        popup(`+${event.amount} Perisai`, 'good', heroSpot.x, heroSpot.y);
        renderAll();
        await wait(220);
        return;
      case 'enemyDamaged': {
        applyEvent(model, event, content);
        const enemyView = enemyViews.get(event.slot);
        enemyView?.hit();
        const taken = event.amount - event.absorbed;
        popupAtEnemy(
          event.slot,
          taken > 0 ? `-${taken}` : 'Tertahan',
          taken > 0 ? 'good' : 'neutral',
        );
        renderAll();
        await wait(300);
        return;
      }
      case 'enemyShieldGained':
        applyEvent(model, event, content);
        popupAtEnemy(event.slot, `+${event.amount} Perisai`, 'neutral');
        renderAll();
        await wait(220);
        return;
      case 'enemyDefeated': {
        const enemyView = enemyViews.get(event.slot);
        if (enemyView) {
          await animator.run(
            fast ? 100 : 340,
            (progress) => {
              enemyView.view.alpha = 1 - progress;
              enemyView.view.scale.set(1 - 0.18 * progress);
              enemyView.view.y = ENEMY_Y + 30 * progress;
            },
            easeInOutCubic,
          );
        }
        applyEvent(model, event, content);
        renderAll();
        return;
      }
      case 'enemyJoined': {
        applyEvent(model, event, content);
        renderAll();
        const joined = enemyViews.get(event.slot);
        if (joined) {
          await animator.run(
            fast ? 80 : 300,
            (progress) => {
              joined.view.alpha = progress;
              joined.view.scale.set(0.85 + 0.15 * progress);
            },
            easeOutCubic,
          );
        }
        return;
      }
      case 'coinsGained':
        applyEvent(model, event, content);
        popup(`+${event.amount} Koin`, 'good', heroSpot.x, heroSpot.y + 140, 38);
        renderAll();
        await wait(160);
        return;
      case 'xpGained':
        applyEvent(model, event, content);
        popup(`+${event.amount} XP`, 'good', heroSpot.x + 120, heroSpot.y + 140, 38);
        renderAll();
        await wait(160);
        return;
      case 'statusApplied': {
        applyEvent(model, event, content);
        const name = content.status(event.status).name;
        if (event.target.side === 'hero') popup(name, 'bad', heroSpot.x, heroSpot.y + 60, 40);
        else popupAtEnemy(event.target.slot, name, 'good');
        renderAll();
        await wait(220);
        return;
      }
      case 'statusResisted':
        popup(
          'Kebal',
          'neutral',
          event.target.side === 'hero' ? heroSpot.x : enemyX(event.target.slot),
          event.target.side === 'hero' ? heroSpot.y : ENEMY_Y - 40,
          40,
        );
        await wait(200);
        return;
      case 'levelUp':
        applyEvent(model, event, content);
        popup(`Level ${event.level}!`, 'good', heroSpot.x, heroSpot.y - 40, 52);
        renderAll();
        await wait(420);
        return;
      case 'battleEnded':
        await banner(
          event.outcome === 'won' ? 'Menang!' : 'Hero tumbang',
          event.outcome === 'won' ? 'good' : 'bad',
          800,
        );
        return;
      case 'skillUsed':
      case 'itemUsed':
      case 'defended':
      case 'heroAttacked':
        await wait(110);
        applyEvent(model, event, content);
        renderAll();
        return;
      default:
        applyEvent(model, event, content);
        renderAll();
    }
  };

  /** Ringkasan hadiah dari event satu langkah, untuk catatan di papan. */
  const summarize = (events: readonly GameEvent[]): string => {
    const coins = events.reduce(
      (sum, event) => sum + (event.type === 'coinsGained' ? event.amount : 0),
      0,
    );
    const xp = events.reduce(
      (sum, event) => sum + (event.type === 'xpGained' ? event.amount : 0),
      0,
    );
    const items = events.flatMap((event) =>
      event.type === 'itemGained' ? [content.item(event.itemId).name] : [],
    );
    const level = [...events].reverse().find((event) => event.type === 'levelUp');
    const parts = [coins > 0 ? `${coins} koin` : null, xp > 0 ? `${xp} XP` : null, ...items].filter(
      Boolean,
    );
    const head =
      parts.length > 0 ? `Battle dimenangkan! Hadiah: ${parts.join(', ')}.` : 'Battle dimenangkan!';
    return level?.type === 'levelUp' ? `${head} Naik ke level ${level.level}!` : head;
  };

  const play = async (state: GameState, events: readonly GameEvent[]) => {
    busy = true;
    pending = null;
    setHint(null);
    refreshButtons();
    refreshHeader();
    try {
      for (const event of events) {
        if (destroyed) return;
        await present(event);
      }
      if (destroyed) return;

      const ended = events.find((event) => event.type === 'battleEnded');
      if (ended?.type === 'battleEnded') {
        if (state.phase === 'ended') {
          context.goTo('result');
          return;
        }
        context.setNote({ text: summarize(events), tone: 'good' });
        context.goTo('run');
        return;
      }

      // Samakan dengan state sebenarnya; kalau animasi dan state sampai berbeda, state yang benar.
      const fresh = viewOf(state);
      if (fresh) {
        model = fresh;
        for (const enemyView of enemyViews.values()) enemyView.snapHp();
        heroPanel.snapHp();
      }
      turn = 'hero';
      actionsShown = state.battle?.actionsLeft ?? 0;
    } finally {
      fast = false;
      if (!destroyed) {
        busy = false;
        buildButtons();
        renderAll();
        refreshButtons();
        refreshHint();
      }
    }
  };

  // Awal scene

  const unsubscribe = session.subscribe((state, events) => {
    if (!destroyed) void play(state, events);
  });

  backdrop.on('pointertap', () => {
    // Ketukan di tempat kosong: batalkan pilihan sasaran, atau tutup keterangan yang menggantung.
    if (pending && !busy) {
      pending = null;
      renderEnemies();
      refreshButtons();
    }
    hintOverride = null;
    refreshHint();
  });
  // Ketukan di mana saja saat animasi berjalan mempercepatnya.
  view.eventMode = 'static';
  view.on('pointerdown', () => {
    if (busy) fast = true;
  });
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && pending && !busy) {
      pending = null;
      renderEnemies();
      refreshButtons();
      refreshHint();
    }
  };
  window.addEventListener('keydown', onKey);

  for (const pendingEnemy of model.reinforcements) {
    makeEnemyView(pendingEnemy.slot, pendingEnemy.monsterId).setGhost(true);
  }
  for (const enemy of model.enemies) makeEnemyView(enemy.slot, enemy.monsterId);
  turn = 'hero';
  actionsShown = session.state.battle?.actionsLeft ?? HERO_ACTIONS_PER_TURN;
  buildButtons();
  renderAll();
  for (const enemyView of enemyViews.values()) enemyView.snapHp();
  heroPanel.snapHp();
  refreshButtons();
  refreshHint();

  const first = [...model.enemies].map((enemy) => content.monster(enemy.monsterId).name);
  const helpers = model.reinforcements.map(
    (pendingEnemy) => content.monster(pendingEnemy.monsterId).name,
  );
  pushLog(
    helpers.length > 0
      ? `Melawan ${first.join(', ')}. Bala bantuan menyusul di ronde 2: ${helpers.join(', ')}.`
      : `Melawan ${first.join(', ')}.`,
    'neutral',
  );
  const firstEnemy = model.enemies[0];
  if (firstEnemy) {
    const intent = describeIntent(content, model.hero, firstEnemy);
    pushLog(`Niat ${nameOf(firstEnemy.slot)}: ${intent.title}.`, 'neutral');
  }

  // Musuh masuk dari atas.
  busy = true;
  refreshButtons();
  for (const enemyView of enemyViews.values()) {
    enemyView.view.alpha = 0;
    enemyView.view.y = ENEMY_Y - 60;
    void animator.to(enemyView.view, { alpha: 1, y: ENEMY_Y }, 320, easeOutCubic);
  }
  void animator.wait(360).then(() => {
    if (destroyed) return;
    busy = false;
    refreshHeader();
    refreshButtons();
  });

  view.addChild(
    backdrop,
    roundLabel,
    heroPanel.view,
    logLayer,
    enemyLayer,
    turnLabel,
    pips,
    pipsLabel,
    hintLabel,
    buttonLayer,
    tray.view,
    effectLayer,
  );

  return {
    view,
    update(deltaMs) {
      const step = fast ? deltaMs * FAST_FORWARD : deltaMs;
      animator.update(step);
      heroPanel.update(step);
      for (const enemyView of enemyViews.values()) enemyView.update(step);
      for (const { button } of buttons) button.update(deltaMs);
    },
    destroy() {
      destroyed = true;
      unsubscribe();
      window.removeEventListener('keydown', onKey);
      animator.clear();
    },
  };
}
