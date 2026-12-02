import {
  type CardDef,
  type ContentIndex,
  type EventLine,
  type GameEvent,
  STAT_LABELS,
} from '../../core';

/** Ragam tampilan kartu. Elite dan boss dibedakan dari monster biasa. */
export type CardLook =
  | 'monster'
  | 'elite'
  | 'boss'
  | 'potion'
  | 'shield'
  | 'coin'
  | 'merchant'
  | 'treasure'
  | 'event'
  | 'material';

/**
 * Kemajuan XP menuju level berikutnya: teks untuk pemain dan isian batang (0 sampai 1).
 * Di ujung kurva level batangnya penuh.
 */
export function xpProgress(
  xp: number,
  level: number,
  xpToLevel: readonly number[],
): { readonly text: string; readonly fraction: number } {
  const next = xpToLevel[level - 1];
  if (next === undefined) return { text: `XP ${xp} (level tertinggi)`, fraction: 1 };
  const previous = level >= 2 ? (xpToLevel[level - 2] ?? 0) : 0;
  return { text: `XP ${xp} / ${next}`, fraction: (xp - previous) / (next - previous) };
}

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
  event: 'CERITA',
  material: 'BAHAN',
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
    case 'event':
      return {
        look: 'event',
        kindLabel: KIND_LABELS.event,
        name: card.name,
        value: 'Buka cerita',
      };
    case 'material':
      return {
        look: 'material',
        kindLabel: KIND_LABELS.material,
        name: card.name,
        value: `+${card.amount} ${content.material(card.materialId).name}`,
      };
  }
}

export type FeedbackTone = 'bad' | 'good' | 'neutral';

export interface StepFeedback {
  /** Kalimat untuk catatan di HUD. */
  readonly log: string;
  /** Angka singkat yang melayang dari kartu, misalnya `-4 HP`. Kosong berarti tanpa angka. */
  readonly popup: string;
  readonly tone: FeedbackTone;
  /** Warna catatan HUD kalau berbeda dari `tone`, misalnya kartu yang baik tetapi hero diserang saat lewat. */
  readonly logTone?: FeedbackTone;
}

export interface PassingSummary {
  /** Kolom kartu monster yang menyerang. */
  readonly columns: readonly number[];
  /** Kalimat untuk catatan HUD. */
  readonly log: string;
  /** HP yang benar-benar hilang, sesudah Perisai menyerap. */
  readonly hpLost: number;
  readonly absorbed: number;
}

/** Monster yang menyerang saat hero lewat dalam satu langkah, atau `null` kalau tidak ada. */
export function describePassing(
  events: readonly GameEvent[],
  content: ContentIndex,
): PassingSummary | null {
  const columns: number[] = [];
  const names: string[] = [];
  let amount = 0;
  let absorbed = 0;
  events.forEach((event, index) => {
    if (event.type !== 'passingAttack') return;
    columns.push(event.column);
    names.push(content.monster(event.monsterId).name);
    const hit = events[index + 1];
    if (hit?.type === 'heroDamaged') {
      amount += hit.amount;
      absorbed += hit.absorbed;
    }
  });
  if (columns.length === 0) return null;
  const shielded = absorbed > 0 ? ` (${absorbed} diserap Perisai)` : '';
  return {
    columns,
    log: `${names.join(' dan ')} menyerang saat kamu lewat: ${amount} damage${shielded}.`,
    hpLost: amount - absorbed,
    absorbed,
  };
}

/**
 * Ringkas event dari satu langkah menjadi umpan balik untuk pemain.
 * Mengembalikan `null` kalau langkah itu tidak mengambil kartu.
 */
export function describeStep(
  events: readonly GameEvent[],
  content: ContentIndex,
): StepFeedback | null {
  const passing = describePassing(events, content);
  // Damage dari monster yang dilewati bukan akibat kartunya; kartunya diringkas tanpa itu.
  const own = events.filter(
    (event, index) =>
      !(event.type === 'heroDamaged' && events[index - 1]?.type === 'passingAttack'),
  );
  const card = describeTaken(own, content);
  if (!passing) return card;
  const logTone: FeedbackTone = passing.hpLost > 0 ? 'bad' : (card?.tone ?? 'neutral');
  if (!card) {
    const lost = events.some((event) => event.type === 'runEnded' && event.outcome === 'lost');
    return { log: `${passing.log}${lost ? ' Hero tumbang.' : ''}`, popup: '', tone: logTone };
  }
  return { ...card, log: `${passing.log} ${card.log}`, logTone };
}

/** Umpan balik dari kartu yang diambil saja. */
function describeTaken(events: readonly GameEvent[], content: ContentIndex): StepFeedback | null {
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
      case 'materialGained': {
        const material = content.material(event.materialId).name;
        return {
          log: `${name}: dapat ${event.amount} ${material} (kini ${event.total}).`,
          popup: `+${event.amount} ${material}`,
          tone: 'good',
        };
      }
    }
  }
  return null;
}

