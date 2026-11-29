import { diceProblem } from './dice';
import {
  EFFECT_TARGETS,
  EFFECT_TYPES,
  type Effect,
  HERO_STAT_NAMES,
  type Rule,
  STAT_NAMES,
  TRIGGER_TYPES,
} from './effects';
import { POTION_WINDOW, WEAPON_DICE } from './rules';

/**
 * Skema konten game. Kartu, monster, item, skill, dan wilayah adalah data di
 * `src/data`; file ini mendefinisikan bentuknya dan memeriksa isinya.
 *
 * Skema akan bertambah seiring fitur masuk: level monster (#20), equipment
 * (#22), dan seterusnya.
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
  | (DefBase & { readonly kind: 'coin'; readonly coins: number });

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

export type ItemKind = 'consumable' | 'weapon' | 'armor' | 'accessory';
export type ItemRarity = 'common' | 'rare' | 'legendary';

export interface ItemDef extends DefBase {
  readonly kind: ItemKind;
  readonly rarity: ItemRarity;
  /** Harga dasar di pedagang, dalam koin. */
  readonly price: number;
  /** Keterangan singkat untuk tooltip. */
  readonly description?: string;
  /** Aturan pasif yang aktif selama hero memiliki item ini. */
  readonly rules?: readonly Rule[];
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
}

export interface RegionDef extends DefBase {
  /** Jumlah baris kartu sebelum boss. */
  readonly length: number;
  readonly deck: readonly DeckEntry[];
  /** Kartu penutup wilayah; harus kartu monster dengan tier `boss`. */
  readonly bossCardId: string;
}

export interface ContentDb {
  readonly cards: readonly CardDef[];
  readonly monsters: readonly MonsterDef[];
  readonly items: readonly ItemDef[];
  readonly skills: readonly SkillDef[];
  readonly statuses: readonly StatusDef[];
  readonly regions: readonly RegionDef[];
}

/** Batas wajar tiap angka (keduanya termasuk). Tujuannya menangkap salah ketik, bukan membatasi desain. */
export const CONTENT_LIMITS = {
  cardHeal: [1, 99],
  cardShield: [1, 99],
  cardCoins: [1, 999],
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
  checkBase('skills', content.skills);
  checkBase('statuses', content.statuses);
  checkBase('regions', content.regions);

  const statusIds = new Set(content.statuses.map((status) => status.id));
  const itemIds = new Set(content.items.map((item) => item.id));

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
    }
  });

  content.items.forEach((item, index) => {
    const where = at('items', index, item);
    checkRange(where, 'price', item.price, CONTENT_LIMITS.itemPrice);
    if (item.rules !== undefined) checkRules(where, item.rules, false);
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
  });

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
          message: `deck[${entryIndex}].cardId tidak boleh kartu boss (${JSON.stringify(card.id)}); boss hanya lewat bossCardId`,
        });
      }
      checkRange(where, `deck[${entryIndex}].weight`, entry.weight, CONTENT_LIMITS.deckWeight);
      if (entry.fromRow !== undefined) {
        checkRange(where, `deck[${entryIndex}].fromRow`, entry.fromRow, [
          0,
          Math.max(0, region.length - 1),
        ]);
      }
    });

    // Generator baris (deck.ts) butuh dua jaminan ini supaya aturan keadilan selalu bisa dipenuhi.
    if (region.deck.length > 0) {
      const known = region.deck.flatMap((entry) => {
        const card = cardsById.get(entry.cardId);
        return card ? [{ card, fromRow: entry.fromRow ?? 0 }] : [];
      });
      if (!known.some(({ card, fromRow }) => fromRow === 0 && tierOf(card) === null)) {
        issues.push({
          where,
          message:
            'deck harus memuat minimal satu kartu selain elite dan boss yang boleh muncul sejak baris 0',
        });
      }
      if (!known.some(({ card, fromRow }) => card.kind === 'potion' && fromRow < POTION_WINDOW)) {
        issues.push({
          where,
          message: `deck harus memuat kartu potion yang boleh muncul sebelum baris ${POTION_WINDOW} (aturan: potion tiap ${POTION_WINDOW} baris)`,
        });
      }
    }

    const bossCard = cardsById.get(region.bossCardId);
    if (!bossCard) {
      issues.push({
        where,
        message: `bossCardId merujuk kartu yang tidak ada: ${JSON.stringify(region.bossCardId)}`,
      });
    } else if (bossCard.kind !== 'monster') {
      issues.push({
        where,
        message: `bossCardId harus kartu monster, tetapi ${JSON.stringify(bossCard.id)} berjenis ${bossCard.kind}`,
      });
    } else {
      const boss = monstersById.get(bossCard.monsterId);
      if (boss && boss.tier !== 'boss') {
        issues.push({
          where,
          message: `bossCardId harus merujuk monster ber-tier boss, tetapi ${JSON.stringify(boss.id)} ber-tier ${boss.tier}`,
        });
      }
    }
  });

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
  skill(id: string): SkillDef;
  status(id: string): StatusDef;
  region(id: string): RegionDef;
}

/**
 * Periksa konten lalu siapkan pencarian berdasarkan id. Melempar error kalau
 * konten tidak sah, jadi aturan game tidak pernah berjalan di atas data rusak.
 * Mencari id yang tidak ada juga melempar error (misalnya save lama yang
 * merujuk konten yang sudah dihapus).
 */
export function indexContent(db: ContentDb): ContentIndex {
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
    skill: lookup('skill', db.skills),
    status: lookup('status', db.statuses),
    region: lookup('wilayah', db.regions),
  };
}
