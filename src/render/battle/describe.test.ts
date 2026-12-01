import { describe, expect, test } from 'bun:test';
import {
  type Action,
  applyAction,
  createGame,
  type EnemyState,
  type GameEvent,
  type GameState,
  type Intent,
  intentDamage,
  legalActions,
} from '../../core';
import { heroStart } from '../../data';
import { loadGameContent } from '../../story';
import { describeEvent, describeIntent, skillAvailability } from './describe';
import { viewOf } from './view-model';

const content = loadGameContent();
// Battle diuji di Hutan Dalam, wilayah yang monsternya rapat.
const region = content.region('hutan_dalam');
const noStatuses = { statuses: [] };

const enemy = (intent: Intent, statuses: EnemyState['statuses'] = []) => ({ intent, statuses });

describe('describeIntent', () => {
  test('tiap jenis niat punya ikon, judul beserta angkanya, dan penjelasan', () => {
    expect(describeIntent(content, noStatuses, enemy({ kind: 'attack', damage: 4 }))).toMatchObject(
      {
        icon: 'attack',
        title: 'Serang 4',
        tone: 'danger',
      },
    );
    expect(
      describeIntent(content, noStatuses, enemy({ kind: 'heavyAttack', damage: 11 })),
    ).toMatchObject({
      icon: 'heavy',
      title: 'Serang berat 11',
    });
    expect(describeIntent(content, noStatuses, enemy({ kind: 'windup', damage: 8 }))).toMatchObject(
      {
        icon: 'windup',
        title: 'Ancang-ancang',
        detail: 'Berikutnya serang berat 8',
        tone: 'warn',
      },
    );
    expect(describeIntent(content, noStatuses, enemy({ kind: 'defend', shield: 4 }))).toMatchObject(
      {
        icon: 'defend',
        title: 'Bertahan +4',
      },
    );
    expect(
      describeIntent(
        content,
        noStatuses,
        enemy({ kind: 'applyStatus', status: 'racun', potency: 2, duration: 3 }),
      ),
    ).toMatchObject({
      icon: 'status',
      title: 'Racun 2 ke Anda',
      detail: expect.stringContaining('3 giliran'),
    });
    expect(
      describeIntent(content, noStatuses, enemy({ kind: 'summon', monsterId: 'tikus_gua' })),
    ).toMatchObject({ icon: 'summon', title: 'Memanggil Tikus Hutan' });
  });

  test('angka serangan memperhitungkan Lemah di musuh dan Rentan di hero, sama dengan intentDamage', () => {
    const weak = [{ id: 'lemah', potency: 1, duration: 2 }];
    const vulnerable = { statuses: [{ id: 'rentan', potency: 1, duration: 2 }] };
    const attack: Intent = { kind: 'attack', damage: 6 };

    expect(describeIntent(content, noStatuses, enemy(attack, weak)).title).toBe('Serang 3');
    expect(describeIntent(content, vulnerable, enemy(attack)).title).toBe('Serang 9');
    // Angka dasarnya disebut, supaya jelas kenapa angkanya berbeda dari yang tertulis di data.
    expect(describeIntent(content, vulnerable, enemy(attack)).detail).toContain(
      'dipengaruhi status',
    );
    for (const [hero, statuses] of [
      [noStatuses, []],
      [vulnerable, weak],
    ] as const) {
      const shown = intentDamage(content, hero, enemy(attack, statuses));
      expect(describeIntent(content, hero, enemy(attack, statuses)).title).toBe(`Serang ${shown}`);
    }
  });

  test('musuh yang pingsan ditandai tidak akan bergerak, apa pun niatnya', () => {
    const stunned = [{ id: 'pingsan', potency: 1, duration: 1 }];
    expect(
      describeIntent(content, noStatuses, enemy({ kind: 'attack', damage: 9 }, stunned)),
    ).toEqual({
      icon: 'stunned',
      title: 'Pingsan',
      detail: 'Melewatkan giliran berikutnya',
      tone: 'neutral',
    });
  });
});

