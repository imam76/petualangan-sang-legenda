import { describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { GameEvent } from '../../core';
import { fixture } from '../../core/test-fixtures';
import { contentDb } from '../../data';
import { MATERIAL_ICONS, OBJECT_ICON_DIR } from '../theme';
import { describeCard, describeStep } from './describe';

const PUBLIC_DIR = join(import.meta.dir, '../../../public');

describe('describeCard', () => {
  test('tiap jenis kartu punya tulisan jenis dan arti angkanya sendiri', () => {
    const texts = ['m_tikus', 'm_beruang', 'm_raja', 'ramuan', 'perisai', 'koin', 'kayu'].map(
      (id) => describeCard(fixture.card(id), fixture),
    );
    expect(texts).toEqual([
      { look: 'monster', kindLabel: 'MONSTER', name: 'Tikus', value: 'Serang 2' },
      { look: 'elite', kindLabel: 'ELITE', name: 'Beruang', value: 'Serang 7' },
      { look: 'boss', kindLabel: 'BOSS', name: 'Raja', value: 'Serang 9' },
      { look: 'potion', kindLabel: 'RAMUAN', name: 'Ramuan', value: '+5 HP' },
      { look: 'shield', kindLabel: 'PERISAI', name: 'Perisai', value: '+3 Perisai' },
      { look: 'coin', kindLabel: 'KOIN', name: 'Koin', value: '+4 Koin' },
      { look: 'material', kindLabel: 'BAHAN', name: 'Kayu', value: '+3 Kayu' },
    ]);
    // Jenis kartu tidak hanya dibedakan warna: tulisan jenisnya unik.
    expect(new Set(texts.map((text) => text.kindLabel)).size).toBe(texts.length);
  });
});

test('tiap bahan di data punya ikon, dan berkas ikonnya ada (#69)', () => {
  for (const material of contentDb.materials) {
    const file = MATERIAL_ICONS[material.id];
    expect(file, material.id).toBeDefined();
    expect(existsSync(join(PUBLIC_DIR, OBJECT_ICON_DIR, `${file}.png`)), material.id).toBe(true);
  }
});

describe('describeStep', () => {
  const picked = (cardId: string): GameEvent => ({ type: 'cardPicked', column: 1, cardId });

  test('serangan saat lewat mendahului akibat kartunya, dan angka kartunya tetap milik kartu itu', () => {
    const passing: GameEvent[] = [
      picked('koin'),
      { type: 'passingAttack', column: 0, monsterId: 'serigala' },
      { type: 'heroDamaged', amount: 4, absorbed: 1, hp: 27, shield: 0, tempShield: 0 },
    ];
    expect(
      describeStep([...passing, { type: 'coinsGained', amount: 4, coins: 4 }], fixture),
    ).toEqual({
      log: 'Serigala menyerang saat kamu lewat: 4 damage (1 diserap Perisai). Koin: dapat 4 koin.',
      popup: '+4 Koin',
      tone: 'good',
      logTone: 'bad',
    });
    expect(describeStep([...passing, { type: 'runEnded', outcome: 'lost' }], fixture)).toEqual({
      log: 'Serigala menyerang saat kamu lewat: 4 damage (1 diserap Perisai). Hero tumbang.',
      popup: '',
      tone: 'bad',
    });
  });

  test('monster: damage ke HP', () => {
    expect(
      describeStep(
        [
          picked('m_serigala'),
          { type: 'heroDamaged', amount: 4, absorbed: 0, hp: 16, shield: 0, tempShield: 0 },
        ],
        fixture,
      ),
    ).toEqual({ log: 'Serigala menyerang: 4 damage.', popup: '-4 HP', tone: 'bad' });
  });

  test('monster: sebagian atau seluruh damage diserap Perisai', () => {
    expect(
      describeStep(
        [
          picked('m_serigala'),
          { type: 'heroDamaged', amount: 4, absorbed: 1, hp: 17, shield: 0, tempShield: 0 },
        ],
        fixture,
      ),
    ).toEqual({
      log: 'Serigala menyerang: 4 damage (1 diserap Perisai).',
      popup: '-3 HP',
      tone: 'bad',
    });
    expect(
      describeStep(
        [
          picked('m_serigala'),
          { type: 'heroDamaged', amount: 4, absorbed: 4, hp: 20, shield: 2, tempShield: 0 },
        ],
        fixture,
      ),
    ).toEqual({
      log: 'Serigala menyerang: 4 damage (4 diserap Perisai).',
      popup: 'Tertahan',
      tone: 'neutral',
    });
  });

  test('monster: hero tumbang', () => {
    expect(
      describeStep(
        [
          picked('m_raja'),
          { type: 'heroDamaged', amount: 9, absorbed: 0, hp: 0, shield: 0, tempShield: 0 },
          { type: 'runEnded', outcome: 'lost' },
        ],
        fixture,
      )?.log,
    ).toBe('Raja menyerang: 9 damage. Hero tumbang.');
  });

  test('potion, perisai, dan koin', () => {
    expect(
      describeStep([picked('ramuan'), { type: 'heroHealed', amount: 5, hp: 15 }], fixture),
    ).toEqual({ log: 'Ramuan: pulih 5 HP.', popup: '+5 HP', tone: 'good' });
    expect(
      describeStep([picked('ramuan'), { type: 'heroHealed', amount: 0, hp: 30 }], fixture),
    ).toEqual({ log: 'Ramuan: HP sudah penuh.', popup: 'HP penuh', tone: 'neutral' });
    expect(
      describeStep([picked('perisai'), { type: 'shieldGained', amount: 3, shield: 5 }], fixture),
    ).toEqual({ log: 'Perisai: Perisai bertambah 3.', popup: '+3 Perisai', tone: 'good' });
    expect(
      describeStep([picked('koin'), { type: 'coinsGained', amount: 4, coins: 11 }], fixture),
    ).toEqual({ log: 'Koin: dapat 4 koin.', popup: '+4 Koin', tone: 'good' });
  });

  test('langkah tanpa kartu tidak menghasilkan umpan balik', () => {
    expect(describeStep([{ type: 'heroMoved', column: 1 }], fixture)).toBeNull();
  });
});
