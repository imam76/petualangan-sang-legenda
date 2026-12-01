import { type Condition, conditionRefs, HERO_CONDITION_KEYS, isFlagName } from './condition';
import { diceProblem } from './dice';
import {
  EFFECT_TARGETS,
  EFFECT_TYPES,
  type Effect,
  HERO_STAT_NAMES,
  type HeroStatName,
  type Rule,
  STAT_NAMES,
  type StatBonuses,
  TRIGGER_TYPES,
} from './effects';
import { entryAvailableAt } from './region';
import {
  CLASS_SKILL_COUNT,
  EQUIP_SLOTS,
  type EquipSlot,
  INVENTORY_LIMIT,
  PORTRAIT_LAYERS,
  POTION_WINDOW,
  type PortraitLayer,
  WEAPON_DICE,
} from './rules';
import type { StoryRunner } from './story';

/**
 * Skema konten game. Kartu, monster, item, skill, dan wilayah adalah data di
 * `src/data`; file ini mendefinisikan bentuknya dan memeriksa isinya.
 *
 * Skema akan bertambah seiring fitur masuk (cerita di #28, dan seterusnya).
 */

interface DefBase {
  /** Id unik dan stabil di dalam jenisnya. Dipakai save, naskah cerita, dan rujukan antar-data. */
  readonly id: string;
  /** Nama yang tampil ke pemain. */
  readonly name: string;
}

export type CardDef =
  | (DefBase & { readonly kind: 'monster'; readonly monsterId: string })
  | (DefBase & { readonly kind: 'potion'; readonly heal: number })
  | (DefBase & { readonly kind: 'shield'; readonly shield: number })
  | (DefBase & { readonly kind: 'coin'; readonly coins: number })
  /** Membuka toko (#23). */
  | (DefBase & { readonly kind: 'merchant' })
  /** Peti harta: memberi satu item yang diundi dari `loot` (#22). */
  | (DefBase & { readonly kind: 'treasure'; readonly loot: readonly string[] })
  /** Membuka cerita bercabang `storyId` (#28). */
  | (DefBase & { readonly kind: 'event'; readonly storyId: string })
  /** Memberi `amount` bahan `materialId` (#69). */
  | (DefBase & { readonly kind: 'material'; readonly materialId: string; readonly amount: number });

export type CardKind = CardDef['kind'];

export type MonsterTier = 'normal' | 'elite' | 'boss';

/**
 * Aksi musuh di data. Angka aksi musuh tetap (tidak dilempar), jadi pemain
 * bisa merencanakan.
 * - `attack`: damage ke hero; tanpa `damage` memakai `MonsterDef.attack`.
 * - `heavyAttack`: serang berat, didahului satu giliran ancang-ancang yang terlihat.
 * - `defend`: musuh mendapat Perisai sampai awal gilirannya berikutnya.
 * - `applyStatus`: pasang status ke hero.
 * - `summon`: panggil bantuan; monster `monsterId` masuk ke kolom yang kosong.
 */
export type IntentDef =
  | { readonly kind: 'attack'; readonly damage?: number }
  | { readonly kind: 'heavyAttack'; readonly damage: number }
  | { readonly kind: 'defend'; readonly shield: number }
  | {
      readonly kind: 'applyStatus';
      readonly status: string;
      readonly potency?: number;
      readonly duration?: number;
    }
  | { readonly kind: 'summon'; readonly monsterId: string };

export const INTENT_KINDS = ['attack', 'heavyAttack', 'defend', 'applyStatus', 'summon'] as const;

/** Syarat sebuah pola dipakai; semua syarat yang tertulis harus terpenuhi. */
export interface PatternCondition {
  /** HP musuh di bawah sekian persen dari maksimum (1 sampai 99). */
  readonly hpBelowPercent?: number;
  /** Mulai ronde ke sekian. */
  readonly fromRound?: number;
}

/**
 * Satu pola perilaku. Mesin memakai pola pertama yang syaratnya terpenuhi,
 * jadi pola khusus (misalnya "HP di bawah 50%") ditulis sebelum pola umum, dan
 * pola terakhir tidak boleh bersyarat.
 * - `sequence`: urutan tetap, berulang dari awal setelah habis.
 * - `weighted`: pilihan acak berbobot tiap giliran.
 * Pola baru dimulai dari langkah pertama tiap kali pola yang aktif berganti.
 */
export type PatternDef = { readonly when?: PatternCondition } & (
  | { readonly sequence: readonly IntentDef[] }
  | {
      readonly weighted: readonly { readonly intent: IntentDef; readonly weight: number }[];
    }
);

export interface DropDef {
  readonly itemId: string;
  /** Peluang jatuh dalam persen (1 sampai 100). */
  readonly chance: number;
}

export interface MonsterDef extends DefBase {
  readonly tier: MonsterTier;
  /**
   * Level monster. Hero yang levelnya jauh di atas ini melewati monster biasa
   * tanpa battle (#21); `ProgressionDef.quickWinLevelGap` menentukan jaraknya.
   */
  readonly level: number;
  readonly maxHp: number;
  /** Damage dasar monster; dipakai aksi `attack` yang tidak menulis angkanya sendiri. */
  readonly attack: number;
  /** XP untuk hero saat monster ini kalah. */
  readonly xp: number;
  /** Koin untuk hero saat monster ini kalah. */
  readonly coins: number;
  /** Peluang item jatuh saat monster ini kalah; tiap entri diundi sendiri. */
  readonly drops?: readonly DropDef[];
  /** Perilaku di battle; minimal satu pola. */
  readonly patterns: readonly PatternDef[];
}

/**
 * - `consumable`: habis pakai, dipakai di battle atau dari tas.
 * - `relic`: jimat pasif; selalu aktif selama dibawa (slot terbatas).
 * - `weapon`, `shield`, `helmet`, `armor`, `boots`, `accessory`: perlengkapan; aktif
 *   hanya saat terpasang, satu per slot (lihat `slotsOf`).
 */
export type ItemKind =
  | 'consumable'
  | 'relic'
  | 'weapon'
  | 'shield'
  | 'helmet'
  | 'armor'
  | 'boots'
  | 'accessory';
export type ItemRarity = 'common' | 'rare' | 'legendary';

export const ITEM_RARITIES = ['common', 'rare', 'legendary'] as const;

const KIND_SLOTS: Record<ItemKind, readonly EquipSlot[]> = {
  consumable: [],
  relic: [],
  weapon: ['weapon'],
  shield: ['offhand'],
  helmet: ['head'],
  armor: ['armor'],
  boots: ['feet'],
  accessory: ['accessory1', 'accessory2'],
};

/** Slot yang bisa ditempati item `kind` ini, urut dari yang diisi lebih dulu. Kosong kalau bukan perlengkapan. */
export function slotsOf(kind: ItemKind): readonly EquipSlot[] {
  return KIND_SLOTS[kind];
}

/**
 * Bahan dari wilayah (ranting, kayu, jamur, dan lainnya), untuk dibuat jadi item
 * di pengrajin (#77). Selama run hero membawanya sebagai jumlah per bahan tanpa
 * batas slot; pulang memindahkannya ke gudang desa.
 */
export interface MaterialDef extends DefBase {
  readonly rarity: ItemRarity;
}

/** Kemampuan pasif yang dimiliki bersama item dan perk. */
export interface PassiveDef {
  /** Aturan "saat X terjadi, lakukan Y" yang aktif selama pemiliknya dimiliki. */
  readonly rules?: readonly Rule[];
  /** Tambahan stat hero selama pemiliknya dimiliki. */
  readonly bonuses?: StatBonuses;
  /** Skill tambahan selama pemiliknya dimiliki. */
  readonly grantsSkills?: readonly string[];
  /**
   * Kemampuan pasif di atas (aturan, bonus, dan skill) baru berlaku selama syarat
   * ini terpenuhi; sebelum itu pemiliknya "tertidur". Hanya boleh memakai syarat
   * tentang hero sendiri (`HERO_CONDITION_KEYS`: level, kelas, latar belakang).
   * Contoh: cincin yang baru terbangun di level 5.
   */
  readonly activeWhen?: Condition;
}

export interface ItemDef extends DefBase, PassiveDef {
  readonly kind: ItemKind;
  readonly rarity: ItemRarity;
  /** Harga dasar di pedagang, dalam koin. Harga 0 berarti tidak dijual. */
  readonly price: number;
  /** Keterangan singkat untuk tooltip. */
  readonly description?: string;
  /** Dadu serang sebuah senjata, misalnya `1d8` atau `1d4+1`. Wajib untuk `weapon`. */
  readonly weaponDice?: string;
  /** Senjata dua tangan: selama terpasang, tangan kiri harus kosong. Hanya untuk `weapon`. */
  readonly twoHanded?: boolean;
  /** Status yang tidak bisa menempel pada hero selama item ini aktif (misalnya helm yang kebal Lemah). */
  readonly immuneTo?: readonly string[];
  /**
   * Item terkutuk punya untung dan rugi, dan tidak bisa dilepas atau dibuang
   * sampai kutukannya dihapus di pedagang (item itu ikut lenyap).
   */
  readonly cursed?: boolean;
  /**
   * Benda cerita: pemberian dari naskah, bukan barang dagangan. Memakan slot
   * jimat seperti jimat lain dan boleh dibuang (cerita yang membutuhkannya ikut
   * tertutup), tetapi tidak dijual dan tidak terkutuk. Hanya untuk jimat (`relic`).
   */
  readonly keepsake?: boolean;
  /**
   * Efek saat item habis pakai dipakai di battle (aksi Item). Hanya mengenai
   * hero sendiri. Item habis pakai masuk inventory, bukan daftar item pasif.
   */
  readonly use?: readonly Effect[];
}

