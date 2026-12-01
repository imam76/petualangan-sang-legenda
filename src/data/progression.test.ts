import { describe, expect, test } from 'bun:test';
import { PORTRAIT_LAYERS, RELIC_LIMIT } from '../core';
import { contentDb, loadContent } from './index';

/** Isi konten progresi (M3): perk, item, kelas, latar belakang, dan portrait. */
const content = loadContent();
const { perks, items, backgrounds, portraitParts, progression, shop } = contentDb;

describe('perk (#20)', () => {
  test('minimal 12 perk, dan sebagian besar mengubah cara bermain, bukan sekadar menambah angka', () => {
    expect(perks.length).toBeGreaterThanOrEqual(12);
    const mechanic = perks.filter((perk) => perk.rules !== undefined);
    expect(mechanic.length / perks.length).toBeGreaterThan(0.5);
  });

  test('perk punya kelangkaan, dan ketiganya terwakili', () => {
    expect(new Set(perks.map((perk) => perk.rarity))).toEqual(
      new Set(['common', 'rare', 'legendary']),
    );
  });

  test('ada perk khusus kelas, dan hanya merujuk kelas yang ada', () => {
    const classPerks = perks.filter((perk) => perk.classId !== undefined);
    expect(classPerks.length).toBeGreaterThanOrEqual(2);
    for (const perk of classPerks)
      expect(() => content.class(perk.classId as string)).not.toThrow();
  });

  test('tiap perk umum yang tersedia cukup banyak untuk menawarkan tiga pilihan di semua level', () => {
    const forPetarung = perks.filter(
      (perk) => perk.classId === undefined || perk.classId === 'petarung',
    );
    const levels = progression.xpToLevel.length;
    // Hero mengambil satu perk per level, jadi pilihan harus bertahan sampai level tertinggi.
    expect(forPetarung.length - levels).toBeGreaterThanOrEqual(progression.perkChoices);
  });
});

describe('kurva level (#20)', () => {
  test('ambang XP naik tegas, dan jarak antar-level tidak pernah menyempit', () => {
    // Level maksimum sengaja belum ditetapkan (#67): yang dijaga bentuk kurvanya, bukan panjangnya.
    const { xpToLevel } = progression;
    for (let i = 1; i < xpToLevel.length; i++) {
      const gap = (xpToLevel[i] as number) - (xpToLevel[i - 1] as number);
      const previousGap = (xpToLevel[i - 1] as number) - (xpToLevel[i - 2] ?? 0);
      expect(gap).toBeGreaterThanOrEqual(previousGap);
    }
  });

  test('monster punya level yang naik bersama tingkatnya', () => {
    const level = (id: string) => content.monster(id).level;
    expect(level('tikus_gua')).toBeLessThan(level('serigala_hutan'));
    expect(level('serigala_hutan')).toBeLessThan(level('beruang_buas'));
    expect(level('beruang_buas')).toBeLessThan(level('penjaga_gerbang'));
  });

  test('ambang lewati cepat diatur di data dan bernilai 3 level', () => {
    expect(progression.quickWinLevelGap).toBe(3);
  });
});

describe('item (#22)', () => {
  test('minimal 15 item, termasuk 2 yang terkutuk', () => {
    expect(items.length).toBeGreaterThanOrEqual(15);
    expect(items.filter((item) => item.cursed === true).length).toBeGreaterThanOrEqual(2);
  });

  test('semua jenis item terwakili: habis pakai, jimat, dan perlengkapan tiap slot', () => {
    expect(new Set(items.map((item) => item.kind))).toEqual(
      new Set(['consumable', 'relic', 'weapon', 'shield', 'helmet', 'armor', 'boots', 'accessory']),
    );
  });

  test('ketiga kelangkaan terwakili, dan harga mengikuti kelangkaan', () => {
    const band = { common: [8, 30], rare: [35, 60], legendary: [100, 140] } as const;
    const sold = items.filter((item) => item.price > 0 && item.cursed !== true);
    for (const rarity of ['common', 'rare', 'legendary'] as const) {
      const ofRarity = sold.filter((item) => item.rarity === rarity);
      expect(ofRarity.length).toBeGreaterThan(0);
      for (const item of ofRarity) {
        expect(item.price).toBeGreaterThanOrEqual(band[rarity][0]);
        expect(item.price).toBeLessThanOrEqual(band[rarity][1]);
      }
    }
  });

  test('item terkutuk punya untung dan rugi: ada bonus atau aturan, dan ada kerugian di deskripsi', () => {
    for (const item of items.filter((candidate) => candidate.cursed === true)) {
      expect(item.rules !== undefined || item.bonuses !== undefined).toBe(true);
      expect(item.description?.toLowerCase()).toContain('terkutuk');
      expect(item.description).toContain('tetapi');
    }
  });

  test('senjata berbeda memberi dadu serang yang berbeda', () => {
    const dice = items.filter((item) => item.kind === 'weapon').map((item) => item.weaponDice);
    expect(new Set(dice).size).toBe(dice.length);
  });

  test('toko punya cukup barang untuk mengisi stok tanpa item terkutuk', () => {
    const forSale = items.filter((item) => item.cursed !== true && item.price > 0);
    expect(forSale.length).toBeGreaterThan(shop.stockSize * 2);
  });

  test('ada item yang menambah skill, dan skill-nya ada', () => {
    const granting = items.filter((item) => (item.grantsSkills ?? []).length > 0);
    expect(granting.length).toBeGreaterThan(0);
    for (const skillId of granting.flatMap((item) => item.grantsSkills ?? [])) {
      expect(() => content.skill(skillId)).not.toThrow();
    }
  });

  test('jimat yang cukup banyak untuk membuat slot terbatas bermakna', () => {
    expect(
      items.filter((item) => item.kind === 'relic' && item.cursed !== true).length,
    ).toBeGreaterThan(RELIC_LIMIT - 2);
  });
});

describe('kelas, latar belakang, dan portrait (#24, #25)', () => {
  test('kelas pertama: Petarung, dengan empat skill contoh dari #16 dan senjata awal', () => {
    const petarung = content.class('petarung');
    expect(petarung.skills).toEqual([
      'tebasan_kuat',
      'hantaman_perisai',
      'raungan_perang',
      'tusukan_berbisa',
    ]);
    expect(petarung.equipment.weapon).toBe('pedang_latih');
    expect(petarung.consumables).toEqual(['ramuan_penyembuh']);
  });

  test('minimal 4 latar belakang dengan bonus stat kecil', () => {
    expect(backgrounds.length).toBeGreaterThanOrEqual(4);
    for (const background of backgrounds) {
      const total = Object.values(background.bonuses).reduce((sum, value) => sum + value, 0);
      expect(total).toBeGreaterThan(0);
      expect(total).toBeLessThanOrEqual(2);
    }
  });

  test('minimal 3 pilihan untuk tiap lapis portrait', () => {
    for (const layer of PORTRAIT_LAYERS) {
      expect(portraitParts.filter((part) => part.layer === layer).length).toBeGreaterThanOrEqual(3);
    }
  });
});
