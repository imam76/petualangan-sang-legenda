import type { RegionDef } from '../core/content';

/**
 * Wilayah prolog (docs/cerita.md), keduanya dipilih dari desa (`fromVillage`).
 * Hutan Awal adalah hutan dekat desa: sepi dan pendek. Hutan Dalam jauh dari
 * desa, tempat hero naik level; sementara ia bisa dipilih dari desa sampai #70
 * membuatnya dicapai lewat "lanjut". Keduanya tanpa kartu penutup: wilayah
 * selesai begitu baris terakhirnya dilewati.
 *
 * Cerita yang menumpang di wilayah (misi Nenek, Mimpi Besar) ditulis sebagai
 * quest di `quests.ts`, bukan di sini. Cerita yang wajib dan tidak boleh
 * terlewat bisa ditulis sebagai `beats`.
 */
export const regions: readonly RegionDef[] = [
  {
    id: 'hutan_awal',
    name: 'Hutan Awal',
    description: 'Hutan dekat desa. Kebanyakan jalan tenang, sesekali tikus.',
    fromVillage: true,
    length: 10,
    acts: [
      { id: 'siang', name: 'Siang', fromRow: 0, mood: 'siang' },
      { id: 'senja', name: 'Senja', fromRow: 7, mood: 'senja' },
    ],
    deck: [
      // Hutan dekat desa: kebanyakan jalan tenang, sesekali tikus.
      { cardId: 'monster_tikus_gua', weight: 3 },
      { cardId: 'monster_serigala_hutan', weight: 1, act: 'siang', fromRow: 3 },
      // Senja: hutan sedikit lebih berbahaya.
      { cardId: 'monster_serigala_hutan', weight: 3, act: 'senja' },
      { cardId: 'potion_kecil', weight: 3 },
      { cardId: 'perisai_kayu', weight: 1 },
      { cardId: 'koin_segenggam', weight: 4 },
      { cardId: 'pedagang_keliling', weight: 1, fromRow: 3 },
      { cardId: 'peti_kayu', weight: 2 },
    ],
  },
  {
    id: 'hutan_dalam',
    name: 'Hutan Dalam',
    description: 'Jauh dari desa. Monster rapat; tempat hero naik level.',
    fromVillage: true,
    length: 15,
    deck: [
      // Jauh dari desa, monster memang rapat. Kesulitan naik seiring kedalaman.
      { cardId: 'monster_tikus_gua', weight: 9 },
      { cardId: 'monster_serigala_hutan', weight: 9, fromRow: 2 },
      { cardId: 'monster_beruang_buas', weight: 4, fromRow: 7 },
      { cardId: 'potion_kecil', weight: 2 },
      { cardId: 'perisai_kayu', weight: 1 },
      { cardId: 'koin_segenggam', weight: 2 },
      { cardId: 'pedagang_keliling', weight: 1, fromRow: 3 },
      { cardId: 'peti_kayu', weight: 1 },
      { cardId: 'peti_besi', weight: 1, fromRow: 8 },
      { cardId: 'peti_gelap', weight: 1, fromRow: 8 },
    ],
  },
];