/** Cara sebuah status menumpuk saat dipasang lagi pada pemilik yang sudah memilikinya. */
export interface StatusStacking {
  /** `add`: potensi dijumlahkan; `keep`: potensi lama dipertahankan. */
  readonly potency: 'add' | 'keep';
  /** `add`: durasi dijumlahkan; `max`: dipakai yang terpanjang; `keep`: durasi lama dipertahankan. */
  readonly duration: 'add' | 'max' | 'keep';
}

/**
 * Status yang bisa menempel pada hero atau musuh. Perilakunya berupa aturan
 * (`rules`, dijalankan mesin efek) ditambah beberapa sifat tetap di bawah.
 * `perPotency` pada jumlah efek merujuk potensi status ini. Durasi dihitung
 * dalam giliran pemiliknya dan berkurang 1 di akhir giliran itu.
 */
export interface StatusDef extends DefBase {
  /** Keterangan singkat untuk tooltip. */
  readonly description: string;
  readonly rules: readonly Rule[];
  /** Durasi kalau pemasangnya tidak menulis durasi. */
  readonly defaultDuration: number;
  readonly stacking: StatusStacking;
  /** Pemilik melewatkan gilirannya, misalnya Pingsan. */
  readonly skipsTurn?: boolean;
  /** Perubahan damage serangan pemilik, pecahan dari damage: -0.5 berarti berkurang setengah (dibulatkan ke atas). */
  readonly outgoingDamage?: number;
  /** Perubahan damage serangan yang mengenai pemilik: +0.5 berarti bertambah setengah (dibulatkan ke atas). */
  readonly incomingDamage?: number;
  /** Selama status ini menempel, status di daftar ini tidak bisa dipasang. */
  readonly immuneTo?: readonly string[];
  /** Saat durasi status ini habis, pasang status lain; dipakai Pingsan supaya tidak bisa dipasang berturut-turut. */
  readonly followedBy?: { readonly status: string; readonly duration?: number };
}

export const SKILL_TARGETS = ['self', 'enemy', 'all_enemies'] as const;
export type SkillTarget = (typeof SKILL_TARGETS)[number];

export interface SkillDef extends DefBase {
  /** Keterangan singkat untuk tooltip. */
  readonly description: string;
  /** Jumlah aksi yang dipakai dalam satu giliran. */
  readonly actionCost: number;
  /**
   * Skill bisa dipakai lagi sekian giliran hero setelah pemakaian terakhir
   * (cooldown 2: dipakai di giliran 1, siap lagi di giliran 3); 0 berarti tanpa jeda.
   */
  readonly cooldown: number;
  /**
   * `enemy`: pemain memilih satu musuh (efek `foe` mengenainya); `all_enemies`:
   * semua musuh (efek `allFoes`); `self`: hanya hero. Efek `self` boleh dicampur di semuanya.
   */
  readonly target: SkillTarget;
  readonly effects: readonly Effect[];
}

/** Kemampuan pasif yang dipilih saat naik level (#20). */
export interface PerkDef extends DefBase, PassiveDef {
  readonly description: string;
  readonly rarity: ItemRarity;
  /** Hanya muncul untuk hero berkelas ini; tanpa ini perk berlaku untuk semua kelas. */
  readonly classId?: string;
  /** Efek sekali jalan yang langsung berlaku saat perk dipilih, misalnya menambah HP maksimum. */
  readonly gain?: readonly Effect[];
}

/** Kelas hero: gaya bermain yang ditentukan data (#24). */
export interface ClassDef extends DefBase {
  readonly description: string;
  readonly maxHp: number;
  /** Stat awal; stat yang tidak ditulis bernilai 0. */
  readonly stats: { readonly [K in HeroStatName]?: number };
  /** Equipment awal per slot. */
  readonly equipment: { readonly [K in EquipSlot]?: string };
  /** Item habis pakai di inventory saat run dimulai. */
  readonly consumables?: readonly string[];
  /** Tepat `CLASS_SKILL_COUNT` skill. */
  readonly skills: readonly string[];
}

/** Latar belakang hero: bonus stat kecil (#25). Pilihan khusus di kartu event menyusul di M4. */
export interface BackgroundDef extends DefBase {
  readonly description: string;
  readonly bonuses: StatBonuses;
}

/** Satu pilihan pada satu lapis portrait. Tampilannya ditentukan lapisan render lewat `id`. */
export interface PortraitPartDef extends DefBase {
  readonly layer: PortraitLayer;
}

/** Kurva level dan aturan lewati cepat. Semua angka di data supaya mudah disetel. */
export interface ProgressionDef {
  /**
   * XP kumulatif untuk mencapai level 2, 3, dan seterusnya (naik tegas).
   * Level tertinggi adalah jumlah entri ditambah 1.
   */
  readonly xpToLevel: readonly number[];
  /** HP maksimum (dan HP) yang bertambah tiap naik level. */
  readonly hpPerLevel: number;
  /** Jumlah perk yang ditawarkan tiap naik level. */
  readonly perkChoices: number;
  /** Selisih level hero di atas monster yang membuat monster biasa dilewati cepat (#21). */
  readonly quickWinLevelGap: number;
  /** Persen XP yang didapat dari kemenangan instan. */
  readonly quickWinXpPercent: number;
}

/** Aturan toko pedagang (#23). */
export interface ShopDef {
  /** Jumlah item yang dijual tiap toko. */
  readonly stockSize: number;
  /** HP yang dipulihkan sekali beli, dan harganya. */
  readonly healAmount: number;
  readonly healPrice: number;
  /** Harga menghapus satu kutukan. */
  readonly uncursePrice: number;
  /** Potongan harga per poin Karisma, dalam persen harga, dan batas atasnya. */
  readonly charismaDiscountPercent: number;
  readonly maxDiscountPercent: number;
}

export interface DeckEntry {
  readonly cardId: string;
  /** Bobot kemunculan relatif terhadap entri lain di dek yang sama. */
  readonly weight: number;
  /**
   * Baris pertama (dihitung dari 0) tempat kartu ini boleh muncul. Kalau tidak
   * diisi, kartu boleh muncul sejak baris pertama. Dipakai supaya kartu yang
   * berat baru muncul di kedalaman tertentu.
   */
  readonly fromRow?: number;
  /** Baris terakhir tempat kartu ini boleh muncul; tanpa ini sampai akhir wilayah. */
  readonly toRow?: number;
  /**
   * Hanya muncul di babak ini (`ActDef.id`). Kartu yang sama boleh ditulis lebih
   * dari sekali dengan babak dan bobot berbeda, misalnya serigala yang lebih
   * sering muncul saat senja.
   */
  readonly act?: string;
}

/**
 * Babak: potongan wilayah yang punya nama dan suasana sendiri, misalnya siang
 * dan senja di hutan yang sama. Babak tidak menambah papan baru; yang berubah
 * suasana tampilan (`mood`) dan isi dek (lewat `DeckEntry.act`).
 */
export interface ActDef extends DefBase {
  /** Baris pertama babak ini; babak berlaku sampai babak berikutnya dimulai. */
  readonly fromRow: number;
  /** Suasana untuk lapisan tampilan (pencahayaan, musik), misalnya `senja`. Core tidak menafsirkannya. */
  readonly mood?: string;
}

/**
 * Satu ketukan cerita di sebuah wilayah: begitu `when` terpenuhi, kartu `cardId`
 * menjadi baris terdepan berikutnya, sendirian di kolom tengah, jadi tidak bisa
 * dilewati. Tiap beat muncul sekali, dan beat diperiksa menurut urutan di data
 * tiap kali papan maju. Inilah cara cerita digerakkan oleh level, flag, dan
 * kedalaman tanpa kode: menambah cabang berarti menambah naskah dan satu beat.
 * (Cerita sampingan yang boleh dilewati cukup ditaruh di `deck` seperti kartu lain.)
 */
export interface BeatDef {
  /** Id unik di dalam wilayahnya; dicatat di state supaya beat tidak muncul dua kali. */
  readonly id: string;
  /** Kartu yang ditaruh, biasanya kartu event. Tidak boleh kartu boss. */
  readonly cardId: string;
  /** Syarat muncul; tanpa syarat berarti di awal run. */
  readonly when?: Condition;
}

export interface RegionDef extends DefBase {
  /** Jumlah baris kartu sebelum kartu penutup. */
  readonly length: number;
  readonly deck: readonly DeckEntry[];
  /**
   * Kartu penutup wilayah, sendirian di kolom tengah baris terakhir: kartu
   * monster ber-tier `boss`, atau kartu event (cerita penutup). Tanpa ini,
   * wilayah selesai begitu baris terakhirnya dilewati.
   */
  readonly finalCardId?: string;
  /** Babak wilayah, urut menurut `fromRow`; yang pertama harus mulai di baris 0. */
  readonly acts?: readonly ActDef[];
  /** Alur cerita wilayah ini. */
  readonly beats?: readonly BeatDef[];
  /** Wilayah ini bisa dipilih dari desa sebagai tujuan berangkat. */
  readonly fromVillage?: boolean;
  /** Keterangan singkat untuk pemain saat memilih wilayah. */
  readonly description?: string;
}

