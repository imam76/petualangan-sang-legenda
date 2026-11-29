import type { SourceKind, StatName, TriggerType } from './effects';
import type { BoardRow, CombatantRef, GameState, Intent, RunOutcome } from './state';

/**
 * Semua hal yang bisa dilakukan pemain. Action adalah data polos supaya bisa
 * disimpan, diulang, dan dikirim lewat jaringan.
 *
 * Di papan hanya `pickCard` yang sah. Begitu kartu monster dipilih, battle
 * dimulai dan hanya action battle (di bawahnya) yang sah sampai battle selesai.
 */
export type Action =
  | {
      /** Pilih kartu di baris terdepan pada kolom `column` (0 = kiri). */
      readonly type: 'pickCard';
      readonly column: number;
    }
  | {
      /** Serang satu musuh dengan dadu senjata. Memakai 1 aksi. */
      readonly type: 'attack';
      /** `slot` musuh yang diserang. */
      readonly target: number;
    }
  | {
      /** Bertahan: Perisai sementara sampai awal giliran hero berikutnya. Memakai 1 aksi. */
      readonly type: 'defend';
    }
  | {
      /** Pakai satu item habis pakai dari inventory. Memakai 1 aksi. */
      readonly type: 'useItem';
      readonly itemId: string;
    }
  | {
      /** Pakai skill. Biayanya `SkillDef.actionCost` aksi. */
      readonly type: 'useSkill';
      readonly skillId: string;
      /** `slot` musuh; wajib untuk skill bertarget `enemy`, diabaikan untuk yang lain. */
      readonly target?: number;
    }
  | {
      /** Akhiri giliran hero; sisa aksi hangus. */
      readonly type: 'endTurn';
    };

/** Untuk apa sebuah lemparan dadu dipakai. */
export type DicePurpose = 'attack' | 'skill' | 'effect' | 'skillCheck';

/**
 * Catatan tentang apa yang terjadi selama satu action, berurutan.
 * Render memakainya untuk animasi; aturan game tidak pernah membacanya.
 */
