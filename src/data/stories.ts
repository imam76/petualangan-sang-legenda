import type { EndingDef, StoryDef } from '../core/content';
import cincinTerjaga from './story/cincin_terjaga.ink';
import mimpiBesar from './story/mimpi_besar.ink';
import nenekTersesat from './story/nenek_tersesat.ink';
import pulang from './story/pulang.ink';
import rumahNenek from './story/rumah_nenek.ink';

/**
 * Naskah cerita. Tiap entri adalah satu berkas `.ink` di folder `story`, yang
 * dikompilasi saat build: id cerita adalah nama berkasnya, dan judulnya diambil
 * dari tag `# judul:` di dalam naskah. Menambah cerita berarti menulis berkas
 * `.ink`, mengimpornya di sini, lalu memberinya kartu (`cards.ts`) dan tempat di
 * alur wilayah (`regions.ts`). Panduannya ada di docs/cerita.md.
 */
export const stories: readonly StoryDef[] = [
  mimpiBesar,
  nenekTersesat,
  rumahNenek,
  cincinTerjaga,
  pulang,
];

/** Akhir cerita yang bisa dicapai naskah lewat `tamat(id)`; tampil di layar hasil. */
export const endings: readonly EndingDef[] = [
  {
    id: 'cincin_terjaga',
    name: 'Cincin yang Terjaga',
    description:
      'Kamu mencapai level 5, dan cincin pemberian Nenek membuka mata. Apa yang ada di dalamnya adalah cerita berikutnya.',
  },
  {
    id: 'jalan_masih_panjang',
    name: 'Jalan Masih Panjang',
    description:
      'Kamu pulang dengan selamat. Cincin Nenek masih tertidur; ia menunggu pemiliknya mencapai level 5.',
  },
];
