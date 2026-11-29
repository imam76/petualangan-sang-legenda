import {
  type ActiveStatus,
  type CombatantRef,
  type ContentIndex,
  type EnemyState,
  type GameEvent,
  type HeroState,
  type Intent,
  intentDamage,
  type SkillDef,
} from '../../core';
import type { FeedbackTone } from '../board/describe';

/** Gambar yang dipakai untuk menandai jenis niat musuh. */
export type IntentIcon = 'attack' | 'heavy' | 'windup' | 'defend' | 'status' | 'summon' | 'stunned';

/** Seberapa mengancam sebuah niat; menentukan warna lencananya. */
export type IntentTone = 'danger' | 'warn' | 'info' | 'neutral';

export interface IntentText {
  readonly icon: IntentIcon;
  /** Satu baris besar: jenis aksi beserta angkanya, misalnya `Serang 4`. */
  readonly title: string;
  /** Penjelasan singkat di bawahnya. */
  readonly detail: string;
  readonly tone: IntentTone;
}

/** Bagian musuh yang dibutuhkan untuk menjelaskan niatnya. */
export type EnemyLike = Pick<EnemyState, 'intent' | 'statuses'>;
/** Bagian hero yang dibutuhkan untuk menghitung angka niat. */
export type HeroLike = Pick<HeroState, 'statuses'>;

const statusName = (content: ContentIndex, statusId: string) => content.status(statusId).name;

/** Teks status untuk lencana: nama, lalu potensi (kalau lebih dari 1) dan sisa durasi. */
export function statusLabel(content: ContentIndex, status: ActiveStatus): string {
  const potency = status.potency > 1 ? ` ${status.potency}` : '';
  return `${statusName(content, status.id)}${potency}`;
}

/**
 * Jelaskan niat sebuah musuh untuk pemain. Angka serangan sudah memperhitungkan
 * Lemah milik musuh dan Rentan milik hero (lewat `intentDamage` dari core), jadi
 * sama dengan yang akan terjadi. Musuh yang sedang Pingsan tidak akan bergerak,
 * dan itulah yang ditunjukkan.
 */
export function describeIntent(
  content: ContentIndex,
  hero: HeroLike,
  enemy: EnemyLike,
): IntentText {
  const stunned = enemy.statuses.some((status) => content.status(status.id).skipsTurn === true);
  if (stunned) {
    return {
      icon: 'stunned',
      title: 'Pingsan',
      detail: 'Melewatkan giliran berikutnya',
      tone: 'neutral',
    };
  }

  const intent: Intent = enemy.intent;
  const damage = intentDamage(content, hero, enemy);
  const changed = damage !== null && 'damage' in intent && damage !== intent.damage;
  const note = changed
    ? ` (dasar ${'damage' in intent ? intent.damage : 0}, dipengaruhi status)`
    : '';

  switch (intent.kind) {
    case 'attack':
      return {
        icon: 'attack',
        title: `Serang ${damage}`,
        detail: `Memukul Anda${note}`,
        tone: 'danger',
      };
    case 'heavyAttack':
      return {
        icon: 'heavy',
        title: `Serang berat ${damage}`,
        detail: `Pukulan besar sekarang${note}`,
        tone: 'danger',
      };
    case 'windup':
      return {
        icon: 'windup',
        title: 'Ancang-ancang',
        detail: `Berikutnya serang berat ${damage}${note}`,
        tone: 'warn',
      };
    case 'defend':
      return {
        icon: 'defend',
        title: `Bertahan +${intent.shield}`,
        detail: 'Perisai sampai gilirannya berikutnya',
        tone: 'info',
      };
    case 'applyStatus': {
      const def = content.status(intent.status);
      const potency = intent.potency > 1 ? ` ${intent.potency}` : '';
      return {
        icon: 'status',
        title: `${def.name}${potency} ke Anda`,
        detail: `${intent.duration} giliran. ${def.description}`,
        tone: 'warn',
      };
    }
    case 'summon':
      return {
        icon: 'summon',
        title: `Memanggil ${content.monster(intent.monsterId).name}`,
        detail: 'Bala bantuan masuk ke kolom kosong',
        tone: 'warn',
      };
  }
}

export interface SkillAvailability {
  readonly available: boolean;
  /** Alasan singkat di tombol kalau tidak tersedia. */
  readonly reason: string | null;
}

/**
 * Apakah skill bisa dipakai sekarang, dan kalau tidak, kenapa. Aturan yang
 * sebenarnya diputuskan core (`checkAction`); ini hanya menerjemahkannya
 * menjadi tulisan di tombol.
 */
export function skillAvailability(
  skill: SkillDef,
  cooldown: number,
  actionsLeft: number,
  hasTarget: boolean,
): SkillAvailability {
  if (cooldown > 0) return { available: false, reason: `Cooldown ${cooldown}` };
  if (skill.actionCost > actionsLeft) {
    return { available: false, reason: `Butuh ${skill.actionCost} aksi` };
  }
  if (skill.target === 'enemy' && !hasTarget) return { available: false, reason: 'Tak ada target' };
  return { available: true, reason: null };
}

export interface LogLine {
  readonly text: string;
  readonly tone: FeedbackTone;
}

export interface LogContext {
  readonly content: ContentIndex;
  /** Nama musuh yang sedang bertarung di `slot`. */
  nameOf(slot: number): string;
}

function whoName(context: LogContext, ref: CombatantRef): string {
  return ref.side === 'hero' ? 'Anda' : context.nameOf(ref.slot);
}