/**
 * Quest: cerita yang menumpang di sebuah wilayah sampai selesai (#78). Tiap run,
 * kartu pembukanya masuk ke dek dengan peluang `chance`, paling banyak sekali,
 * di baris yang diizinkan `when`, dan pemain boleh mengambil atau melewatinya.
 * Melewatinya tidak memicu apa pun. Mengambilnya memulai quest; kartu penutup
 * (kalau ada) lalu menunggu di akhir wilayah, dan quest selesai saat kartu itu
 * diambil (tanpa penutup: saat kartu pembuka diambil). Quest yang selesai, yang
 * tercatat di profil saat hero pulang, tidak muncul lagi.
 */
export interface QuestDef extends DefBase {
  /** Wilayah tempat quest ini muncul. */
  readonly regionId: string;
  /** Kartu pembuka. */
  readonly startCardId: string;
  /** Peluang kartu pembuka masuk ke dek sebuah run, dalam persen. */
  readonly chance: number;
  /** Baris tempat kartu pembuka boleh muncul (`fromRow`, `toRow`, `act`), dan syarat hero saat berangkat. */
  readonly when?: Condition;
  /** Kartu penutup: sendirian di kolom tengah, sesudah baris terakhir wilayah. */
  readonly closingCardId?: string;
  /** Quest yang harus selesai lebih dulu, supaya quest berurutan. */
  readonly after?: string;
}

/** Akhir cerita yang bisa dicapai lewat naskah (`tamat(id)`), ditampilkan di layar hasil. */
export interface EndingDef extends DefBase {
  readonly description: string;
}

/**
 * Hal-hal dalam konten yang dirujuk sebuah naskah lewat teks (id item, monster,
 * kelas, latar belakang). Diambil saat naskah dikompilasi, supaya id yang salah
 * tertangkap oleh `validateContent` dan bukan di tengah permainan.
 */
export interface StoryUses {
  readonly items: readonly string[];
  readonly monsters: readonly string[];
  readonly classes: readonly string[];
  readonly backgrounds: readonly string[];
  readonly endings: readonly string[];
  /** Flag yang dibaca naskah (`flag(...)` dan tag `syarat:`). */
  readonly flagsRead: readonly string[];
  /** Flag yang dipasang naskah (`set_flag` dan `tambah_flag`). */
  readonly flagsWritten: readonly string[];
}

/** Naskah cerita sebuah kartu event, ditulis di `src/data/story` dan dikompilasi saat build. */
export interface StoryDef extends DefBase {
  /** Naskah yang sudah dikompilasi (JSON). Isinya buram bagi core; yang membacanya `StoryRunner`. */
  readonly script: string;
  readonly uses: StoryUses;
}

export interface ContentDb {
  readonly cards: readonly CardDef[];
  readonly monsters: readonly MonsterDef[];
  readonly items: readonly ItemDef[];
  readonly materials: readonly MaterialDef[];
  readonly skills: readonly SkillDef[];
  readonly statuses: readonly StatusDef[];
  readonly regions: readonly RegionDef[];
  readonly perks: readonly PerkDef[];
  readonly classes: readonly ClassDef[];
  readonly backgrounds: readonly BackgroundDef[];
  readonly portraitParts: readonly PortraitPartDef[];
  readonly progression: ProgressionDef;
  readonly shop: ShopDef;
  readonly stories: readonly StoryDef[];
  readonly endings: readonly EndingDef[];
  readonly quests: readonly QuestDef[];
}

/** Batas wajar tiap angka (keduanya termasuk). Tujuannya menangkap salah ketik, bukan membatasi desain. */
export const CONTENT_LIMITS = {
  cardHeal: [1, 99],
  cardShield: [1, 99],
  cardCoins: [1, 999],
  cardMaterialAmount: [1, 99],
  monsterMaxHp: [1, 999],
  monsterAttack: [1, 99],
  monsterXp: [0, 999],
  monsterCoins: [0, 999],
  dropChance: [1, 100],
  intentDamage: [1, 99],
  intentShield: [1, 99],
  patternWeight: [1, 1000],
  hpBelowPercent: [1, 99],
  fromRound: [2, 99],
  statusDuration: [1, 99],
  damageModifier: [-1, 1],
  effectFlat: [0, 99],
  itemPrice: [0, 9999],
  skillActionCost: [0, 2],
  skillCooldown: [0, 9],
  regionLength: [3, 99],
  deckWeight: [1, 1000],
  effectAmount: [1, 99],
  effectCoins: [1, 999],
  effectPerPotency: [1, 9],
  effectPotency: [1, 99],
  effectStatDelta: [-99, 99],
  monsterLevel: [1, 99],
  statBonus: [-9, 9],
  classMaxHp: [1, 999],
  classStat: [0, 9],
  xpThreshold: [1, 99999],
  hpPerLevel: [0, 99],
  perkChoices: [1, 5],
  quickWinLevelGap: [1, 99],
  quickWinXpPercent: [0, 100],
  shopStockSize: [1, 8],
  shopHealAmount: [1, 99],
  shopPrice: [0, 999],
  shopDiscountPercent: [0, 100],
  questChance: [1, 100],
} as const satisfies Record<string, readonly [number, number]>;

export interface ContentIssue {
  /** Letak entri bermasalah, misalnya `monsters[2] (id "tikus_gua")`. */
  readonly where: string;
  readonly message: string;
}

const ID_PATTERN = /^[a-z][a-z0-9_]*$/;

/** Semua jenis kartu. `Record` membuat TypeScript menegur kalau ada jenis baru yang belum dicantumkan. */
const CARD_KIND_SET: Record<CardKind, true> = {
  monster: true,
  potion: true,
  shield: true,
  coin: true,
  merchant: true,
  treasure: true,
  event: true,
  material: true,
};

/**
 * Periksa seluruh konten: id ganda, id yang bentuknya salah, rujukan ke id
 * yang tidak ada, dan angka di luar batas. Mengembalikan semua masalah
 * sekaligus; daftar kosong berarti konten sah.
 */
