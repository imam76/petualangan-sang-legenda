import { POTION_WINDOW } from './rules';

/**
 * Skema konten game. Kartu, monster, item, skill, dan wilayah adalah data di
 * `src/data`; file ini mendefinisikan bentuknya dan memeriksa isinya.
 *
 * Skema akan bertambah seiring fitur masuk: efek (#12), pola musuh (#15),
 * level monster (#20), dan seterusnya.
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

export interface MonsterDef extends DefBase {
  readonly tier: MonsterTier;
  readonly maxHp: number;
  /** Damage dasar monster. */
  readonly attack: number;
}

export type ItemKind = 'consumable' | 'weapon' | 'armor' | 'accessory';
export type ItemRarity = 'common' | 'rare' | 'legendary';

export interface ItemDef extends DefBase {
  readonly kind: ItemKind;
  readonly rarity: ItemRarity;
  /** Harga dasar di pedagang, dalam koin. */
  readonly price: number;
}

export type SkillTarget = 'self' | 'enemy' | 'all_enemies';

export interface SkillDef extends DefBase {
  /** Jumlah aksi yang dipakai dalam satu giliran. */
  readonly actionCost: number;
  /** Jumlah giliran sebelum skill bisa dipakai lagi; 0 berarti tanpa jeda. */
  readonly cooldown: number;
  readonly target: SkillTarget;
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
  readonly regions: readonly RegionDef[];
}

/** Batas wajar tiap angka (keduanya termasuk). Tujuannya menangkap salah ketik, bukan membatasi desain. */
export const CONTENT_LIMITS = {
  cardHeal: [1, 99],
  cardShield: [1, 99],
  cardCoins: [1, 999],
  monsterMaxHp: [1, 999],
  monsterAttack: [1, 99],
  itemPrice: [0, 9999],
  skillActionCost: [0, 2],
  skillCooldown: [0, 9],
  regionLength: [3, 99],
  deckWeight: [1, 1000],
} as const satisfies Record<string, readonly [number, number]>;

export interface ContentIssue {
  /** Letak entri bermasalah, misalnya `monsters[2] (id "tikus_gua")`. */
  readonly where: string;
  readonly message: string;
}

const ID_PATTERN = /^[a-z][a-z0-9_]*$/;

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
  checkBase('regions', content.regions);

  const monstersById = new Map(content.monsters.map((monster) => [monster.id, monster]));
  const cardsById = new Map(content.cards.map((card) => [card.id, card]));
  /** Tier elite atau boss dari kartu monster; `null` untuk kartu lain dan monster biasa. */
  const tierOf = (card: CardDef): 'elite' | 'boss' | null => {
    if (card.kind !== 'monster') return null;
    const tier = monstersById.get(card.monsterId)?.tier;
    return tier === 'elite' || tier === 'boss' ? tier : null;
  };

  content.monsters.forEach((monster, index) => {
    const where = at('monsters', index, monster);
    checkRange(where, 'maxHp', monster.maxHp, CONTENT_LIMITS.monsterMaxHp);
    checkRange(where, 'attack', monster.attack, CONTENT_LIMITS.monsterAttack);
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
    checkRange(at('items', index, item), 'price', item.price, CONTENT_LIMITS.itemPrice);
  });

  content.skills.forEach((skill, index) => {
    const where = at('skills', index, skill);
    checkRange(where, 'actionCost', skill.actionCost, CONTENT_LIMITS.skillActionCost);
    checkRange(where, 'cooldown', skill.cooldown, CONTENT_LIMITS.skillCooldown);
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
    region: lookup('wilayah', db.regions),
  };
}
