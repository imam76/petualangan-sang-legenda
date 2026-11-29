import type { ItemDef } from '../core/content';

/** Item contoh. Daftar item sebenarnya masuk lewat #22. */
export const items: readonly ItemDef[] = [
  {
    id: 'ramuan_penyembuh',
    name: 'Ramuan Penyembuh',
    description: 'Pulihkan 8 HP.',
    kind: 'consumable',
    rarity: 'common',
    price: 10,
    use: [{ type: 'heal', amount: 8 }],
  },
  {
    id: 'dompet_bertuah',
    name: 'Dompet Bertuah',
    kind: 'accessory',
    rarity: 'common',
    price: 25,
    // Contoh item pasif: pulih 1 HP tiap hero mengambil kartu koin.
    rules: [{ on: 'cardTaken', cardKind: 'coin', effects: [{ type: 'heal', amount: 1 }] }],
  },
];
