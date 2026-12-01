import type { QuestDef } from '../core/content';

/**
 * Quest (#78): cerita yang menumpang di sebuah wilayah sampai selesai
 * (docs/cerita.md). Kartu pembukanya masuk dek dengan peluang `chance` (persen
 * per run) dan boleh dilewati; melewatinya tidak memicu apa pun. Quest yang
 * selesai tidak muncul lagi. Angka peluang *(awal)*.
 */
export const quests: readonly QuestDef[] = [
  {
    // Pengantar cita-cita hero. Selesai begitu kartunya diambil.
    id: 'mimpi_besar',
    name: 'Mimpi Besar',
    regionId: 'hutan_luar',
    startCardId: 'cerita_mimpi_besar',
    chance: 100,
    when: { toRow: 0 },
  },
  {
    // Nenek tersesat saat senja. Menolongnya berarti mengantarnya pulang: run berakhir
    // di rumah Nenek, tempat cincin ditawarkan. Dilewati: tidak ada cincin, run berjalan biasa.
    id: 'misi_nenek',
    name: 'Misi Nenek',
    regionId: 'hutan_luar',
    startCardId: 'cerita_nenek_tersesat',
    chance: 50,
    when: { act: 'senja' },
    closingCardId: 'cerita_rumah_nenek',
  },
];
