import type { SkillDef } from '../core/content';

/**
 * Skill. Empat yang pertama milik kelas Petarung (#24): tiap skill memamerkan
 * satu status, dan Akal memperkuat skill yang bersifat siasat. Percikan Api
 * hanya datang dari item (Gulungan Kuno).
 */
export const skills: readonly SkillDef[] = [
  {
    id: 'tebasan_kuat',
    name: 'Tebasan Kuat',
    description: 'Tebasan 2d6 ditambah Kekuatan ke satu musuh.',
    actionCost: 1,
    cooldown: 2,
    target: 'enemy',
    effects: [
      {
        type: 'damage',
        target: 'foe',
        amount: { dice: '2d6', stat: 'strength' },
        attack: true,
      },
    ],
  },
  {
    id: 'hantaman_perisai',
    name: 'Hantaman Perisai',
    description: 'Hantam satu musuh (1d4 + Kekuatan) dan buat ia Pingsan: gilirannya terlewat.',
    actionCost: 1,
    cooldown: 3,
    target: 'enemy',
    effects: [
      { type: 'damage', target: 'foe', amount: { dice: '1d4', stat: 'strength' }, attack: true },
      { type: 'applyStatus', target: 'foe', status: 'pingsan' },
    ],
  },
  {
    id: 'raungan_perang',
    name: 'Raungan Perang',
    description: 'Semua musuh Lemah selama 2 giliran: damage serangan mereka berkurang setengah.',
    actionCost: 1,
    cooldown: 3,
    target: 'all_enemies',
    effects: [{ type: 'applyStatus', target: 'allFoes', status: 'lemah', duration: 2 }],
  },
  {
    id: 'tusukan_berbisa',
    name: 'Tusukan Berbisa',
    description:
      'Tusuk satu musuh (1d4 + Akal) dan racuni: 2 damage tiap giliran selama 3 giliran.',
    actionCost: 1,
    cooldown: 2,
    target: 'enemy',
    effects: [
      { type: 'damage', target: 'foe', amount: { dice: '1d4', stat: 'wit' }, attack: true },
      { type: 'applyStatus', target: 'foe', status: 'racun', potency: 2, duration: 3 },
    ],
  },
  {
    id: 'percikan_api',
    name: 'Percikan Api',
    description: 'Percikan api (1d4 + Akal) mengenai semua musuh. Datang dari Gulungan Kuno.',
    actionCost: 1,
    cooldown: 3,
    target: 'all_enemies',
    effects: [
      { type: 'damage', target: 'allFoes', amount: { dice: '1d4', stat: 'wit' }, attack: true },
    ],
  },
];