export function validateContent(content: ContentDb): ContentIssue[] {
  const issues: ContentIssue[] = [];

  const at = (collection: keyof ContentDb, index: number, def: DefBase) =>
    `${collection}[${index}] (id ${JSON.stringify(def.id)})`;

  const checkRange = (
    where: string,
    field: string,
    value: number,
    [min, max]: readonly [number, number],
  ) => {
    if (!Number.isInteger(value) || value < min || value > max) {
      issues.push({
        where,
        message: `${field} harus bilangan bulat ${min} sampai ${max}, tetapi nilainya ${value}`,
      });
    }
  };

  const checkBase = (collection: keyof ContentDb, defs: readonly DefBase[]) => {
    const firstIndexById = new Map<string, number>();
    defs.forEach((def, index) => {
      const where = at(collection, index, def);
      if (typeof def.id !== 'string' || !ID_PATTERN.test(def.id)) {
        issues.push({
          where,
          message: 'id harus huruf kecil, angka, atau garis bawah, dan diawali huruf',
        });
      }
      const firstIndex = firstIndexById.get(def.id);
      if (firstIndex !== undefined) {
        issues.push({ where, message: `id ganda; sudah dipakai ${collection}[${firstIndex}]` });
      } else {
        firstIndexById.set(def.id, index);
      }
      if (typeof def.name !== 'string' || def.name.trim() === '') {
        issues.push({ where, message: 'name tidak boleh kosong' });
      }
    });
  };

  checkBase('cards', content.cards);
  checkBase('monsters', content.monsters);
  checkBase('items', content.items);
  checkBase('materials', content.materials);
  checkBase('skills', content.skills);
  checkBase('statuses', content.statuses);
  checkBase('regions', content.regions);
  checkBase('perks', content.perks);
  checkBase('classes', content.classes);
  checkBase('backgrounds', content.backgrounds);
  checkBase('portraitParts', content.portraitParts);
  checkBase('stories', content.stories);
  checkBase('endings', content.endings);
  checkBase('quests', content.quests);

  const statusIds = new Set(content.statuses.map((status) => status.id));
  const itemIds = new Set(content.items.map((item) => item.id));
  const materialIds = new Set(content.materials.map((material) => material.id));
  const skillIds = new Set(content.skills.map((skill) => skill.id));
  const classIds = new Set(content.classes.map((def) => def.id));
  const storyIds = new Set(content.stories.map((def) => def.id));
  const backgroundIds = new Set(content.backgrounds.map((def) => def.id));
  const endingIds = new Set(content.endings.map((def) => def.id));

  /**
   * Periksa sebuah syarat: bentuknya, dan id yang dirujuknya. `acts` adalah babak
   * yang boleh dirujuk (kosong untuk syarat di luar wilayah). Mengembalikan flag yang dibacanya.
   */
  const checkCondition = (
    where: string,
    path: string,
    condition: unknown,
    acts: ReadonlySet<string>,
  ): readonly string[] => {
    const refs = conditionRefs(condition as Condition);
    const lists: readonly [readonly string[], string, ReadonlySet<string>][] = [
      [refs.items, 'item', itemIds],
      [refs.classes, 'kelas', classIds],
      [refs.backgrounds, 'latar belakang', backgroundIds],
      [refs.acts, 'babak', acts],
    ];
    for (const [ids, label, known] of lists) {
      for (const id of ids) {
        if (!known.has(id)) {
          issues.push({
            where,
            message: `${path} merujuk ${label} yang tidak ada: ${JSON.stringify(id)}`,
          });
        }
      }
    }
    return refs.flags;
  };
  /** Flag yang dibaca syarat di data (beat), beserta tempatnya, untuk dicocokkan dengan yang dipasang naskah. */
  const flagReads: { readonly where: string; readonly flag: string }[] = [];

  /**
   * Periksa daftar aturan sebuah status atau item. `perPotency` hanya masuk
   * akal pada status, karena item tidak punya potensi.
   */
  const checkRules = (where: string, rules: unknown, allowPerPotency: boolean) => {
    if (!Array.isArray(rules)) {
      issues.push({ where, message: 'rules harus berupa daftar' });
      return;
    }
    (rules as Rule[]).forEach((rule, ruleIndex) => {
      const path = `rules[${ruleIndex}]`;
      if (!(TRIGGER_TYPES as readonly string[]).includes(rule.on)) {
        issues.push({
          where,
          message: `${path}.on tidak dikenal: ${JSON.stringify(rule.on)} (yang sah: ${TRIGGER_TYPES.join(', ')})`,
        });
      }
      if (rule.on === 'cardTaken' && rule.cardKind !== undefined) {
        if (!(rule.cardKind in CARD_KIND_SET)) {
          issues.push({
            where,
            message: `${path}.cardKind tidak dikenal: ${JSON.stringify(rule.cardKind)}`,
          });
        }
      } else if ('cardKind' in rule && rule.cardKind !== undefined) {
        issues.push({ where, message: `${path}.cardKind hanya berlaku untuk on "cardTaken"` });
      }
      if (!Array.isArray(rule.effects) || rule.effects.length === 0) {
        issues.push({ where, message: `${path}.effects harus berisi minimal satu efek` });
        return;
      }
      rule.effects.forEach((effect, effectIndex) => {
        checkEffect(where, `${path}.effects[${effectIndex}]`, effect, allowPerPotency, true);
      });
    });
  };

  /**
   * `allowFoes` menentukan apakah efek boleh menyasar lawan. Aturan item dan
   * status boleh (misalnya "saat menyerang, pasang racun ke yang diserang");
   * item pakai tidak boleh karena belum punya cara memilih sasaran.
   */
  const checkEffect = (
    where: string,
    path: string,
    effect: Effect,
    allowPerPotency: boolean,
    allowFoes: boolean,
  ) => {
    const checkAmount = (amount: unknown, limits: readonly [number, number]) => {
      if (typeof amount === 'object' && amount !== null && 'perPotency' in amount) {
        if (!allowPerPotency) {
          issues.push({
            where,
            message: `${path}.amount memakai perPotency, yang hanya berlaku untuk status`,
          });
        } else {
          checkRange(
            where,
            `${path}.amount.perPotency`,
            Number(amount.perPotency),
            CONTENT_LIMITS.effectPerPotency,
          );
        }
      } else if (typeof amount === 'object' && amount !== null && 'dice' in amount) {
        const dice = amount.dice;
        const problem = dice === WEAPON_DICE ? null : diceProblem(dice);
        if (problem) issues.push({ where, message: `${path}.amount.dice: ${problem}` });
        if ('stat' in amount) checkStat(path, amount.stat);
      } else if (typeof amount === 'object' && amount !== null && 'flat' in amount) {
        checkRange(where, `${path}.amount.flat`, Number(amount.flat), CONTENT_LIMITS.effectFlat);
        checkStat(path, 'stat' in amount ? amount.stat : undefined);
      } else {
        checkRange(where, `${path}.amount`, amount as number, limits);
      }
    };
    const checkStat = (statPath: string, stat: unknown) => {
      if (stat !== undefined && !(HERO_STAT_NAMES as readonly string[]).includes(stat as string)) {
        issues.push({
          where,
          message: `${statPath}.amount.stat tidak dikenal: ${JSON.stringify(stat)} (yang sah: ${HERO_STAT_NAMES.join(', ')})`,
        });
      }
    };
    const checkStatusRef = (statusId: string) => {
      if (!statusIds.has(statusId)) {
        issues.push({
          where,
          message: `${path}.status merujuk status yang tidak ada: ${JSON.stringify(statusId)}`,
        });
      }
    };
    const checkTarget = () => {
      const target = (effect as { target?: unknown }).target;
      if (target === undefined) return;
      if (!(EFFECT_TARGETS as readonly unknown[]).includes(target)) {
        issues.push({
          where,
          message: `${path}.target tidak dikenal: ${JSON.stringify(target)} (yang sah: ${EFFECT_TARGETS.join(', ')})`,
        });
      } else if (target !== 'self' && !allowFoes) {
        issues.push({
          where,
          message: `${path}.target "${String(target)}" tidak berlaku di sini; hanya "self" yang didukung`,
        });
      }
    };
    switch (effect.type) {
      case 'damage':
        checkTarget();
        checkAmount(effect.amount, CONTENT_LIMITS.effectAmount);
        break;
      case 'heal':
      case 'gainShield':
      case 'gainTempShield':
        checkTarget();
        checkAmount(effect.amount, CONTENT_LIMITS.effectAmount);
        break;
      case 'gainCoins':
        checkAmount(effect.amount, CONTENT_LIMITS.effectCoins);
        break;
      case 'gainXp':
        checkAmount(effect.amount, CONTENT_LIMITS.effectCoins);
        break;
      case 'modifyStat':
        if (!(STAT_NAMES as readonly string[]).includes(effect.stat)) {
          issues.push({
            where,
            message: `${path}.stat tidak dikenal: ${JSON.stringify(effect.stat)} (yang sah: ${STAT_NAMES.join(', ')})`,
          });
        }
        checkRange(where, `${path}.delta`, effect.delta, CONTENT_LIMITS.effectStatDelta);
        if (effect.delta === 0) issues.push({ where, message: `${path}.delta tidak boleh 0` });
        break;
      case 'applyStatus':
        checkTarget();
        checkStatusRef(effect.status);
        if (effect.potency !== undefined) {
          checkRange(where, `${path}.potency`, effect.potency, CONTENT_LIMITS.effectPotency);
        }
        if (effect.duration !== undefined) {
          checkRange(where, `${path}.duration`, effect.duration, CONTENT_LIMITS.statusDuration);
        }
        break;
      case 'removeStatus':
        checkTarget();
        checkStatusRef(effect.status);
        break;
      case 'giveItem':
        if (!itemIds.has(effect.itemId)) {
          issues.push({
            where,
            message: `${path}.itemId merujuk item yang tidak ada: ${JSON.stringify(effect.itemId)}`,
          });
        }
        break;
      default:
        issues.push({
          where,
          message: `${path}.type tidak dikenal: ${JSON.stringify((effect as { type: unknown }).type)} (yang sah: ${EFFECT_TYPES.join(', ')})`,
        });
    }
  };

  const monstersById = new Map(content.monsters.map((monster) => [monster.id, monster]));
  const cardsById = new Map(content.cards.map((card) => [card.id, card]));
  /** Tier elite atau boss dari kartu monster; `null` untuk kartu lain dan monster biasa. */
  const tierOf = (card: CardDef): 'elite' | 'boss' | null => {
    if (card.kind !== 'monster') return null;
    const tier = monstersById.get(card.monsterId)?.tier;
    return tier === 'elite' || tier === 'boss' ? tier : null;
  };

  const checkIntent = (where: string, path: string, intent: IntentDef) => {
    switch (intent?.kind) {
      case 'attack':
        if (intent.damage !== undefined) {
          checkRange(where, `${path}.damage`, intent.damage, CONTENT_LIMITS.intentDamage);
        }
        break;
      case 'heavyAttack':
        checkRange(where, `${path}.damage`, intent.damage, CONTENT_LIMITS.intentDamage);
        break;
      case 'defend':
        checkRange(where, `${path}.shield`, intent.shield, CONTENT_LIMITS.intentShield);
        break;
      case 'applyStatus':
        if (!statusIds.has(intent.status)) {
          issues.push({
            where,
            message: `${path}.status merujuk status yang tidak ada: ${JSON.stringify(intent.status)}`,
          });
        }
        if (intent.potency !== undefined) {
          checkRange(where, `${path}.potency`, intent.potency, CONTENT_LIMITS.effectPotency);
        }
        if (intent.duration !== undefined) {
          checkRange(where, `${path}.duration`, intent.duration, CONTENT_LIMITS.statusDuration);
        }
        break;
      case 'summon':
        if (!monstersById.has(intent.monsterId)) {
          issues.push({
            where,
            message: `${path}.monsterId merujuk monster yang tidak ada: ${JSON.stringify(intent.monsterId)}`,
          });
        }
        break;
      default:
        issues.push({
          where,
          message: `${path}.kind tidak dikenal: ${JSON.stringify((intent as { kind?: unknown } | undefined)?.kind)} (yang sah: ${INTENT_KINDS.join(', ')})`,
        });
    }
  };

  content.monsters.forEach((monster, index) => {
    const where = at('monsters', index, monster);
    checkRange(where, 'level', monster.level, CONTENT_LIMITS.monsterLevel);
    checkRange(where, 'maxHp', monster.maxHp, CONTENT_LIMITS.monsterMaxHp);
    checkRange(where, 'attack', monster.attack, CONTENT_LIMITS.monsterAttack);
    checkRange(where, 'xp', monster.xp, CONTENT_LIMITS.monsterXp);
    checkRange(where, 'coins', monster.coins, CONTENT_LIMITS.monsterCoins);
    (monster.drops ?? []).forEach((drop, dropIndex) => {
      if (!itemIds.has(drop.itemId)) {
        issues.push({
          where,
          message: `drops[${dropIndex}].itemId merujuk item yang tidak ada: ${JSON.stringify(drop.itemId)}`,
        });
      }
      checkRange(where, `drops[${dropIndex}].chance`, drop.chance, CONTENT_LIMITS.dropChance);
    });

    const patterns: unknown = monster.patterns;
    if (!Array.isArray(patterns) || patterns.length === 0) {
      issues.push({ where, message: 'patterns harus berisi minimal satu pola' });
      return;
    }
    monster.patterns.forEach((pattern, patternIndex) => {
      const path = `patterns[${patternIndex}]`;
      if (pattern.when !== undefined) {
        const { hpBelowPercent, fromRound } = pattern.when;
        if (hpBelowPercent === undefined && fromRound === undefined) {
          issues.push({ where, message: `${path}.when harus memuat minimal satu syarat` });
        }
        if (hpBelowPercent !== undefined) {
          checkRange(
            where,
            `${path}.when.hpBelowPercent`,
            hpBelowPercent,
            CONTENT_LIMITS.hpBelowPercent,
          );
        }
        if (fromRound !== undefined) {
          checkRange(where, `${path}.when.fromRound`, fromRound, CONTENT_LIMITS.fromRound);
        }
      } else if (patternIndex < monster.patterns.length - 1) {
        issues.push({
          where,
          message: `${path} tanpa syarat membuat pola sesudahnya tidak pernah dipakai; pola tanpa syarat harus yang terakhir`,
        });
      }
      if (patternIndex === monster.patterns.length - 1 && pattern.when !== undefined) {
        issues.push({
          where,
          message: `${path} adalah pola terakhir dan harus tanpa syarat, supaya selalu ada aksi untuk dipilih`,
        });
      }
      if ('sequence' in pattern) {
        // `unknown` mencegah Array.isArray mengubah tipe elemen menjadi any.
        const sequence: unknown = pattern.sequence;
        if (!Array.isArray(sequence) || sequence.length === 0) {
          issues.push({ where, message: `${path}.sequence harus berisi minimal satu aksi` });
          return;
        }
        pattern.sequence.forEach((intent, intentIndex) => {
          checkIntent(where, `${path}.sequence[${intentIndex}]`, intent);
        });
      } else if ('weighted' in pattern) {
        const weighted: unknown = pattern.weighted;
        if (!Array.isArray(weighted) || weighted.length === 0) {
          issues.push({ where, message: `${path}.weighted harus berisi minimal satu pilihan` });
          return;
        }
        pattern.weighted.forEach((option, optionIndex) => {
          const optionPath = `${path}.weighted[${optionIndex}]`;
          checkIntent(where, `${optionPath}.intent`, option.intent);
          checkRange(where, `${optionPath}.weight`, option.weight, CONTENT_LIMITS.patternWeight);
        });
      } else {
        issues.push({ where, message: `${path} harus punya "sequence" atau "weighted"` });
      }
    });
  });

  content.cards.forEach((card, index) => {
    const where = at('cards', index, card);
    switch (card.kind) {
      case 'monster':
        if (!monstersById.has(card.monsterId)) {
          issues.push({
            where,
            message: `monsterId merujuk monster yang tidak ada: ${JSON.stringify(card.monsterId)}`,
          });
        }
        break;
      case 'potion':
        checkRange(where, 'heal', card.heal, CONTENT_LIMITS.cardHeal);
        break;
      case 'shield':
        checkRange(where, 'shield', card.shield, CONTENT_LIMITS.cardShield);
        break;
      case 'coin':
        checkRange(where, 'coins', card.coins, CONTENT_LIMITS.cardCoins);
        break;
      case 'merchant':
        break;
      case 'material':
        if (!materialIds.has(card.materialId)) {
          issues.push({
            where,
            message: `materialId merujuk bahan yang tidak ada: ${JSON.stringify(card.materialId)}`,
          });
        }
        checkRange(where, 'amount', card.amount, CONTENT_LIMITS.cardMaterialAmount);
        break;
      case 'event':
        if (!storyIds.has(card.storyId)) {
          issues.push({
            where,
            message: `storyId merujuk naskah yang tidak ada: ${JSON.stringify(card.storyId)}`,
          });
        }
        break;
      case 'treasure': {
        const loot: unknown = card.loot;
        if (!Array.isArray(loot) || loot.length === 0) {
          issues.push({ where, message: 'loot harus berisi minimal satu item' });
          break;
        }
        card.loot.forEach((itemId, lootIndex) => {
          if (!itemIds.has(itemId)) {
            issues.push({
              where,
              message: `loot[${lootIndex}] merujuk item yang tidak ada: ${JSON.stringify(itemId)}`,
            });
          }
        });
        break;
      }
    }
  });

  /** Periksa tambahan stat dan skill yang dibawa item atau perk. */
  const checkPassive = (where: string, passive: PassiveDef) => {
    if (passive.bonuses !== undefined) {
      for (const [stat, value] of Object.entries(passive.bonuses)) {
        if (!(HERO_STAT_NAMES as readonly string[]).includes(stat)) {
          issues.push({
            where,
            message: `bonuses.${stat} bukan stat hero (yang sah: ${HERO_STAT_NAMES.join(', ')})`,
          });
        } else {
          checkRange(where, `bonuses.${stat}`, value, CONTENT_LIMITS.statBonus);
          if (value === 0) issues.push({ where, message: `bonuses.${stat} tidak boleh 0` });
        }
      }
    }
    (passive.grantsSkills ?? []).forEach((skillId, skillIndex) => {
      if (!skillIds.has(skillId)) {
        issues.push({
          where,
          message: `grantsSkills[${skillIndex}] merujuk skill yang tidak ada: ${JSON.stringify(skillId)}`,
        });
      }
    });
    if (passive.activeWhen !== undefined) {
      checkCondition(where, 'activeWhen', passive.activeWhen, new Set());
      const beyondHero = Object.keys(passive.activeWhen ?? {}).filter(
        (key) => !(HERO_CONDITION_KEYS as readonly string[]).includes(key),
      );
      if (beyondHero.length > 0) {
        issues.push({
          where,
          message: `activeWhen hanya boleh memakai ${HERO_CONDITION_KEYS.join(', ')}, tetapi memuat ${beyondHero.join(', ')}`,
        });
      }
    }
  };

  content.materials.forEach((material, index) => {
    if (!(ITEM_RARITIES as readonly string[]).includes(material.rarity)) {
      issues.push({
        where: at('materials', index, material),
        message: `rarity tidak dikenal: ${JSON.stringify(material.rarity)} (yang sah: ${ITEM_RARITIES.join(', ')})`,
      });
    }
  });

  content.items.forEach((item, index) => {
    const where = at('items', index, item);
    checkRange(where, 'price', item.price, CONTENT_LIMITS.itemPrice);
    if (!(ITEM_RARITIES as readonly string[]).includes(item.rarity)) {
      issues.push({
        where,
        message: `rarity tidak dikenal: ${JSON.stringify(item.rarity)} (yang sah: ${ITEM_RARITIES.join(', ')})`,
      });
    }
    if (item.rules !== undefined) checkRules(where, item.rules, false);
    checkPassive(where, item);
    if (item.keepsake === true) {
      if (item.kind !== 'relic') {
        issues.push({
          where,
          message: `keepsake hanya berlaku untuk jimat (relic), tetapi kind-nya ${item.kind}`,
        });
      }
      if (item.cursed === true) {
        issues.push({ where, message: 'benda cerita (keepsake) tidak boleh terkutuk' });
      }
      if (item.price !== 0) {
        issues.push({ where, message: 'benda cerita (keepsake) tidak dijual; price harus 0' });
      }
    }
    if (item.use !== undefined) {
      if (item.kind !== 'consumable') {
        issues.push({
          where,
          message: `use hanya berlaku untuk item habis pakai, tetapi kind-nya ${item.kind}`,
        });
      }
      if (!Array.isArray(item.use) || item.use.length === 0) {
        issues.push({ where, message: 'use harus berisi minimal satu efek' });
      } else {
        item.use.forEach((effect, effectIndex) => {
          checkEffect(where, `use[${effectIndex}]`, effect, false, false);
        });
      }
    } else if (item.kind === 'consumable') {
      issues.push({ where, message: 'item habis pakai harus punya use (efek saat dipakai)' });
    }

    for (const immune of item.immuneTo ?? []) {
      if (!statusIds.has(immune)) {
        issues.push({
          where,
          message: `immuneTo merujuk status yang tidak ada: ${JSON.stringify(immune)}`,
        });
      }
    }
    if (item.twoHanded !== undefined && item.kind !== 'weapon') {
      issues.push({
        where,
        message: `twoHanded hanya berlaku untuk senjata, tetapi kind-nya ${item.kind}`,
      });
    }
    if (item.kind === 'weapon') {
      if (item.weaponDice === undefined) {
        issues.push({ where, message: 'senjata harus punya weaponDice, misalnya "1d8"' });
      } else {
        const problem = diceProblem(item.weaponDice);
        if (problem) issues.push({ where, message: `weaponDice: ${problem}` });
      }
    } else if (item.weaponDice !== undefined) {
      issues.push({
        where,
        message: `weaponDice hanya berlaku untuk senjata, tetapi kind-nya ${item.kind}`,
      });
    }
    if (item.kind === 'consumable' && item.cursed === true) {
      issues.push({ where, message: 'item habis pakai tidak bisa terkutuk' });
    }
    // Benda cerita boleh tanpa kemampuan: nilainya ada di ceritanya, atau kemampuannya menyusul.
    if (
      item.kind === 'relic' &&
      item.keepsake !== true &&
      item.rules === undefined &&
      item.bonuses === undefined &&
      item.grantsSkills === undefined
    ) {
      issues.push({
        where,
        message: 'jimat harus punya minimal satu dari rules, bonuses, atau grantsSkills',
      });
    }
  });

  content.perks.forEach((perk, index) => {
    const where = at('perks', index, perk);
    if (typeof perk.description !== 'string' || perk.description.trim() === '') {
      issues.push({ where, message: 'description tidak boleh kosong' });
    }
    if (!(ITEM_RARITIES as readonly string[]).includes(perk.rarity)) {
      issues.push({
        where,
        message: `rarity tidak dikenal: ${JSON.stringify(perk.rarity)} (yang sah: ${ITEM_RARITIES.join(', ')})`,
      });
    }
    if (perk.classId !== undefined && !classIds.has(perk.classId)) {
      issues.push({
        where,
        message: `classId merujuk kelas yang tidak ada: ${JSON.stringify(perk.classId)}`,
      });
    }
    if (perk.rules !== undefined) checkRules(where, perk.rules, false);
    checkPassive(where, perk);
    (perk.gain ?? []).forEach((effect, effectIndex) => {
      checkEffect(where, `gain[${effectIndex}]`, effect, false, false);
    });
    if (
      perk.rules === undefined &&
      perk.gain === undefined &&
      perk.bonuses === undefined &&
      perk.grantsSkills === undefined
    ) {
      issues.push({
        where,
        message: 'perk harus punya minimal satu dari rules, gain, bonuses, atau grantsSkills',
      });
    }
  });

  const itemsById = new Map(content.items.map((item) => [item.id, item]));

  content.classes.forEach((cls, index) => {
    const where = at('classes', index, cls);
    if (typeof cls.description !== 'string' || cls.description.trim() === '') {
      issues.push({ where, message: 'description tidak boleh kosong' });
    }
    checkRange(where, 'maxHp', cls.maxHp, CONTENT_LIMITS.classMaxHp);
    for (const [stat, value] of Object.entries(cls.stats)) {
      if (!(HERO_STAT_NAMES as readonly string[]).includes(stat)) {
        issues.push({ where, message: `stats.${stat} bukan stat hero` });
      } else {
        checkRange(where, `stats.${stat}`, value, CONTENT_LIMITS.classStat);
      }
    }
    if (!Array.isArray(cls.skills) || cls.skills.length !== CLASS_SKILL_COUNT) {
      issues.push({
        where,
        message: `skills harus berisi tepat ${CLASS_SKILL_COUNT} skill, tetapi isinya ${Array.isArray(cls.skills) ? cls.skills.length : 'bukan daftar'}`,
      });
    } else {
      cls.skills.forEach((skillId, skillIndex) => {
        if (!skillIds.has(skillId)) {
          issues.push({
            where,
            message: `skills[${skillIndex}] merujuk skill yang tidak ada: ${JSON.stringify(skillId)}`,
          });
        }
      });
      if (new Set(cls.skills).size !== cls.skills.length) {
        issues.push({ where, message: 'skills tidak boleh memuat skill yang sama dua kali' });
      }
    }
    for (const [slot, itemId] of Object.entries(cls.equipment)) {
      const item = itemsById.get(itemId);
      if (!(EQUIP_SLOTS as readonly string[]).includes(slot)) {
        issues.push({
          where,
          message: `equipment.${slot} bukan slot equipment (yang sah: ${EQUIP_SLOTS.join(', ')})`,
        });
      } else if (!item) {
        issues.push({
          where,
          message: `equipment.${slot} merujuk item yang tidak ada: ${JSON.stringify(itemId)}`,
        });
      } else if (!slotsOf(item.kind).includes(slot as EquipSlot)) {
        issues.push({
          where,
          message: `equipment.${slot} tidak bisa diisi ${JSON.stringify(itemId)} yang berjenis ${item.kind}`,
        });
      } else if (item.cursed === true) {
        issues.push({ where, message: `equipment.${slot} tidak boleh item terkutuk` });
      }
    }
    const consumables = cls.consumables ?? [];
    if (consumables.length > INVENTORY_LIMIT) {
      issues.push({
        where,
        message: `consumables tidak boleh lebih dari ${INVENTORY_LIMIT} (batas inventory), tetapi isinya ${consumables.length}`,
      });
    }
    consumables.forEach((itemId, itemIndex) => {
      const item = itemsById.get(itemId);
      if (!item) {
        issues.push({
          where,
          message: `consumables[${itemIndex}] merujuk item yang tidak ada: ${JSON.stringify(itemId)}`,
        });
      } else if (item.kind !== 'consumable') {
        issues.push({
          where,
          message: `consumables[${itemIndex}] harus item habis pakai, tetapi ${JSON.stringify(itemId)} berjenis ${item.kind}`,
        });
      }
    });
  });

  content.backgrounds.forEach((background, index) => {
    const where = at('backgrounds', index, background);
    if (typeof background.description !== 'string' || background.description.trim() === '') {
      issues.push({ where, message: 'description tidak boleh kosong' });
    }
    checkPassive(where, { bonuses: background.bonuses });
  });

  const flagsWritten = new Set<string>();
  content.stories.forEach((story, index) => {
    const where = at('stories', index, story);
    if (typeof story.script !== 'string' || story.script.trim() === '') {
      issues.push({ where, message: 'script tidak boleh kosong' });
    }
    const uses: Partial<StoryUses> = story.uses ?? {};
    const references: readonly [keyof StoryUses, string, ReadonlySet<string> | null][] = [
      ['items', 'item', itemIds],
      ['monsters', 'monster', new Set(content.monsters.map((monster) => monster.id))],
      ['classes', 'kelas', classIds],
      ['backgrounds', 'latar belakang', backgroundIds],
      ['endings', 'akhir cerita', endingIds],
      ['flagsRead', 'flag', null],
      ['flagsWritten', 'flag', null],
    ];
    for (const [field, label, known] of references) {
      const ids: unknown = uses[field];
      if (!Array.isArray(ids)) {
        issues.push({ where, message: `uses.${field} harus berupa daftar id` });
        continue;
      }
      for (const id of ids) {
        if (known === null) {
          if (!isFlagName(id)) {
            issues.push({ where, message: `nama flag tidak sah: ${JSON.stringify(id)}` });
          }
        } else if (!known.has(id)) {
          issues.push({
            where,
            message: `naskah merujuk ${label} yang tidak ada: ${JSON.stringify(id)}`,
          });
        }
      }
    }
    for (const flag of uses.flagsWritten ?? []) flagsWritten.add(flag);
    for (const flag of uses.flagsRead ?? []) flagReads.push({ where, flag });
  });

  content.endings.forEach((ending, index) => {
    if (typeof ending.description !== 'string' || ending.description.trim() === '') {
      issues.push({
        where: at('endings', index, ending),
        message: 'description tidak boleh kosong',
      });
    }
  });

  content.portraitParts.forEach((part, index) => {
    const where = at('portraitParts', index, part);
    if (!(PORTRAIT_LAYERS as readonly string[]).includes(part.layer)) {
      issues.push({
        where,
        message: `layer tidak dikenal: ${JSON.stringify(part.layer)} (yang sah: ${PORTRAIT_LAYERS.join(', ')})`,
      });
    }
  });
  for (const layer of PORTRAIT_LAYERS) {
    if (!content.portraitParts.some((part) => part.layer === layer)) {
      issues.push({
        where: 'portraitParts',
        message: `lapis portrait "${layer}" tidak punya satu pilihan pun`,
      });
    }
  }

  {
    const where = 'progression';
    const { xpToLevel, hpPerLevel, perkChoices, quickWinLevelGap, quickWinXpPercent } =
      content.progression;
    if (!Array.isArray(xpToLevel) || xpToLevel.length === 0) {
      issues.push({ where, message: 'xpToLevel harus berisi minimal satu angka' });
    } else {
      xpToLevel.forEach((xp, xpIndex) => {
        checkRange(where, `xpToLevel[${xpIndex}]`, xp, CONTENT_LIMITS.xpThreshold);
        const previous = xpToLevel[xpIndex - 1];
        if (previous !== undefined && xp <= previous) {
          issues.push({
            where,
            message: `xpToLevel[${xpIndex}] (${xp}) harus lebih besar dari sebelumnya (${previous})`,
          });
        }
      });
    }
    checkRange(where, 'hpPerLevel', hpPerLevel, CONTENT_LIMITS.hpPerLevel);
    checkRange(where, 'perkChoices', perkChoices, CONTENT_LIMITS.perkChoices);
    checkRange(where, 'quickWinLevelGap', quickWinLevelGap, CONTENT_LIMITS.quickWinLevelGap);
    checkRange(where, 'quickWinXpPercent', quickWinXpPercent, CONTENT_LIMITS.quickWinXpPercent);
  }

  {
    const where = 'shop';
    const shop = content.shop;
    checkRange(where, 'stockSize', shop.stockSize, CONTENT_LIMITS.shopStockSize);
    checkRange(where, 'healAmount', shop.healAmount, CONTENT_LIMITS.shopHealAmount);
    checkRange(where, 'healPrice', shop.healPrice, CONTENT_LIMITS.shopPrice);
    checkRange(where, 'uncursePrice', shop.uncursePrice, CONTENT_LIMITS.shopPrice);
    checkRange(
      where,
      'charismaDiscountPercent',
      shop.charismaDiscountPercent,
      CONTENT_LIMITS.shopDiscountPercent,
    );
    checkRange(
      where,
      'maxDiscountPercent',
      shop.maxDiscountPercent,
      CONTENT_LIMITS.shopDiscountPercent,
    );
  }

  const checkFraction = (where: string, field: string, value: number | undefined) => {
    if (value === undefined) return;
    const [min, max] = CONTENT_LIMITS.damageModifier;
    if (typeof value !== 'number' || !(value >= min && value <= max) || value === 0) {
      issues.push({
        where,
        message: `${field} harus pecahan ${min} sampai ${max} selain 0 (misalnya -0.5), tetapi nilainya ${value}`,
      });
    }
  };

  content.statuses.forEach((status, index) => {
    const where = at('statuses', index, status);
    if (typeof status.description !== 'string' || status.description.trim() === '') {
      issues.push({ where, message: 'description tidak boleh kosong' });
    }
    checkRules(where, status.rules, true);
    checkRange(where, 'defaultDuration', status.defaultDuration, CONTENT_LIMITS.statusDuration);
    if (!status.stacking || !['add', 'keep'].includes(status.stacking.potency)) {
      issues.push({ where, message: 'stacking.potency harus "add" atau "keep"' });
    }
    if (!status.stacking || !['add', 'max', 'keep'].includes(status.stacking.duration)) {
      issues.push({ where, message: 'stacking.duration harus "add", "max", atau "keep"' });
    }
    checkFraction(where, 'outgoingDamage', status.outgoingDamage);
    checkFraction(where, 'incomingDamage', status.incomingDamage);
    for (const immune of status.immuneTo ?? []) {
      if (!statusIds.has(immune)) {
        issues.push({
          where,
          message: `immuneTo merujuk status yang tidak ada: ${JSON.stringify(immune)}`,
        });
      }
    }
    if (status.followedBy !== undefined) {
      if (!statusIds.has(status.followedBy.status)) {
        issues.push({
          where,
          message: `followedBy.status merujuk status yang tidak ada: ${JSON.stringify(status.followedBy.status)}`,
        });
      } else if (status.followedBy.status === status.id) {
        issues.push({ where, message: 'followedBy tidak boleh status itu sendiri' });
      }
      // Rantai penerus yang melingkar (A lalu B lalu A) bisa membuat pemilik terkunci selamanya.
      if (statusIds.has(status.followedBy.status)) {
        const seen = new Set<string>([status.id]);
        let next: string | undefined = status.followedBy.status;
        while (next !== undefined) {
          if (seen.has(next)) {
            issues.push({
              where,
              message: `followedBy membentuk lingkaran lewat ${JSON.stringify(next)}; rantai status penerus harus berujung`,
            });
            break;
          }
          seen.add(next);
          next = content.statuses.find((candidate) => candidate.id === next)?.followedBy?.status;
        }
      }
      if (status.followedBy.duration !== undefined) {
        checkRange(
          where,
          'followedBy.duration',
          status.followedBy.duration,
          CONTENT_LIMITS.statusDuration,
        );
      }
    }
  });

  content.skills.forEach((skill, index) => {
    const where = at('skills', index, skill);
    checkRange(where, 'actionCost', skill.actionCost, CONTENT_LIMITS.skillActionCost);
    checkRange(where, 'cooldown', skill.cooldown, CONTENT_LIMITS.skillCooldown);
    if (typeof skill.description !== 'string' || skill.description.trim() === '') {
      issues.push({ where, message: 'description tidak boleh kosong' });
    }
    if (!(SKILL_TARGETS as readonly string[]).includes(skill.target)) {
      issues.push({
        where,
        message: `target tidak dikenal: ${JSON.stringify(skill.target)} (yang sah: ${SKILL_TARGETS.join(', ')})`,
      });
    }
    if (!Array.isArray(skill.effects) || skill.effects.length === 0) {
      issues.push({ where, message: 'effects harus berisi minimal satu efek' });
      return;
    }
    skill.effects.forEach((effect, effectIndex) => {
      const path = `effects[${effectIndex}]`;
      checkEffect(where, path, effect, false, true);
      // Sasaran efek harus cocok dengan target skill, supaya pemain tidak diminta memilih musuh yang tidak dipakai.
      const target = (effect as { target?: string }).target ?? 'self';
      if (target === 'foe' && skill.target !== 'enemy') {
        issues.push({
          where,
          message: `${path}.target "foe" hanya cocok untuk skill bertarget "enemy", tetapi target skill ${JSON.stringify(skill.target)}`,
        });
      }
      if (target === 'allFoes' && skill.target !== 'all_enemies') {
        issues.push({
          where,
          message: `${path}.target "allFoes" hanya cocok untuk skill bertarget "all_enemies", tetapi target skill ${JSON.stringify(skill.target)}`,
        });
      }
    });
    if (
      skill.target === 'enemy' &&
      !skill.effects.some((effect) => (effect as { target?: string }).target === 'foe')
    ) {
      issues.push({
        where,
        message: 'skill bertarget "enemy" harus punya minimal satu efek bertarget "foe"',
      });
    }
    if (
      skill.target === 'all_enemies' &&
      !skill.effects.some((effect) => (effect as { target?: string }).target === 'allFoes')
    ) {
      issues.push({
        where,
        message: 'skill bertarget "all_enemies" harus punya minimal satu efek bertarget "allFoes"',
      });
    }
  });

  content.regions.forEach((region, index) => {
    const where = at('regions', index, region);
    checkRange(where, 'length', region.length, CONTENT_LIMITS.regionLength);
    const lastRow = Math.max(0, region.length - 1);

    // Babak
    const actIds = new Set<string>();
    (region.acts ?? []).forEach((act, actIndex) => {
      const path = `acts[${actIndex}]`;
      if (typeof act.id !== 'string' || !ID_PATTERN.test(act.id)) {
        issues.push({ where, message: `${path}.id tidak sah: ${JSON.stringify(act.id)}` });
      } else if (actIds.has(act.id)) {
        issues.push({ where, message: `${path}.id ganda: ${JSON.stringify(act.id)}` });
      }
      actIds.add(act.id);
      if (typeof act.name !== 'string' || act.name.trim() === '') {
        issues.push({ where, message: `${path}.name tidak boleh kosong` });
      }
      checkRange(where, `${path}.fromRow`, act.fromRow, [0, lastRow]);
      const previous = region.acts?.[actIndex - 1];
      if (actIndex === 0 && act.fromRow !== 0) {
        issues.push({ where, message: 'babak pertama harus mulai di baris 0 (fromRow: 0)' });
      }
      if (previous && act.fromRow <= previous.fromRow) {
        issues.push({
          where,
          message: `${path}.fromRow harus lebih besar dari babak sebelumnya (${previous.fromRow})`,
        });
      }
    });

    if (region.deck.length === 0) {
      issues.push({ where, message: 'deck tidak boleh kosong' });
    }
    region.deck.forEach((entry, entryIndex) => {
      const card = cardsById.get(entry.cardId);
      if (!card) {
        issues.push({
          where,
          message: `deck[${entryIndex}].cardId merujuk kartu yang tidak ada: ${JSON.stringify(entry.cardId)}`,
        });
      } else if (tierOf(card) === 'boss') {
        issues.push({
          where,
          message: `deck[${entryIndex}].cardId tidak boleh kartu boss (${JSON.stringify(card.id)}); boss hanya lewat finalCardId`,
        });
      }
      checkRange(where, `deck[${entryIndex}].weight`, entry.weight, CONTENT_LIMITS.deckWeight);
      if (entry.fromRow !== undefined) {
        checkRange(where, `deck[${entryIndex}].fromRow`, entry.fromRow, [0, lastRow]);
      }
      if (entry.toRow !== undefined) {
        checkRange(where, `deck[${entryIndex}].toRow`, entry.toRow, [entry.fromRow ?? 0, lastRow]);
      }
      if (entry.act !== undefined && !actIds.has(entry.act)) {
        issues.push({
          where,
          message: `deck[${entryIndex}].act merujuk babak yang tidak ada: ${JSON.stringify(entry.act)}`,
        });
      }
    });

    // Generator baris (deck.ts) butuh dua jaminan ini di tiap baris supaya aturan keadilan selalu bisa dipenuhi.
    if (region.deck.length > 0 && Number.isInteger(region.length)) {
      const known = region.deck.flatMap((entry) => {
        const card = cardsById.get(entry.cardId);
        return card ? [{ card, entry }] : [];
      });
      const rowsWithout = (wanted: (card: CardDef) => boolean, firstRow: number): number[] => {
        const rows: number[] = [];
        for (let row = firstRow; row < Math.min(region.length, 99); row++) {
          const found = known.some(
            ({ card, entry }) => wanted(card) && entryAvailableAt(region, entry, row),
          );
          if (!found) rows.push(row);
        }
        return rows;
      };
      const noPlain = rowsWithout((card) => tierOf(card) === null && card.kind !== 'merchant', 0);
      if (noPlain.length > 0) {
        issues.push({
          where,
          message: `deck harus memuat minimal satu kartu selain elite, boss, dan pedagang di tiap baris; tidak ada di baris ${noPlain.join(', ')}`,
        });
      }
      // Aturan potion hanya berlaku untuk wilayah yang deknya memuat potion (lihat `deck.ts`).
      const noPotion = known.some(({ card }) => card.kind === 'potion')
        ? rowsWithout((card) => card.kind === 'potion', POTION_WINDOW - 1)
        : [];
      if (noPotion.length > 0) {
        issues.push({
          where,
          message: `deck harus memuat kartu potion yang boleh muncul di tiap baris mulai baris ${POTION_WINDOW - 1} (aturan: potion tiap ${POTION_WINDOW} baris); tidak ada di baris ${noPotion.join(', ')}`,
        });
      }
    }

    const finalCard =
      region.finalCardId === undefined ? undefined : cardsById.get(region.finalCardId);
    if (region.finalCardId !== undefined && !finalCard) {
      issues.push({
        where,
        message: `finalCardId merujuk kartu yang tidak ada: ${JSON.stringify(region.finalCardId)}`,
      });
    } else if (finalCard?.kind === 'monster') {
      const boss = monstersById.get(finalCard.monsterId);
      if (boss && boss.tier !== 'boss') {
        issues.push({
          where,
          message: `finalCardId harus merujuk monster ber-tier boss, tetapi ${JSON.stringify(boss.id)} ber-tier ${boss.tier}`,
        });
      }
    } else if (finalCard !== undefined && finalCard.kind !== 'event') {
      issues.push({
        where,
        message: `finalCardId harus kartu monster boss atau kartu event, tetapi ${JSON.stringify(finalCard.id)} berjenis ${finalCard.kind}`,
      });
    }

    // Alur cerita
    const beatIds = new Set<string>();
    (region.beats ?? []).forEach((beat, beatIndex) => {
      const path = `beats[${beatIndex}]`;
      if (typeof beat.id !== 'string' || !ID_PATTERN.test(beat.id)) {
        issues.push({ where, message: `${path}.id tidak sah: ${JSON.stringify(beat.id)}` });
      } else if (beatIds.has(beat.id)) {
        issues.push({ where, message: `${path}.id ganda: ${JSON.stringify(beat.id)}` });
      }
      beatIds.add(beat.id);
      const card = cardsById.get(beat.cardId);
      if (!card) {
        issues.push({
          where,
          message: `${path}.cardId merujuk kartu yang tidak ada: ${JSON.stringify(beat.cardId)}`,
        });
      } else if (tierOf(card) === 'boss') {
        issues.push({ where, message: `${path}.cardId tidak boleh kartu boss` });
      }
      if (beat.when !== undefined) {
        for (const flag of checkCondition(where, `${path}.when`, beat.when, actIds)) {
          flagReads.push({ where: `${where} ${path}`, flag });
        }
      }
    });
  });

  // Quest
  const regionsById = new Map(content.regions.map((region) => [region.id, region]));
  const questIds = new Set(content.quests.map((quest) => quest.id));
  // Kartu yang bisa muncul lewat wilayah sendiri. Kartu quest tidak boleh ada di sana,
  // supaya ceritanya (dan hadiahnya) hanya bisa didapat lewat quest itu.
  const regionCardIds = new Set(
    content.regions.flatMap((region) => [
      ...region.deck.map((entry) => entry.cardId),
      ...(region.beats ?? []).map((beat) => beat.cardId),
      ...(region.finalCardId === undefined ? [] : [region.finalCardId]),
    ]),
  );
  content.quests.forEach((quest, index) => {
    const where = at('quests', index, quest);
    const region = regionsById.get(quest.regionId);
    if (!region) {
      issues.push({
        where,
        message: `regionId merujuk wilayah yang tidak ada: ${JSON.stringify(quest.regionId)}`,
      });
    }
    checkRange(where, 'chance', quest.chance, CONTENT_LIMITS.questChance);
    for (const [field, cardId] of [
      ['startCardId', quest.startCardId],
      ['closingCardId', quest.closingCardId],
    ] as const) {
      if (cardId === undefined) continue;
      const card = cardsById.get(cardId);
      if (!card) {
        issues.push({
          where,
          message: `${field} merujuk kartu yang tidak ada: ${JSON.stringify(cardId)}`,
        });
      } else if (tierOf(card) === 'boss') {
        issues.push({ where, message: `${field} tidak boleh kartu boss` });
      }
      if (regionCardIds.has(cardId)) {
        issues.push({
          where,
          message: `${field} ${JSON.stringify(cardId)} juga muncul lewat wilayah (dek, beat, atau penutup); kartu quest hanya boleh muncul lewat quest-nya`,
        });
      }
    }
    if (quest.after !== undefined && (quest.after === quest.id || !questIds.has(quest.after))) {
      issues.push({
        where,
        message: `after merujuk quest yang tidak ada: ${JSON.stringify(quest.after)}`,
      });
    }
    if (quest.when !== undefined) {
      const acts = new Set((region?.acts ?? []).map((act) => act.id));
      for (const flag of checkCondition(where, 'when', quest.when, acts)) {
        flagReads.push({ where, flag });
      }
    }
  });

  // Flag yang dibaca tetapi tidak pernah dipasang naskah mana pun hampir pasti salah ketik.
  for (const { where, flag } of flagReads) {
    if (!flagsWritten.has(flag)) {
      issues.push({
        where,
        message: `flag ${JSON.stringify(flag)} dibaca tetapi tidak pernah dipasang naskah mana pun (set_flag atau tambah_flag)`,
      });
    }
  }

  return issues;
}

