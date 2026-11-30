import type { Plugin } from 'vite';
import { compileStoryFile, storyModule } from './ink';

/**
 * Membuat `import cerita from './x.ink'` bekerja di Vite: naskah dikompilasi
 * saat build dan saat pengembangan. Mengubah naskah (atau berkas yang
 * di-INCLUDE) memuat ulang halaman, dan naskah yang salah menggagalkan build
 * dengan pesan yang menyebut berkas dan barisnya.
 */
export function inkPlugin(): Plugin {
  return {
    name: 'ink',
    load(id) {
      const [path = ''] = id.split('?');
      if (!path.endsWith('.ink')) return null;
      const { story, files } = compileStoryFile(path);
      for (const file of files) this.addWatchFile(file);
      return { code: storyModule(story), map: null };
    },
  };
}