/**
 * Yang didapat dan hilang dari hero selama satu langkah cerita, sebagai potongan
 * pendek seperti `+4 Perisai` atau `Mendapat Cincin Nenek`. Dipakai adegan
 * percakapan supaya akibat sebuah pilihan langsung terlihat. Daftar kosong berarti tidak ada
 * yang berubah.
 */
export function describeStoryEffects(
  events: readonly GameEvent[],
  content: ContentIndex,
): string[] {
  const parts: string[] = [];
  for (const event of events) {
    switch (event.type) {
      case 'itemGained':
        parts.push(`Mendapat ${content.item(event.itemId).name}`);
        break;
      case 'itemDiscarded':
        parts.push(`${content.item(event.itemId).name} tidak muat dan terbuang`);
        break;
      case 'itemRemoved':
        if (event.reason === 'story') {
          parts.push(`Menyerahkan ${content.item(event.itemId).name}`);
        }
        break;
      case 'coinsGained':
        parts.push(`+${event.amount} koin`);
        break;
      case 'coinsSpent':
        parts.push(`-${event.amount} koin`);
        break;
      case 'heroHealed':
        if (event.amount > 0) parts.push(`+${event.amount} HP`);
        break;
      case 'heroDamaged':
        if (event.amount - event.absorbed > 0) parts.push(`-${event.amount - event.absorbed} HP`);
        break;
      case 'shieldGained':
        parts.push(`+${event.amount} Perisai`);
        break;
      case 'xpGained':
        parts.push(`+${event.amount} XP`);
        break;
      case 'levelUp':
        parts.push(`Naik ke level ${event.level}!`);
        break;
    }
  }
  return parts;
}

/** Jenis halaman di kotak dialog; menentukan warna tulisannya. */
export type DialogTone = 'line' | 'note' | 'success' | 'danger' | 'gain';

/** Satu halaman kotak dialog di adegan percakapan. */
export interface DialogPage {
  readonly text: string;
  /** Nama pembicara (tag `pembicara`), atau `null` untuk narasi dan keterangan. */
  readonly speaker: string | null;
  readonly tone: DialogTone;
  /**
   * Tokoh yang berdiri di adegan saat halaman ini tampil: pembicara terakhir
   * sejauh ini. Narasi tidak mengubahnya, jadi tokoh tetap berdiri di antara
   * kalimatnya.
   */
  readonly stage: string | null;
}

/** Nilai tag `kunci: nilai` pada sebuah baris, atau `null`. */
function tagValue(tags: readonly string[], key: string): string | null {
  for (const tag of tags) {
    const [name = '', ...rest] = tag.split(':');
    if (name.trim() === key) return rest.join(':').trim();
  }
  return null;
}

/** Hasil skill check dari event sebuah langkah cerita, sebagai satu kalimat. */
function describeSkillCheck(
  events: readonly GameEvent[],
): { text: string; success: boolean } | null {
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
 * Halaman kotak dialog untuk satu langkah cerita. Tiap baris naskah menjadi satu
 * halaman; baris bertag `catatan` menjadi keterangan. `events` adalah event dari
 * action yang baru diterima: yang tampil hanya teks barunya, diawali hasil skill
 * check dan diakhiri apa yang didapat atau hilang. Tanpa `events` (cerita dibuka
 * lagi, misalnya dari save) seluruh teksnya diputar ulang dari awal.
 */
export function describeDialogPages(
  lines: readonly EventLine[],
  events: readonly GameEvent[] | null,
  content: ContentIndex,
): DialogPage[] {
  const fresh = events ? events.filter((event) => event.type === 'eventText').length : lines.length;
  const start = Math.max(0, lines.length - fresh);
  let stage: string | null = null;
  const speakerOf = (line: EventLine) => tagValue(line.tags, 'pembicara');
  for (const line of lines.slice(0, start)) stage = speakerOf(line) ?? stage;

  const pages: DialogPage[] = [];
  const check = events ? describeSkillCheck(events) : null;
  if (check) {
    pages.push({
      text: check.text,
      speaker: null,
      tone: check.success ? 'success' : 'danger',
      stage,
    });
  }
  for (const line of lines.slice(start)) {
    if (line.tags.some((tag) => tag.trim() === 'catatan')) {
      pages.push({ text: line.text, speaker: null, tone: 'note', stage });
      continue;
    }
    const speaker = speakerOf(line);
    stage = speaker ?? stage;
    pages.push({ text: line.text, speaker, tone: 'line', stage });
  }
  const effects = events ? describeStoryEffects(events, content) : [];
  if (effects.length > 0) {
    pages.push({ text: effects.join('  ·  '), speaker: null, tone: 'gain', stage });
  }
  return pages;
}
