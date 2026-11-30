import type { RegionDef } from '../core/content';

/**
 * Prolog dimainkan dalam dua wilayah (docs/cerita.md). Run pertama adalah misi
 * Nenek di hutan dekat desa: sepi, pendek, dan ditutup di rumah Nenek. Sesudah
 * itu tiap run baru masuk ke Hutan Dalam, mulai lagi dari level 1 dengan cincin
 * Nenek di tangan, dan targetnya level 5. Wilayah mana yang dimainkan ditentukan
 * oleh `afterEnding`: akhir cerita yang pernah dicapai membuka wilayah berikutnya.
 *
 * Alur cerita ada di `beats`: kartu cerita muncul begitu syaratnya terpenuhi.
 * Untuk menambah cabang, tulis naskahnya, beri kartu, lalu tambah satu beat di
 * sini; tidak ada kode yang berubah.
 */
export const regions: readonly RegionDef[] = [
  {
    id: 'hutan_awal',
    name: 'Hutan Awal',
    length: 10,
    acts: [
      { id: 'siang', name: 'Siang', fromRow: 0, mood: 'siang' },
      { id: 'senja', name: 'Senja', fromRow: 7, mood: 'senja' },
    ],
    deck: [
      // Hutan dekat desa: kebanyakan jalan tenang, sesekali tikus.
      { cardId: 'monster_tikus_gua', weight: 3 },
      { cardId: 'monster_serigala_hutan', weight: 1, act: 'siang', fromRow: 3 },
      // Senja: jalan pulang bersama Nenek sedikit lebih berbahaya.
      { cardId: 'monster_serigala_hutan', weight: 3, act: 'senja' },
      { cardId: 'potion_kecil', weight: 3 },
      { cardId: 'perisai_kayu', weight: 1 },
      { cardId: 'koin_segenggam', weight: 4 },
      { cardId: 'pedagang_keliling', weight: 1, fromRow: 3 },
      { cardId: 'peti_kayu', weight: 2 },
    ],
    beats: [
      // Tahap 1: cerita pembuka, langsung di awal run.
      { id: 'mimpi_besar', cardId: 'cerita_mimpi_besar' },
      // Tahap 3: senja tiba, dan hero menemukan Nenek.
      { id: 'nenek_tersesat', cardId: 'cerita_nenek_tersesat', when: { act: 'senja' } },
    ],
    // Tahap 4: tiba di rumah Nenek, menerima cincin. Run ditutup di sini.
    finalCardId: 'cerita_rumah_nenek',
  },
  {
    id: 'hutan_dalam',
    name: 'Hutan Dalam',
    afterEnding: 'cincin_nenek',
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
    beats: [
      // Pembuka: cincin Nenek ikut dibawa.
      { id: 'hutan_dalam', cardId: 'cerita_hutan_dalam' },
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