describe('skillAvailability', () => {
  const [tebasan] = content.db.skills;
  if (!tebasan) throw new Error('konten tanpa skill');

  test('tersedia kalau tidak cooldown, aksi cukup, dan ada target', () => {
    expect(skillAvailability(tebasan, 0, 2, true)).toEqual({ available: true, reason: null });
  });

  test('alasan yang ditampilkan: cooldown didahulukan, lalu aksi, lalu target', () => {
    expect(skillAvailability(tebasan, 2, 2, true)).toEqual({
      available: false,
      reason: 'Cooldown 2',
    });
    expect(skillAvailability({ ...tebasan, actionCost: 2 }, 0, 1, true)).toEqual({
      available: false,
      reason: 'Butuh 2 aksi',
    });
    expect(skillAvailability(tebasan, 0, 2, false)).toEqual({
      available: false,
      reason: 'Tak ada target',
    });
    expect(skillAvailability({ ...tebasan, target: 'self' }, 0, 2, false).available).toBe(true);
  });
});

describe('describeEvent', () => {
  test('semua event dari ratusan battle nyata bisa ditulis tanpa error, dan yang penting punya teks', () => {
    const seen = new Set<string>();
    const described = new Set<string>();
    for (let i = 0; i < 120; i++) {
      let state: GameState = createGame(
        { seed: `log-${i}`, regionId: region.id, hero: heroStart },
        content,
      );
      for (let n = 0; state.phase !== 'ended' && n < 300; n++) {
        const legal = legalActions(state, content);
        const useful = legal.filter((a) => a.type !== 'endTurn' || n % 5 === 0);
        const action = (useful[(i * 17 + n) % useful.length] ?? legal[0]) as Action;
        const model = viewOf(state);
        const result = applyAction(state, action, content);
        if (!result.ok) throw new Error(result.error.message);
        const names = new Map(
          model?.enemies.map((e) => [e.slot, content.monster(e.monsterId).name]),
        );
        for (const event of result.events as readonly GameEvent[]) {
          if (event.type === 'enemyJoined')
            names.set(event.slot, content.monster(event.monsterId).name);
          const line = describeEvent(event, {
            content,
            nameOf: (slot) => names.get(slot) ?? `musuh ${slot}`,
          });
          seen.add(event.type);
          if (line) {
            described.add(event.type);
            expect(line.text.length).toBeGreaterThan(0);
            expect(line.text).not.toContain('undefined');
            expect(line.text).not.toContain('NaN');
          }
        }
        state = result.state;
      }
    }
    for (const type of [
      'enemyDamaged',
      'heroDamaged',
      'enemyDefeated',
      'enemyActed',
      'statusApplied',
      'skillUsed',
      'itemUsed',
      'coinsGained',
      'xpGained',
      'roundStarted',
      'enemyJoined',
      'battleEnded',
      'diceRolled',
    ]) {
      expect(seen.has(type)).toBe(true);
      expect(described.has(type)).toBe(true);
    }
  });

  test('kalimat untuk kejadian kunci', () => {
    const context = { content, nameOf: () => 'Serigala Hutan' };
    const text = (event: GameEvent) => describeEvent(event, context)?.text;
    expect(
      text({
        type: 'diceRolled',
        purpose: 'attack',
        dice: '1d6',
        rolls: [4],
        modifier: 2,
        total: 6,
      }),
    ).toBe('Dadu 1d6: 4 + 2 = 6');
    expect(text({ type: 'enemyDamaged', slot: 1, amount: 5, absorbed: 2, hp: 3, shield: 0 })).toBe(
      'Serigala Hutan kena 5 damage (2 diserap Perisai).',
    );
    expect(
      text({ type: 'heroDamaged', amount: 3, absorbed: 3, hp: 20, shield: 0, tempShield: 0 }),
    ).toBe('Serangan 3 tertahan Perisai.');
    expect(text({ type: 'turnSkipped', actor: { side: 'hero' } })).toBe(
      'Anda pingsan dan melewatkan giliran.',
    );
    expect(
      text({ type: 'statusResisted', target: { side: 'enemy', slot: 1 }, status: 'pingsan' }),
    ).toBe('Serigala Hutan kebal Pingsan untuk sementara.');
    expect(text({ type: 'itemDiscarded', itemId: 'ramuan_penyembuh' })).toContain('terbuang');
    // Pencabutan oleh efek tidak perlu dicatat; yang berakhir sendiri dicatat.
    expect(
      text({
        type: 'statusRemoved',
        target: { side: 'hero' },
        status: 'racun',
        reason: 'battleEnd',
      }),
    ).toBeUndefined();
    expect(
      text({ type: 'statusRemoved', target: { side: 'hero' }, status: 'racun', reason: 'expired' }),
    ).toBe('Racun pada Anda berakhir.');
  });
});
