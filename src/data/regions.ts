import type { RegionDef } from '../core/content';

/**
 * Wilayah prolog: satu hutan yang dilewati dalam tiga babak (docs/cerita.md).
 * Tidak ada papan baru untuk senja atau hari berikutnya; yang berubah hanya
 * suasana (`mood`) dan isi dek tiap babak.
 *
 * Alur cerita ada di `beats`: kartu cerita muncul begitu syaratnya terpenuhi.
 * Untuk menambah cabang, tulis naskahnya, beri kartu, lalu tambah satu beat di
 * sini; tidak ada kode yang berubah.
 */
export const regions: readonly RegionDef[] = [
  {
    id: 'hutan_awal',
    name: 'Hutan Awal',
    length: 15,
    acts: [
      { id: 'siang', name: 'Siang', fromRow: 0, mood: 'siang' },
      { id: 'senja', name: 'Senja', fromRow: 7, mood: 'senja' },
      { id: 'esok', name: 'Hari Berikutnya', fromRow: 10, mood: 'pagi' },
    ],
    deck: [
      // Siang: belajar dari hal kecil.
      { cardId: 'monster_tikus_gua', weight: 9, act: 'siang' },
      { cardId: 'monster_serigala_hutan', weight: 9, act: 'siang', fromRow: 2 },
      // Senja: jalan pulang sedikit lebih berbahaya. Monsternya sama, hanya lebih rapat.
      { cardId: 'monster_tikus_gua', weight: 6, act: 'senja' },
      { cardId: 'monster_serigala_hutan', weight: 12, act: 'senja' },
      { cardId: 'monster_beruang_buas', weight: 3, act: 'senja' },
      // Hari berikutnya: hutan yang sama, dengan target level 5.
      { cardId: 'monster_tikus_gua', weight: 7, act: 'esok' },
      { cardId: 'monster_serigala_hutan', weight: 10, act: 'esok' },
      { cardId: 'monster_beruang_buas', weight: 6, act: 'esok' },
      // Sepanjang jalan.
      { cardId: 'potion_kecil', weight: 2 },
      { cardId: 'perisai_kayu', weight: 1 },
      { cardId: 'koin_segenggam', weight: 2 },
      { cardId: 'pedagang_keliling', weight: 1, fromRow: 3 },
      { cardId: 'peti_kayu', weight: 1 },
      { cardId: 'peti_besi', weight: 1, fromRow: 10 },
      { cardId: 'peti_gelap', weight: 1, fromRow: 10 },
    ],
    beats: [
      // Tahap 1: cerita pembuka, langsung di awal run.
      { id: 'mimpi_besar', cardId: 'cerita_mimpi_besar' },
      // Tahap 3: senja tiba, dan hero menemukan Nenek.
      {
        id: 'nenek_tersesat',
        cardId: 'cerita_nenek_tersesat',
        when: { act: 'senja' },
      },
      // Tahap 4: sesudah jalan pulang di babak senja, mereka tiba di rumah Nenek.
      {
        id: 'rumah_nenek',
        cardId: 'cerita_rumah_nenek',
        when: { act: 'esok', flags: { antar_nenek: true } },
      },
      // Tahap 5: begitu level 5 tercapai dengan cincin di tangan, prolog ditutup.
      {
        id: 'cincin_terjaga',
        cardId: 'cerita_cincin_terjaga',
        when: { minLevel: 5, items: ['cincin_nenek'] },
      },
    ],
    // Sampai di sini tanpa mencapai level 5: prolog tetap selesai, dengan akhir yang berbeda.
    finalCardId: 'cerita_pulang',
  },
];