/** Tulisan log untuk satu event, atau `null` kalau event itu tidak perlu dicatat. */
export function describeEvent(event: GameEvent, context: LogContext): LogLine | null {
  const { content } = context;
  const line = (text: string, tone: FeedbackTone = 'neutral'): LogLine => ({ text, tone });

  switch (event.type) {
    case 'battleStarted': {
      const main = content.monster(event.enemies[0]?.monsterId ?? '').name;
      const helpers = event.reinforcements.map((enemy) => content.monster(enemy.monsterId).name);
      return line(
        helpers.length > 0
          ? `Melawan ${main}. Bala bantuan menyusul di ronde 2: ${helpers.join(', ')}.`
          : `Melawan ${main}.`,
      );
    }
    case 'roundStarted':
      return line(`Ronde ${event.round}`);
    case 'turnSkipped':
      return line(
        event.actor.side === 'hero'
          ? 'Anda pingsan dan melewatkan giliran.'
          : `${context.nameOf(event.actor.slot)} pingsan dan melewatkan giliran.`,
        event.actor.side === 'hero' ? 'bad' : 'good',
      );
    case 'diceRolled': {
      const faces = event.rolls.join(' + ');
      const modifier =
        event.modifier === 0
          ? ''
          : event.modifier > 0
            ? ` + ${event.modifier}`
            : ` - ${-event.modifier}`;
      return line(`Dadu ${event.dice}: ${faces}${modifier} = ${event.total}`);
    }
    case 'skillCheckResolved':
      return line(
        `Uji ${event.stat}: ${event.total} melawan ${event.dc}, ${event.success ? 'berhasil' : 'gagal'}.`,
        event.success ? 'good' : 'bad',
      );
    case 'skillUsed':
      return line(`Anda memakai ${content.skill(event.skillId).name}.`);
    case 'itemUsed':
      return line(`Anda memakai ${content.item(event.itemId).name}.`);
    case 'defended':
      return line('Anda bertahan.');
    case 'enemyDamaged': {
      const absorbed = event.absorbed > 0 ? ` (${event.absorbed} diserap Perisai)` : '';
      return line(`${context.nameOf(event.slot)} kena ${event.amount} damage${absorbed}.`, 'good');
    }
    case 'enemyDefeated':
      return line(`${content.monster(event.monsterId).name} kalah!`, 'good');
    case 'enemyActed':
      return line(
        `${context.nameOf(event.slot)}: ${describeIntent(content, { statuses: [] }, { intent: event.intent, statuses: [] }).title}.`,
      );
    case 'heroDamaged': {
      const taken = event.amount - event.absorbed;
      const absorbed = event.absorbed > 0 ? ` (${event.absorbed} diserap Perisai)` : '';
      return line(
        taken > 0
          ? `Anda kena ${event.amount} damage${absorbed}.`
          : `Serangan ${event.amount} tertahan Perisai.`,
        taken > 0 ? 'bad' : 'neutral',
      );
    }
    case 'heroHealed':
      return line(
        event.amount > 0 ? `Anda pulih ${event.amount} HP.` : 'HP sudah penuh.',
        event.amount > 0 ? 'good' : 'neutral',
      );
    case 'tempShieldGained':
      return line(`Perisai sementara +${event.amount}.`, 'good');
    case 'shieldGained':
      return line(`Perisai +${event.amount}.`, 'good');
    case 'enemyShieldGained':
      return line(`${context.nameOf(event.slot)} mendapat Perisai ${event.amount}.`);
    case 'coinsGained':
      return line(`+${event.amount} koin.`, 'good');
    case 'xpGained':
      return line(`+${event.amount} XP.`, 'good');
    case 'levelUp':
      return line(`Naik ke level ${event.level}! HP maksimum ${event.maxHp}.`, 'good');
    case 'itemGained':
      return line(`Mendapat ${content.item(event.itemId).name}.`, 'good');
    case 'itemDiscarded':
      return line(`Inventory penuh: ${content.item(event.itemId).name} terbuang.`, 'bad');
    case 'statusApplied':
      return line(
        `${whoName(context, event.target)} terkena ${content.status(event.status).name} (${event.duration} giliran).`,
        event.target.side === 'hero' ? 'bad' : 'good',
      );
    case 'statusRemoved':
      return event.reason === 'expired'
        ? line(
            `${content.status(event.status).name} pada ${whoName(context, event.target)} berakhir.`,
          )
        : null;
    case 'statusResisted':
      return line(
        `${whoName(context, event.target)} kebal ${content.status(event.status).name} untuk sementara.`,
      );
    case 'enemyJoined':
      return line(
        event.cause === 'summon'
          ? `${content.monster(event.monsterId).name} dipanggil!`
          : `${content.monster(event.monsterId).name} datang membantu!`,
        'bad',
      );
    case 'battleEnded':
      return line(
        event.outcome === 'won' ? 'Battle dimenangkan!' : 'Hero tumbang.',
        event.outcome === 'won' ? 'good' : 'bad',
      );
    default:
      return null;
  }
}

/**
 * Keterangan lengkap seorang musuh untuk keterangan yang muncul saat ia
 * diketuk: HP, niat berikutnya, dan arti tiap status yang menempel.
 */
export function describeEnemy(
  content: ContentIndex,
  hero: HeroLike,
  enemy: EnemyLike & {
    readonly monsterId: string;
    readonly hp: number;
    readonly maxHp: number;
    readonly shield: number;
  },
): string {
  const monster = content.monster(enemy.monsterId);
  const intent = describeIntent(content, hero, enemy);
  const parts = [
    `${monster.name}: HP ${enemy.hp}/${enemy.maxHp}${enemy.shield > 0 ? `, Perisai ${enemy.shield}` : ''}.`,
    `Niat berikutnya: ${intent.title}. ${intent.detail}.`,
  ];
  for (const status of enemy.statuses) {
    const def = content.status(status.id);
    parts.push(`${def.name} (${status.duration} giliran): ${def.description}`);
  }
  return parts.join(' ');
}