export type GameEvent =
  | { readonly type: 'cardPicked'; readonly column: number; readonly cardId: string }
  | {
      readonly type: 'heroDamaged';
      /** Damage sebelum diserap Perisai, setelah dipengaruhi status. */
      readonly amount: number;
      /** Bagian yang diserap Perisai sementara dan Perisai. */
      readonly absorbed: number;
      readonly hp: number;
      readonly shield: number;
      /** Perisai sementara yang tersisa. */
      readonly tempShield: number;
    }
  | {
      readonly type: 'heroHealed';
      /** HP yang benar-benar pulih, setelah dibatasi HP maksimum. */
      readonly amount: number;
      readonly hp: number;
    }
  | { readonly type: 'shieldGained'; readonly amount: number; readonly shield: number }
  | { readonly type: 'tempShieldGained'; readonly amount: number; readonly tempShield: number }
  /** Perisai sementara hero hilang di awal gilirannya. */
  | { readonly type: 'tempShieldExpired'; readonly amount: number }
  | { readonly type: 'coinsGained'; readonly amount: number; readonly coins: number }
  | { readonly type: 'xpGained'; readonly amount: number; readonly xp: number }
  | { readonly type: 'heroMoved'; readonly column: number }
  | {
      /** Baris terdepan dibuang dan baris lain turun. `drawn` adalah baris baru, atau `null` kalau dek habis. */
      readonly type: 'boardAdvanced';
      readonly drawn: BoardRow | null;
    }
  | { readonly type: 'runEnded'; readonly outcome: RunOutcome }
  | {
      /** Sebuah aturan menyala; efeknya menyusul sebagai event berikutnya. */
      readonly type: 'ruleTriggered';
      readonly sourceKind: SourceKind;
      readonly sourceId: string;
      /** Siapa pemilik aturannya. */
      readonly owner: CombatantRef;
      readonly trigger: TriggerType;
    }
  | {
      readonly type: 'statusApplied';
      readonly target: CombatantRef;
      readonly status: string;
      /** Potensi total setelah ditumpuk. */
      readonly potency: number;
      /** Durasi total setelah ditumpuk. */
      readonly duration: number;
    }
  | {
      readonly type: 'statusRemoved';
      readonly target: CombatantRef;
      readonly status: string;
      /** `expired`: durasinya habis; `effect`: dicabut efek; `battleEnd`: battle selesai. */
      readonly reason: 'expired' | 'effect' | 'battleEnd';
    }
  | {
      /** Akhir giliran pemilik: durasi status yang belum habis berkurang 1. */
      readonly type: 'statusTicked';
      readonly target: CombatantRef;
      readonly status: string;
      /** Sisa durasi setelah berkurang. */
      readonly duration: number;
    }
  | {
      /** Status tidak jadi dipasang karena pemiliknya kebal sementara (lihat `StatusDef.immuneTo`). */
      readonly type: 'statusResisted';
      readonly target: CombatantRef;
      readonly status: string;
    }
  | {
      readonly type: 'statChanged';
      readonly stat: StatName;
      /** Perubahan yang benar-benar terjadi, setelah dibatasi. */
      readonly delta: number;
      readonly value: number;
    }
  | { readonly type: 'itemGained'; readonly itemId: string }
  | {
      /** Inventory penuh, jadi item habis pakai yang baru didapat terbuang. */
      readonly type: 'itemDiscarded';
      readonly itemId: string;
    }
  | {
      /** Rantai efek dipotong karena mencapai `EFFECT_CHAIN_LIMIT`; kejadian `trigger` tidak diproses. */
      readonly type: 'chainLimitReached';
      readonly trigger: TriggerType;
    }
  // Dadu
  | {
      /** Satu lemparan dadu, untuk dianimasikan. `total` sudah termasuk `modifier` (dari notasi dan stat). */
      readonly type: 'diceRolled';
      readonly purpose: DicePurpose;
      /** Notasi yang dilempar, misalnya `1d6`. */
      readonly dice: string;
      readonly rolls: readonly number[];
      readonly modifier: number;
      readonly total: number;
    }
  | {
      readonly type: 'skillCheckResolved';
      readonly stat: string;
      readonly dc: number;
      readonly total: number;
      readonly success: boolean;
    }
  // Battle
  | {
      /** Battle dimulai. Musuh di `enemies` langsung bertarung; `reinforcements` masuk di ronde ke-2. */
      readonly type: 'battleStarted';
      readonly column: number;
      readonly enemies: readonly { readonly slot: number; readonly monsterId: string }[];
      readonly reinforcements: readonly { readonly slot: number; readonly monsterId: string }[];
    }
  | { readonly type: 'battleEnded'; readonly outcome: RunOutcome }
  | { readonly type: 'roundStarted'; readonly round: number }
  | { readonly type: 'turnStarted'; readonly actor: CombatantRef }
  | { readonly type: 'turnSkipped'; readonly actor: CombatantRef }
  | { readonly type: 'turnEnded'; readonly actor: CombatantRef }
  | {
      /** Musuh masuk battle, sebagai bala bantuan atau karena dipanggil. */
      readonly type: 'enemyJoined';
      readonly slot: number;
      readonly monsterId: string;
      readonly cause: 'reinforcement' | 'summon';
    }
  | { readonly type: 'enemyDefeated'; readonly slot: number; readonly monsterId: string }
  | {
      readonly type: 'enemyDamaged';
      readonly slot: number;
      readonly amount: number;
      readonly absorbed: number;
      readonly hp: number;
      readonly shield: number;
    }
  | {
      readonly type: 'enemyHealed';
      readonly slot: number;
      readonly amount: number;
      readonly hp: number;
    }
  | {
      readonly type: 'enemyShieldGained';
      readonly slot: number;
      readonly amount: number;
      readonly shield: number;
    }
  | { readonly type: 'enemyShieldExpired'; readonly slot: number; readonly amount: number }
  | {
      /** Niat musuh untuk giliran berikutnya sudah ditetapkan. */
      readonly type: 'intentChosen';
      readonly slot: number;
      readonly intent: Intent;
    }
  | {
      /** Musuh menjalankan niatnya; akibatnya menyusul sebagai event berikutnya. */
      readonly type: 'enemyActed';
      readonly slot: number;
      readonly intent: Intent;
    }
  | {
      /** Hero menyerang `target` (Serang atau skill); akibatnya menyusul. */
      readonly type: 'heroAttacked';
      readonly target: number;
    }
  | { readonly type: 'defended' }
  | { readonly type: 'itemUsed'; readonly itemId: string }
  | {
      readonly type: 'skillUsed';
      readonly skillId: string;
      readonly target: number | null;
      /** Giliran yang tersisa sampai skill bisa dipakai lagi; 0 berarti tanpa jeda. */
      readonly cooldown: number;
    };

export type ActionErrorCode =
  | 'malformed_action'
  | 'unknown_action'
  | 'run_ended'
  | 'invalid_column'
  | 'empty_slot'
  | 'out_of_reach'
  | 'in_battle'
  | 'not_in_battle'
  | 'invalid_target'
  | 'unknown_skill'
  | 'skill_on_cooldown'
  | 'not_enough_actions'
  | 'item_not_owned';

export interface ActionError {
  /** Kode stabil untuk dicek program. */
  readonly code: ActionErrorCode;
  /** Penjelasan untuk manusia. */
  readonly message: string;
}

export type ActionResult =
  | { readonly ok: true; readonly state: GameState; readonly events: readonly GameEvent[] }
  | { readonly ok: false; readonly error: ActionError };
