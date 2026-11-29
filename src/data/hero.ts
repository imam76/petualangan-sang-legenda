import type { HeroStart } from '../core';

/**
 * Bekal awal hero: 1 Ramuan di inventory dan empat skill contoh. Sampai
 * kelas (#24) dan latar belakang (#25) ada, semua hero memulai dengan ini.
 */
export const heroStart: HeroStart = {
  consumables: ['ramuan_penyembuh'],
  skills: ['tebasan_kuat', 'hantaman_perisai', 'raungan_perang', 'tusukan_berbisa'],
};