export function formatContentIssues(issues: readonly ContentIssue[]): string {
  return issues.map((issue) => `- ${issue.where}: ${issue.message}`).join('\n');
}

/** Lempar error berisi semua masalah kalau konten tidak sah. Dipanggil saat startup. */
export function assertValidContent(content: ContentDb): void {
  const issues = validateContent(content);
  if (issues.length > 0) {
    throw new Error(
      `Konten game tidak sah (${issues.length} masalah):\n${formatContentIssues(issues)}`,
    );
  }
}

/** Konten yang sudah diperiksa dan siap dicari berdasarkan id. */
export interface ContentIndex {
  readonly db: ContentDb;
  card(id: string): CardDef;
  monster(id: string): MonsterDef;
  item(id: string): ItemDef;
  material(id: string): MaterialDef;
  skill(id: string): SkillDef;
  status(id: string): StatusDef;
  region(id: string): RegionDef;
  perk(id: string): PerkDef;
  class(id: string): ClassDef;
  background(id: string): BackgroundDef;
  portraitPart(id: string): PortraitPartDef;
  story(id: string): StoryDef;
  ending(id: string): EndingDef;
  /**
   * Penjalan naskah cerita, disuntikkan dari luar karena core tidak boleh memakai paket.
   * `null` berarti game ini tidak bisa menjalankan kartu event (misalnya di test core).
   */
  readonly storyRunner: StoryRunner | null;
}

