import type { RegionDef } from '../core/content';

/**
 * Wilayah yang dipilih dari desa (`fromVillage`). Hutan Luar adalah hutan dekat
 * desa, tempat mencari bahan: kebanyakan kartu bahan, monster sangat jarang. Hutan
 * Dalam jauh dari desa, tempat hero naik level; sementara ia bisa dipilih dari desa
 * sampai #70 membuatnya dicapai lewat "lanjut". Keduanya tanpa kartu penutup:
 * wilayah selesai begitu baris terakhirnya dilewati.
 *
 * Cerita yang menumpang di wilayah (misi Nenek, Mimpi Besar) ditulis sebagai
 * quest di `quests.ts`, bukan di sini. Cerita yang wajib dan tidak boleh
 * terlewat bisa ditulis sebagai `beats`.
 */
export const regions: readonly RegionDef[] = [
  {
    id: 'hutan_luar',
    name: 'Hutan Luar',
    description: 'Hutan dekat desa, tempat mencari bahan. Monster jarang.',
    fromVillage: true,
    length: 10,
    // Babak hanya suasana; isi deknya sama sepanjang hari. Baris 1-5 siang, 6-8 senja
    // (misi Nenek), 9-10 malam *(awal, usulan)*.
    acts: [
      { id: 'siang', name: 'Siang', fromRow: 0, mood: 'siang' },
      { id: 'senja', name: 'Senja', fromRow: 5, mood: 'senja' },
      { id: 'malam', name: 'Malam', fromRow: 8, mood: 'malam' },
    ],
    // Bobot dari tabel GDD tanpa buruan (#71) *(awal, usulan)*. Tanpa potion, jadi aturan
    // potion tiap 4 baris tidak berlaku di sini. Bahan langka baru muncul di baris belakang.
    deck: [
      { cardId: 'bahan_ranting', weight: 18 },
      { cardId: 'bahan_rumput', weight: 15 },
      { cardId: 'bahan_kayu', weight: 12 },
      { cardId: 'bahan_jamur', weight: 12 },
      { cardId: 'bahan_batu', weight: 8, fromRow: 3 },
      { cardId: 'bahan_tanaman_obat', weight: 6, fromRow: 5 },
      { cardId: 'bahan_sarang_telur', weight: 4, fromRow: 6 },
      { cardId: 'temuan_langka', weight: 4 },
      { cardId: 'monster_tikus_gua', weight: 1 },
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
