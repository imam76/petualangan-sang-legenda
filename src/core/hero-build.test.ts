import { describe, expect, test } from 'bun:test';
import type { ClassDef } from './content';
import { applyAction, createGame } from './engine';
import { type Action, legalActions } from './index';
import { cleanHeroName } from './profile';
import { HERO_NAME_MAX_LENGTH } from './rules';
import type { GameState, Portrait } from './state';
import { makeContent, mon, mustApply } from './test-kit';

/**
 * Kerangka kelas (#24), latar belakang, dan portrait (#25). Kelas kedua di sini
 * sengaja hanya data: menambahnya tidak boleh menuntut perubahan kode.
 */

const skill = (id: string, target: 'enemy' | 'self' = 'enemy') => ({
  id,
  name: id,
  description: `Skill ${id}.`,
  actionCost: 1,
  cooldown: 1,
  target,
  effects:
    target === 'enemy'
      ? [{ type: 'damage' as const, target: 'foe' as const, amount: 3, attack: true }]
      : [{ type: 'gainTempShield' as const, amount: 2 }],
});

const SKILLS = ['a1', 'a2', 'a3', 'a4', 'b1', 'b2', 'b3', 'b4'].map((id) => skill(id));

const PETARUNG: ClassDef = {
  id: 'petarung_uji',
  name: 'Petarung Uji',
  description: 'Kelas pertama.',
  maxHp: 34,
  stats: { strength: 3, agility: 1 },
  equipment: { weapon: 'pedang_uji', armor: 'baju_uji' },
  consumables: ['ramuan_uji'],
  skills: ['a1', 'a2', 'a3', 'a4'],
};

/** Kelas kedua, kasar, dan hanya data. */
const PEMANAH: ClassDef = {
  id: 'pemanah_uji',
  name: 'Pemanah Uji',
  description: 'Kelas kedua: tanpa satu baris kode baru.',
  maxHp: 24,
  stats: { agility: 3, wit: 2 },
  equipment: {},
  skills: ['b1', 'b2', 'b3', 'b4'],
};

const content = makeContent({
  monsters: [mon('lemah', { maxHp: 3, attack: 1, xp: 2, coins: 1 })],
  skills: SKILLS,
  items: [
    {
      id: 'pedang_uji',
      name: 'Pedang Uji',
      kind: 'weapon',
      rarity: 'common',
      price: 0,
      weaponDice: '1d10',
    },
    { id: 'baju_uji', name: 'Baju Uji', kind: 'armor', rarity: 'common', price: 0 },
    {
      id: 'ramuan_uji',
      name: 'Ramuan Uji',
      kind: 'consumable',
      rarity: 'common',
      price: 1,
      use: [{ type: 'heal', amount: 4 }],
    },
  ],
  classes: [PETARUNG, PEMANAH],
  backgrounds: [
    { id: 'pemburu_uji', name: 'Pemburu Uji', description: 'Lincah.', bonuses: { agility: 1 } },
    {
      id: 'beban_uji',
      name: 'Beban Uji',
      description: 'Untung dan rugi.',
      bonuses: { strength: 2, wit: -5 },
    },
  ],
});
const PORTRAIT: Portrait = {
  skin: 'kulit_uji',
  face: 'wajah_uji',
  outfit: 'baju_uji',
  hair: 'rambut_uji',
  accessory: 'hiasan_uji',
};

const create = (hero: Parameters<typeof createGame>[0]['hero'], regionId = 'hutan') =>
  createGame({ seed: 'bangun', regionId, hero }, content);

describe('kelas menentukan bekal awal (#24)', () => {
  test('stat, HP, equipment, inventory, dan skill berasal dari kelas', () => {
    const { hero } = create({ classId: 'petarung_uji' });
    expect(hero.classId).toBe('petarung_uji');
    expect(hero.maxHp).toBe(34);
    expect(hero.hp).toBe(34);
    // Stat yang tidak ditulis kelas bernilai 0.
    expect(hero.stats).toEqual({ strength: 3, agility: 1, wit: 0, charisma: 0 });
    expect(hero.equipment).toEqual({ weapon: 'pedang_uji', armor: 'baju_uji', accessory: null });
    expect(hero.consumables).toEqual(['ramuan_uji']);
    expect(hero.skills).toEqual(['a1', 'a2', 'a3', 'a4']);
    expect(hero.level).toBe(1);
    expect(hero.perks).toEqual([]);
  });

  test('hero tanpa kelas tetap memakai stat dasar dan tangan kosong', () => {
    const { hero } = create(undefined);
    expect(hero.classId).toBeNull();
    expect(hero.stats).toEqual({ strength: 2, agility: 1, wit: 1, charisma: 1 });
    expect(hero.equipment).toEqual({ weapon: null, armor: null, accessory: null });
    expect(hero.skills).toEqual([]);
  });

  test('isian bekal menimpa kelas', () => {
    const { hero } = create({
      classId: 'petarung_uji',
      maxHp: 50,
      stats: { strength: 0 },
      skills: ['a1'],
      equipment: { weapon: undefined },
    });
    expect(hero.maxHp).toBe(50);
    expect(hero.stats.strength).toBe(0);
    expect(hero.stats.agility).toBe(1);
    expect(hero.skills).toEqual(['a1']);
  });

  test('kelas yang tidak ada ditolak dengan pesan yang menunjuk id-nya', () => {
    expect(() => create({ classId: 'tidak_ada' })).toThrow('tidak_ada');
  });

  test('equipment awal harus cocok dengan slotnya', () => {
    expect(() => create({ equipment: { armor: 'pedang_uji' } })).toThrow('bukan item armor');
  });

  test('run penuh bisa dimainkan dari awal sampai selesai dengan kelas pertama', () => {
    const state = autoplay(create({ classId: 'petarung_uji' }, 'padang'));
    expect(state).toMatchObject({ phase: 'ended', outcome: 'won' });
    // Senjata kelas dipakai: dadu serang 1d10.
    expect(state.hero.equipment.weapon).toBe('pedang_uji');
  });

  test('senjata kelas menentukan dadu serang di battle pertama', () => {
    const base = create({ classId: 'petarung_uji' });
    const state: GameState = {
      ...base,
      board: { ...base.board, rows: [['koin', 'm_lemah', 'koin'], ...base.board.rows.slice(1)] },
    };
    const battle = mustApply(state, { type: 'pickCard', column: 1 }, content).state;
    const attack = mustApply(battle, { type: 'attack', target: 1 }, content);
    expect(attack.events.find((event) => event.type === 'diceRolled')).toMatchObject({
      dice: '1d10',
    });
  });
});

