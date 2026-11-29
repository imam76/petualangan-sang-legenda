import type { MonsterDef } from '../core/content';

/**
 * Monster contoh dengan pola yang sengaja berbeda-beda. Nama dan angka masih
 * sementara sampai konten wilayah 1 (#32, #33).
 * - Tikus Gua: acak berbobot; kadang menggigit dengan racun.
 * - Serigala Hutan: urutan tetap yang bisa dihafal (serang, serang, terkam), dan mengamuk di bawah separuh HP.
 * - Beruang Buas: bertahan dulu, membuat hero Rentan, lalu serangan berat.
 * - Penjaga Gerbang: boss dua fase; di fase kedua memanggil tikus.
 */
export const monsters: readonly MonsterDef[] = [
  {
    id: 'tikus_gua',
    name: 'Tikus Gua',
    tier: 'normal',
    maxHp: 10,
    attack: 3,
    xp: 3,
    coins: 2,
    patterns: [
      {
        weighted: [
          { intent: { kind: 'attack' }, weight: 3 },
          { intent: { kind: 'applyStatus', status: 'racun', potency: 1, duration: 2 }, weight: 1 },
        ],
      },
    ],
  },
  {
    id: 'serigala_hutan',
    name: 'Serigala Hutan',
    tier: 'normal',
    maxHp: 17,
    attack: 4,
    xp: 5,
    coins: 3,
    patterns: [
      { when: { hpBelowPercent: 50 }, sequence: [{ kind: 'attack', damage: 5 }] },
      {
        sequence: [{ kind: 'attack' }, { kind: 'attack' }, { kind: 'heavyAttack', damage: 10 }],
      },
    ],
  },
  {
    id: 'beruang_buas',
    name: 'Beruang Buas',
    tier: 'elite',
    maxHp: 28,
    attack: 6,
    xp: 12,
    coins: 8,
    drops: [{ itemId: 'ramuan_penyembuh', chance: 40 }],
    patterns: [
      {
        sequence: [
          { kind: 'defend', shield: 4 },
          // Hero bergerak lebih dulu dan durasinya berkurang di akhir gilirannya sendiri,
          // jadi durasi 3 berarti Rentan mengenai dua serangan musuh berikutnya.
          { kind: 'applyStatus', status: 'rentan', duration: 3 },
          { kind: 'heavyAttack', damage: 14 },
          { kind: 'attack' },
        ],
      },
    ],
  },
  {
    id: 'penjaga_gerbang',
    name: 'Penjaga Gerbang',
    tier: 'boss',
    maxHp: 44,
    attack: 8,
    xp: 30,
    coins: 20,
    drops: [{ itemId: 'ramuan_penyembuh', chance: 100 }],
    patterns: [
      {
        when: { hpBelowPercent: 50 },
        sequence: [
          { kind: 'summon', monsterId: 'tikus_gua' },
          { kind: 'attack', damage: 10 },
          { kind: 'heavyAttack', damage: 18 },
          { kind: 'attack', damage: 10 },
        ],
      },
      {
        sequence: [
          { kind: 'attack' },
          { kind: 'applyStatus', status: 'lemah', duration: 3 },
          { kind: 'defend', shield: 6 },
          { kind: 'heavyAttack', damage: 16 },
        ],
      },
    ],
  },
];
