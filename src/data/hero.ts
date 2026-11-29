import type { HeroStart } from '../core';

/**
 * Hero bawaan untuk test dan simulasi: Petarung berlatar Pedagang Keliling.
 * Layar buat hero menyusun bekal pemain dengan cara yang sama (kelas, latar
 * belakang, nama, dan portrait), jadi semua jalur memakai aturan yang satu.
 */
export const heroStart: HeroStart = {
  name: 'Hero',
  classId: 'petarung',
  backgroundId: 'pedagang_keliling',
  portrait: {
    skin: 'kulit_sawo',
    face: 'wajah_bulat',
    outfit: 'baju_merah',
    hair: 'rambut_pendek',
    accessory: 'hiasan_polos',
  },
};