describe('menambah kelas kedua hanya dengan data (#24)', () => {
  test('kelas kedua langsung bisa dimainkan tanpa perubahan kode', () => {
    const state = create({ classId: 'pemanah_uji' }, 'padang');
    expect(state.hero).toMatchObject({ classId: 'pemanah_uji', maxHp: 24 });
    expect(state.hero.skills).toEqual(['b1', 'b2', 'b3', 'b4']);
    const done = autoplay(state);
    expect(done).toMatchObject({ phase: 'ended', outcome: 'won' });
  });

  test('keduanya berbeda: stat, HP, dan skill tidak tercampur', () => {
    const a = create({ classId: 'petarung_uji' }).hero;
    const b = create({ classId: 'pemanah_uji' }).hero;
    expect(a.stats).not.toEqual(b.stats);
    expect(a.skills).not.toEqual(b.skills);
    expect(a.maxHp).not.toBe(b.maxHp);
  });
});

describe('latar belakang (#25)', () => {
  test('bonus latar belakang ditambahkan ke stat awal', () => {
    const { hero } = create({ classId: 'petarung_uji', backgroundId: 'pemburu_uji' });
    expect(hero.backgroundId).toBe('pemburu_uji');
    expect(hero.stats).toMatchObject({ strength: 3, agility: 2 });
  });

  test('bonus negatif tidak membuat stat di bawah 0', () => {
    const { hero } = create({ classId: 'pemanah_uji', backgroundId: 'beban_uji' });
    // Pemanah punya Akal 2; bonus -5 menahannya di 0. Kekuatan 0 + 2 = 2.
    expect(hero.stats).toMatchObject({ strength: 2, wit: 0 });
  });

  test('latar belakang yang tidak ada ditolak', () => {
    expect(() => create({ backgroundId: 'tidak_ada' })).toThrow('tidak_ada');
  });

  test('hero hasil kustomisasi tersimpan di state run, dan ikut serta lewat JSON', () => {
    const state = create({
      name: 'Rangga',
      classId: 'petarung_uji',
      backgroundId: 'pemburu_uji',
      portrait: PORTRAIT,
    });
    const restored = JSON.parse(JSON.stringify(state)) as GameState;
    expect(restored.hero).toMatchObject({
      name: 'Rangga',
      classId: 'petarung_uji',
      backgroundId: 'pemburu_uji',
      portrait: PORTRAIT,
    });
  });
});

describe('portrait berlapis dan nama (#25)', () => {
  test('portrait yang lengkap disimpan per lapis', () => {
    expect(create({ portrait: PORTRAIT }).hero.portrait).toEqual(PORTRAIT);
  });

  test('pilihan yang tidak ada atau salah lapis ditolak', () => {
    expect(() => create({ portrait: { ...PORTRAIT, hair: 'tidak_ada' } })).toThrow('tidak_ada');
    expect(() => create({ portrait: { ...PORTRAIT, hair: 'kulit_uji' } })).toThrow('hair');
    expect(() => create({ portrait: { ...PORTRAIT, face: undefined as never } })).toThrow('face');
  });

  test('tanpa portrait, state menyimpan null', () => {
    expect(create({}).hero.portrait).toBeNull();
  });

  test('nama dirapikan: spasi ganda dan tepi dibuang, dipotong, dan tidak pernah kosong', () => {
    expect(cleanHeroName('  Rangga   Sakti ')).toBe('Rangga Sakti');
    expect(cleanHeroName('')).toBe('Hero');
    expect(cleanHeroName('    ')).toBe('Hero');
    expect(cleanHeroName(undefined)).toBe('Hero');
    const long = cleanHeroName('A'.repeat(100));
    expect(long).toHaveLength(HERO_NAME_MAX_LENGTH);
    expect(create({ name: '  Sari  ' }).hero.name).toBe('Sari');
  });
});

/** Pemain otomatis paling sederhana: serang, pilih perk pertama, tinggalkan toko, ambil kartu pertama. */
function autoplay(initial: GameState): GameState {
  let state = initial;
  for (let step = 0; step < 400 && state.phase !== 'ended'; step++) {
    const legal = legalActions(state, content);
    const pick: Action | undefined =
      legal.find((action) => action.type === 'choosePerk') ??
      legal.find((action) => action.type === 'attack') ??
      legal.find((action) => action.type === 'leaveShop') ??
      legal.find((action) => action.type === 'pickCard') ??
      legal[0];
    if (!pick) throw new Error('Tidak ada action sah');
    const result = applyAction(state, pick, content);
    if (!result.ok) throw new Error(result.error.message);
    state = result.state;
  }
  return state;
}
