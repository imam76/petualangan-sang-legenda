import type { MonsterDef } from '../core/content';

/** Monster contoh. Nama dan angka masih sementara sampai konten wilayah 1 (#32). */
export const monsters: readonly MonsterDef[] = [
  { id: 'tikus_gua', name: 'Tikus Gua', tier: 'normal', maxHp: 6, attack: 2 },
  { id: 'serigala_hutan', name: 'Serigala Hutan', tier: 'normal', maxHp: 10, attack: 3 },
  { id: 'penjaga_gerbang', name: 'Penjaga Gerbang', tier: 'boss', maxHp: 30, attack: 5 },
];