/**
 * Periksa konten lalu siapkan pencarian berdasarkan id. Melempar error kalau
 * konten tidak sah, jadi aturan game tidak pernah berjalan di atas data rusak.
 * Mencari id yang tidak ada juga melempar error (misalnya save lama yang
 * merujuk konten yang sudah dihapus).
 */
export function indexContent(db: ContentDb, storyRunner: StoryRunner | null = null): ContentIndex {
  assertValidContent(db);

  const lookup = <T extends DefBase>(kind: string, defs: readonly T[]) => {
    const byId = new Map(defs.map((def) => [def.id, def]));
    return (id: string): T => {
      const def = byId.get(id);
      if (!def) throw new Error(`Konten tidak ditemukan: ${kind} ${JSON.stringify(id)}`);
      return def;
    };
  };

  return {
    db,
    card: lookup('kartu', db.cards),
    monster: lookup('monster', db.monsters),
    item: lookup('item', db.items),
    material: lookup('bahan', db.materials),
    skill: lookup('skill', db.skills),
    status: lookup('status', db.statuses),
    region: lookup('wilayah', db.regions),
    perk: lookup('perk', db.perks),
    class: lookup('kelas', db.classes),
    background: lookup('latar belakang', db.backgrounds),
    portraitPart: lookup('bagian portrait', db.portraitParts),
    story: lookup('naskah', db.stories),
    ending: lookup('akhir cerita', db.endings),
    storyRunner,
  };
}
