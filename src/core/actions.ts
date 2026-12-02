import type { HeroStatName, SourceKind, StatName, TriggerType } from './effects';
import type { EquipSlot } from './rules';
import type { BoardRow, CombatantRef, GameState, Intent, RunOutcome } from './state';

/**
 * Semua hal yang bisa dilakukan pemain. Action adalah data polos supaya bisa
 * disimpan, diulang, dan dikirim lewat jaringan.
 *
 * Di papan sah `pickCard` dan mengatur tas (`equip`, `unequip`, `discard`).
 * Begitu kartu monster dipilih, battle dimulai dan hanya action battle yang sah
 * sampai battle selesai. Kartu pedagang membuka toko, dan hanya action toko
 * (dan mengatur tas) yang sah sampai toko ditinggalkan. Kartu event membuka
 * cerita, dan hanya action event yang sah sampai event ditutup. Selama ada tawaran
 * perk, satu-satunya yang sah adalah `choosePerk`.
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
      /** Pakai satu item habis pakai dari inventory. Di battle memakai 1 aksi; di luar battle (lewat tas) tidak. */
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
    }
  | {
      /** Pilih satu dari perk yang sedang ditawarkan sesudah naik level. */
      readonly type: 'choosePerk';
      readonly perkId: string;
    }
  | {
      /**
       * Pasang perlengkapan dari tas; yang terpasang di slot itu pindah ke tas, begitu
       * juga tameng yang terhalang senjata dua tangan (atau sebaliknya). Tidak di battle.
       */
      readonly type: 'equip';
      readonly itemId: string;
      /** Slot tujuan, untuk jenis yang punya beberapa slot (aksesori). Tanpa ini: slot kosong pertama, lalu slot pertama. */
      readonly slot?: EquipSlot;
    }
  | {
      /** Lepas equipment ke tas. Tidak di battle, dan tidak untuk item terkutuk. */
      readonly type: 'unequip';
      readonly slot: EquipSlot;
    }
  | {
      /** Buang satu item dari tas, jimat, atau inventory. Tidak di battle, dan tidak untuk item terkutuk. */
      readonly type: 'discard';
      readonly itemId: string;
    }
  | {
      /** Beli item ke-`index` dari stok toko. */
      readonly type: 'buy';
      readonly index: number;
    }
  | {
      /** Beli pemulihan HP di toko. */
      readonly type: 'buyHeal';
    }
  | {
      /** Hapus kutukan satu item terkutuk milik hero; item itu lenyap. */
      readonly type: 'buyUncurse';
      readonly itemId: string;
    }
  | {
      /** Tinggalkan toko: hero pindah ke kolom pedagang dan papan maju. */
      readonly type: 'leaveShop';
    }
  | {
      /** Ambil pilihan ke-`index` di kartu event (`EventChoice.index`). */
      readonly type: 'chooseEvent';
      readonly index: number;
    }
  | {
      /** Tutup event yang sudah tamat: hero pindah ke kolom kartu event dan papan maju. */
      readonly type: 'leaveEvent';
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
      /**
       * Monster di baris terdepan yang dilewati hero menyerang sekali saat hero
       * melangkah; damage-nya menyusul sebagai `heroDamaged`.
       */
      readonly type: 'passingAttack';
      readonly column: number;
      readonly monsterId: string;
    }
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
  /** Hero mendapat bahan; `total` adalah jumlah bahan itu yang kini dibawa. */
  | {
      readonly type: 'materialGained';
      readonly materialId: string;
      readonly amount: number;
      readonly total: number;
    }
  | { readonly type: 'xpGained'; readonly amount: number; readonly xp: number }
  | { readonly type: 'heroMoved'; readonly column: number }
  | {
      /**
       * Baris terdepan dibuang dan baris lain turun. `drawn` adalah baris baru, atau `null`
       * kalau tidak ada yang ditarik: dek habis, atau yang baru dilewati baris cerita sisipan.
       */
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
  | { readonly type: 'itemEquipped'; readonly itemId: string; readonly slot: EquipSlot }
  | { readonly type: 'itemUnequipped'; readonly itemId: string; readonly slot: EquipSlot }
  | {
      /** Item meninggalkan hero: dibuang pemain, lenyap bersama kutukannya, atau diambil cerita. */
      readonly type: 'itemRemoved';
      readonly itemId: string;
      readonly reason: 'discard' | 'uncursed' | 'story';
    }
  | {
      /** Naik level: HP maksimum dan HP bertambah, dan satu perk menunggu dipilih. */
      readonly type: 'levelUp';
      readonly level: number;
      readonly maxHp: number;
      readonly hp: number;
    }
  | { readonly type: 'perkOffered'; readonly choices: readonly string[] }
  | { readonly type: 'perkChosen'; readonly perkId: string }
  | {
      /** Monster dilewati cepat (#21): hero menang tanpa battle, dengan XP yang dikurangi. */
      readonly type: 'battleSkipped';
      readonly column: number;
      readonly monsterId: string;
    }
  // Event dan cerita
  | { readonly type: 'eventStarted'; readonly column: number; readonly storyId: string }
  | {
      /** Satu baris teks cerita muncul; `tags` dari naskahnya. */
      readonly type: 'eventText';
      readonly text: string;
      readonly tags: readonly string[];
    }
  /** Pemain mengambil pilihan ke-`index`; `text` adalah tulisan pilihannya. */
  | { readonly type: 'eventChosen'; readonly index: number; readonly text: string }
  /** Naskah sudah tamat; event menunggu ditutup lewat `leaveEvent`. */
  | { readonly type: 'eventFinished' }
  | { readonly type: 'eventClosed' }
  | { readonly type: 'flagChanged'; readonly flag: string; readonly value: number }
  /** Beat cerita muncul sebagai baris terdepan: `cardId` sendirian di kolom tengah. */
  | { readonly type: 'storyRowPlaced'; readonly beatId: string; readonly cardId: string }
  /** Naskah menutup run dengan akhir cerita ini; `runEnded` menyusul. */
  | { readonly type: 'endingReached'; readonly endingId: string }
  | { readonly type: 'shopOpened'; readonly column: number; readonly stock: readonly string[] }
  | { readonly type: 'shopClosed' }
  | { readonly type: 'itemBought'; readonly itemId: string; readonly price: number }
  | {
      readonly type: 'shopHealed';
      readonly amount: number;
      readonly price: number;
      readonly hp: number;
    }
  | { readonly type: 'coinsSpent'; readonly amount: number; readonly coins: number }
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
      readonly stat: HeroStatName;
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
  | 'item_not_owned'
  | 'perk_pending'
  | 'no_perk_offer'
  | 'invalid_perk'
  | 'in_shop'
  | 'not_in_shop'
  | 'item_not_carried'
  | 'cursed'
  | 'invalid_slot'
  | 'slot_empty'
  | 'bag_full'
  | 'invalid_offer'
  | 'sold_out'
  | 'not_enough_coins'
  | 'no_room'
  | 'hp_full'
  | 'not_cursed'
  | 'in_event'
  | 'not_in_event'
  | 'invalid_choice'
  | 'choice_locked'
  | 'event_not_ended'
  | 'event_ended';

export interface ActionError {
  /** Kode stabil untuk dicek program. */
  readonly code: ActionErrorCode;
  /** Penjelasan untuk manusia. */
  readonly message: string;
}

export type ActionResult =
  | { readonly ok: true; readonly state: GameState; readonly events: readonly GameEvent[] }
  | { readonly ok: false; readonly error: ActionError };
