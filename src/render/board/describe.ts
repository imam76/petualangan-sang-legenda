import type { CardDef, ContentIndex, GameEvent } from '../../core';

/** Ragam tampilan kartu. Elite dan boss dibedakan dari monster biasa. */
export type CardLook =
  | 'monster'
  | 'elite'
  | 'boss'
  | 'potion'
  | 'shield'
  | 'coin'
  | 'merchant'
  | 'treasure';

export interface CardText {
  readonly look: CardLook;
  /** Tulisan jenis di bagian atas kartu. */
  readonly kindLabel: string;
  readonly name: string;
  /** Angka kartu beserta artinya, misalnya `+5 HP`. */
  readonly value: string;
}

const KIND_LABELS: Record<CardLook, string> = {
  monster: 'MONSTER',
  elite: 'ELITE',
  boss: 'BOSS',
  potion: 'RAMUAN',
  shield: 'PERISAI',
  coin: 'KOIN',
  merchant: 'PEDAGANG',
  treasure: 'PETI',
};

/** Tulisan yang tampil di sebuah kartu papan. */
export function describeCard(card: CardDef, content: ContentIndex): CardText {
  switch (card.kind) {
    case 'monster': {
      const monster = content.monster(card.monsterId);
      const look: CardLook = monster.tier === 'normal' ? 'monster' : monster.tier;
      return {
        look,
        kindLabel: KIND_LABELS[look],
        name: card.name,
        value: `Serang ${monster.attack}`,
      };
    }
    case 'potion':
      return {
        look: 'potion',
        kindLabel: KIND_LABELS.potion,
        name: card.name,
        value: `+${card.heal} HP`,
      };
    case 'shield':
      return {
        look: 'shield',
        kindLabel: KIND_LABELS.shield,
        name: card.name,
        value: `+${card.shield} Perisai`,
      };
    case 'coin':
      return {
        look: 'coin',
        kindLabel: KIND_LABELS.coin,
        name: card.name,
        value: `+${card.coins} Koin`,
      };
    case 'merchant':
      return {
        look: 'merchant',
        kindLabel: KIND_LABELS.merchant,
        name: card.name,
        value: 'Buka toko',
      };
    case 'treasure': {
      // Peti yang isinya terkutuk semua diberi peringatan, supaya pilihannya tetap sadar risiko.
      const cursed = card.loot.every((itemId) => content.item(itemId).cursed === true);
      return {
        look: 'treasure',
        kindLabel: KIND_LABELS.treasure,
        name: card.name,
        value: cursed ? 'Terkutuk!' : 'Item acak',
      };
    }
  }
}

export type FeedbackTone = 'bad' | 'good' | 'neutral';

export interface StepFeedback {
  /** Kalimat untuk catatan di HUD. */
  readonly log: string;
  /** Angka singkat yang melayang dari kartu, misalnya `-4 HP`. */
  readonly popup: string;
  readonly tone: FeedbackTone;
}

/**
 * Ringkas event dari satu langkah menjadi umpan balik untuk pemain.
 * Mengembalikan `null` kalau langkah itu tidak mengambil kartu.
 */
export function describeStep(
  events: readonly GameEvent[],
  content: ContentIndex,
): StepFeedback | null {
  const picked = events.find((event) => event.type === 'cardPicked');
  if (picked?.type !== 'cardPicked') return null;
  const name = content.card(picked.cardId).name;
  const lost = events.some((event) => event.type === 'runEnded' && event.outcome === 'lost');

  const skipped = events.find((event) => event.type === 'battleSkipped');
  if (skipped?.type === 'battleSkipped') {
    const monster = content.monster(skipped.monsterId).name;
    const xp = events.reduce(
      (sum, event) => sum + (event.type === 'xpGained' ? event.amount : 0),
      0,
    );
    const leveled = events.find((event) => event.type === 'levelUp');
    return {
      log: `${monster} bukan lawan sepadan lagi: dilewati cepat, +${xp} XP.${leveled?.type === 'levelUp' ? ` Naik ke level ${leveled.level}!` : ''}`,
      popup: leveled ? 'Naik level!' : `Lewati +${xp} XP`,
      tone: 'good',
    };
  }
  const found = events.find(
    (event) => event.type === 'itemGained' || event.type === 'itemDiscarded',
  );
  if (found?.type === 'itemGained') {
    const item = content.item(found.itemId);
    return {
      log: `${name}: dapat ${item.name}${item.cursed ? ' (terkutuk!)' : ''}.`,
      popup: item.name,
      tone: item.cursed ? 'bad' : 'good',
    };
  }
  if (found?.type === 'itemDiscarded') {
    return {
      log: `${name}: tempat ${content.item(found.itemId).name} sudah penuh, jadi terbuang.`,
      popup: 'Penuh',
      tone: 'bad',
    };
  }

  for (const event of events) {
    switch (event.type) {
      case 'heroDamaged': {
        const hpLost = event.amount - event.absorbed;
        const absorbed = event.absorbed > 0 ? ` (${event.absorbed} diserap Perisai)` : '';
        const ending = lost ? ' Hero tumbang.' : '';
        return {
          log: `${name} menyerang: ${event.amount} damage${absorbed}.${ending}`,
          popup: hpLost > 0 ? `-${hpLost} HP` : 'Tertahan',
          tone: hpLost > 0 ? 'bad' : 'neutral',
        };
      }
      case 'heroHealed':
        return event.amount > 0
          ? {
              log: `${name}: pulih ${event.amount} HP.`,
              popup: `+${event.amount} HP`,
              tone: 'good',
            }
          : { log: `${name}: HP sudah penuh.`, popup: 'HP penuh', tone: 'neutral' };
      case 'shieldGained':
        return {
          log: `${name}: Perisai bertambah ${event.amount}.`,
          popup: `+${event.amount} Perisai`,
          tone: 'good',
        };
      case 'coinsGained':
        return {
          log: `${name}: dapat ${event.amount} koin.`,
          popup: `+${event.amount} Koin`,
          tone: 'good',
        };
    }
  }
  return null;
}
