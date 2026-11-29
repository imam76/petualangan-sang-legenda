import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Glob } from 'bun';
import { findImports, findViolations } from './architecture';

const ROOT = join(import.meta.dir, '..');

describe('aturan lapisan pada kode proyek', () => {
  test('src/core dan src/data tidak melanggar aturan lapisan', () => {
    const files = [...new Glob('src/{core,data}/**/*.ts').scanSync({ cwd: ROOT })].map((file) =>
      file.replaceAll('\\', '/'),
    );
    expect(files.length).toBeGreaterThan(0);

    const violations = files.flatMap((file) =>
      findViolations(file, readFileSync(join(ROOT, file), 'utf8')),
    );
    expect(violations).toEqual([]);
  });
});

describe('pemeriksa aturan lapisan', () => {
  test('menemukan semua bentuk impor', () => {
    const source = `
      import { a } from './a';
      import type { B } from "../b";
      import {
        c,
        d,
      } from './multi/baris';
      import './efek-samping';
      export { e } from './e';
      export * from './bintang';
      const f = await import('./dinamis');
      const g = require('./lama');
      // import { h } from './di-komentar';
      /* import { i } from './di-blok-komentar'; */
    `;
    expect(findImports(source).sort()).toEqual(
      [
        './a',
        '../b',
        './multi/baris',
        './efek-samping',
        './e',
        './bintang',
        './dinamis',
        './lama',
      ].sort(),
    );
  });

  test('core yang mengimpor dari render ditolak', () => {
    const violations = findViolations(
      'src/core/engine.ts',
      `import { SceneManager } from '../render/scene';`,
    );
    expect(violations).toHaveLength(1);
    expect(violations[0]).toContain('src/core/engine.ts');
    expect(violations[0]).toContain('src/render/scene');
  });

  test('impor tipe saja dari render tetap ditolak', () => {
    expect(
      findViolations('src/core/deep/x.ts', `import type { Scene } from '../../render/scene';`),
    ).toHaveLength(1);
  });

  test('core yang mengimpor Pixi atau paket lain ditolak', () => {
    expect(findViolations('src/core/x.ts', `import { Container } from 'pixi.js';`)).toHaveLength(1);
    expect(findViolations('src/core/x.ts', `import { readFileSync } from 'node:fs';`)).toHaveLength(
      1,
    );
  });

  test('core tidak boleh mengimpor data; data boleh mengimpor core', () => {
    expect(findViolations('src/core/x.ts', `import { content } from '../data';`)).toHaveLength(1);
    expect(
      findViolations('src/data/monsters.ts', `import type { MonsterDef } from '../core/content';`),
    ).toEqual([]);
    expect(findViolations('src/data/x.ts', `import { Text } from '../render/ui';`)).toHaveLength(1);
  });

  test('impor di dalam core diterima, dan bun:test hanya di file test', () => {
    expect(findViolations('src/core/engine.ts', `import { nextInt } from './rng';`)).toEqual([]);
    expect(findViolations('src/core/a/b.ts', `import { nextInt } from '../rng';`)).toEqual([]);
    expect(findViolations('src/core/rng.test.ts', `import { test } from 'bun:test';`)).toEqual([]);
    expect(findViolations('src/core/rng.ts', `import { test } from 'bun:test';`)).toHaveLength(1);
  });

  test('sumber keacakan dan waktu di luar RNG ber-seed ditolak', () => {
    for (const code of [
      'const x = Math.random();',
      'const t = Date.now();',
      'const d = new Date();',
      'const p = performance.now();',
      'const id = crypto.randomUUID();',
    ]) {
      expect(findViolations('src/core/x.ts', code)).toHaveLength(1);
    }
    expect(findViolations('src/core/x.ts', '// Math.random dilarang di sini')).toEqual([]);
  });

  test('file di luar core dan data tidak diperiksa', () => {
    expect(
      findViolations('src/render/app.ts', `import { Application } from 'pixi.js'; Math.random();`),
    ).toEqual([]);
  });
});
