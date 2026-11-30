import { plugin } from 'bun';
import { compileStoryFile, storyModule } from './ink';

/**
 * Membuat `import cerita from './x.ink'` bekerja di Bun (test dan simulasi):
 * naskah dikompilasi saat diimpor. Dimuat lewat `preload` di `bunfig.toml`.
 * Build untuk browser memakai plugin Vite yang setara (`ink-vite.ts`).
 */
plugin({
  name: 'ink',
  setup(build) {
    build.onLoad({ filter: /\.ink$/ }, ({ path }) => ({
      contents: storyModule(compileStoryFile(path).story),
      loader: 'js',
    }));
  },
});
