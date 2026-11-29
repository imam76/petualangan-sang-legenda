import type { StatusDef } from '../core/content';

/**
 * Lima status awal, mengikuti tabel di docs/gdd.md. Durasi dihitung dalam
 * giliran pemiliknya dan berkurang 1 di akhir giliran itu.
 */
export const statuses: readonly StatusDef[] = [
  {
    id: 'racun',
    name: 'Racun',
    description: 'Kena damage sebesar potensinya tiap akhir giliran, menembus Perisai.',
    defaultDuration: 3,
    // Racun yang dipasang lagi bertambah kuat dan bertahan selama durasi terpanjang.
    stacking: { potency: 'add', duration: 'max' },
    rules: [
      {
        on: 'turnEnd',
        effects: [{ type: 'damage', amount: { perPotency: 1 }, pierceShield: true }],
      },
    ],
  },
  {
    id: 'pingsan',
    name: 'Pingsan',
    description: 'Melewatkan giliran berikutnya.',
    defaultDuration: 1,
    stacking: { potency: 'keep', duration: 'keep' },
    skipsTurn: true,
    // Sesudah satu giliran terlewat, pemilik kebal Pingsan selama satu giliran: tidak bisa dikunci terus.
    followedBy: { status: 'tegar', duration: 1 },
    rules: [],
  },
  {
    id: 'tegar',
    name: 'Tegar',
    description: 'Baru pulih dari Pingsan; kebal Pingsan sampai akhir giliran ini.',
    defaultDuration: 1,
    stacking: { potency: 'keep', duration: 'keep' },
    immuneTo: ['pingsan'],
    rules: [],
  },
  {
    id: 'lemah',
    name: 'Lemah',
    description: 'Damage serangan berkurang setengah (perubahannya dibulatkan ke atas).',
    defaultDuration: 2,
    stacking: { potency: 'keep', duration: 'add' },
    outgoingDamage: -0.5,
    rules: [],
  },
  {
    id: 'rentan',
    name: 'Rentan',
    description:
      'Damage serangan yang diterima bertambah setengah (perubahannya dibulatkan ke atas).',
    defaultDuration: 2,
    stacking: { potency: 'keep', duration: 'add' },
    incomingDamage: 0.5,
    rules: [],
  },
];
