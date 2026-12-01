import { describe, expect, test } from 'bun:test';
import { addCoins, grantItem, type MutableState, spendCoins } from './combat';
import type { ItemDef, PerkDef } from './content';
import { createGame } from './engine';
import { consumeCarried } from './inventory';
import { heroAfterRun, newHeroProfile, settleProfile } from './profile';
import { parseSave, serializeSave } from './save';
import type { GameState, ProfileHero } from './state';
import { makeContent, mon, play, tweak } from './test-kit';

/** Hero yang dibawa terus dari run ke run, dan aturan kalah (#67). */

const pedang: ItemDef = {
  id: 'pedang',
  name: 'Pedang',
  kind: 'weapon',
  rarity: 'common',
  price: 20,
  weaponDice: '1d8',
};
const kuat: PerkDef = {
  id: 'p_kuat',
  name: 'Kuat',
  description: 'Kekuatan +1.',
  rarity: 'common',
  bonuses: { strength: 1 },
};
const content = makeContent({
  monsters: [mon('alot', { maxHp: 60 })],
  items: [pedang],
  perks: [kuat],
});

const depart = (hero: ProfileHero, seed = 'berangkat') =>
  createGame({ seed, regionId: 'hutan', profile: hero }, content);

/** Akhiri run dengan `outcome`, sesudah `change` dijalankan pada state-nya. */
const finish = (
  state: GameState,
  outcome: 'won' | 'lost',
  change: (draft: MutableState) => void = () => {},
) =>
  tweak(state, (draft) => {
    change(draft);
    draft.battle = null;
    draft.phase = 'ended';
    draft.outcome = outcome;
  });

describe('gudang (#69)', () => {
  const withMaterials = (outcome: 'won' | 'lost') =>
    finish(depart(newHeroProfile({}, content)), outcome, (draft) => {
      draft.hero.materials = { kayu: 3, ranting: 1 };
    });
  const stored = { endings: [], quests: [], storage: { materials: { kayu: 2 } } };

  test('pulang: bahan run masuk gudang, menumpuk dengan isinya; run berikutnya berangkat tanpa bahan', () => {
    const profile = settleProfile(stored, withMaterials('won'));
    expect(profile.storage.materials).toEqual({ kayu: 5, ranting: 1 });
    expect(depart(profile.hero).hero.materials).toEqual({});
  });

  test('kalah: bahan run dibuang dan gudang tidak berubah', () => {
    expect(settleProfile(stored, withMaterials('lost')).storage.materials).toEqual({ kayu: 2 });
  });
});

describe('profil hero (#67)', () => {
  test('pulang: level, perk, koin, dan barang ikut ke run berikutnya, yang berangkat dengan HP penuh', () => {
    const home = finish(depart(newHeroProfile({}, content)), 'won', (draft) => {
      Object.assign(draft.hero, { level: 3, xp: 25, perks: ['p_kuat'], coins: 25, maxHp: 40 });
      draft.hero.equipment.weapon = 'pedang';
      draft.hero.hp = 7;
      draft.hero.shield = 4;
    });
    const next = depart(settleProfile(null, home).hero).hero;
    expect(next).toMatchObject({ level: 3, perks: ['p_kuat'], coins: 25, hp: 40, shield: 0 });
    expect(next.equipment.weapon).toBe('pedang');
  });

  test('kalah: hero kembali seperti saat berangkat, tetapi yang terpakai dan yang dibelanjakan tetap hilang', () => {
    const departing = {
      ...newHeroProfile({ consumables: ['ramuan_botol', 'ramuan_botol'] }, content),
      level: 3,
      coins: 50,
    };
    const begun = tweak(depart(departing), (draft) => {
      draft.board.rows[0] = ['koin', 'm_alot', 'koin'];
    });
    // Satu Ramuan bawaan dipakai di battle.
    const fought = play(
      begun,
      content,
      { type: 'pickCard', column: 1 },
      { type: 'useItem', itemId: 'ramuan_botol' },
    ).state;
    // Sisa run: naik level, mendapat 30 koin, membelanjakan 40 untuk pedang, lalu tumbang.
    const rest = (draft: MutableState) => {
      Object.assign(draft.hero, { level: 4, perks: ['p_kuat'] });
      addCoins(draft, 30, []);
      spendCoins(draft, 40, []);
      grantItem(draft, content, 'pedang', []);
    };
    const after = heroAfterRun(finish(fought, 'lost', rest));
    expect(after).toMatchObject({ level: 3, perks: [], coins: 10, consumables: ['ramuan_botol'] });
    expect(after.equipment.weapon).toBeNull();

    // Menutup tab di tengah run lalu melanjutkannya memberi hasil yang sama.
    const reloaded = parseSave(serializeSave(fought), content);
    if (!reloaded.ok) throw new Error(reloaded.message);
    expect(heroAfterRun(finish(reloaded.state, 'lost', rest))).toEqual(after);
  });

  test('barang yang didapat di run ini terpakai lebih dulu daripada bawaan dari desa', () => {
    const start = depart(newHeroProfile({ consumables: ['ramuan_botol'] }, content));
    const keptAfter = (change: (draft: MutableState) => void) =>
      heroAfterRun(finish(start, 'lost', change)).consumables;
    // Menemukan Ramuan lalu memakai satu: yang terpakai temuan tadi, jadi bawaan tetap ada.
    expect(
      keptAfter((draft) => {
        grantItem(draft, content, 'ramuan_botol', []);
        consumeCarried(draft, 'ramuan_botol');
      }),
    ).toEqual(['ramuan_botol']);
    // Memakai bawaan lalu membeli gantinya: bawaan sudah terpakai, dan yang dibeli ikut hilang.
    expect(
      keptAfter((draft) => {
        consumeCarried(draft, 'ramuan_botol');
        grantItem(draft, content, 'ramuan_botol', []);
      }),
    ).toEqual([]);
  });

  test('poin perk yang belum dipilih di run sebelumnya langsung ditawarkan saat berangkat', () => {
    const departing = { ...newHeroProfile({}, content), level: 2, perkPoints: 1 };
    expect(depart(departing).perkOffer).toEqual(['p_kuat']);
  });
});
