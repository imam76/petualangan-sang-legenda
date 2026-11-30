import { posix } from 'node:path';

/**
 * Aturan lapisan proyek:
 * - `src/core` adalah logika murni: hanya boleh mengimpor dari `src/core`.
 * - `src/data` adalah konten: boleh mengimpor dari `src/data` dan `src/core`. Naskah cerita
 *   (`.ink`) termasuk konten. File test di sini juga boleh memakai `src/story`.
 * Keduanya tidak boleh menyentuh Pixi, DOM, atau paket lain, dan tidak boleh
 * memakai sumber keacakan atau waktu di luar RNG ber-seed.
 */
const LAYER_RULES: Record<string, { allowedLayers: string[]; testLayers?: string[] }> = {
  'src/core': { allowedLayers: ['src/core'] },
  // Test konten boleh memakai penjalan naskah (`src/story`), supaya cerita asli bisa dimainkan.
  'src/data': { allowedLayers: ['src/data', 'src/core'], testLayers: ['src/story'] },
};

const TEST_ONLY_PACKAGES = ['bun:test'];

const FORBIDDEN_APIS: { pattern: RegExp; name: string }[] = [
  { pattern: /\bMath\s*\.\s*random\b/, name: 'Math.random' },
  { pattern: /\bDate\s*\.\s*now\b/, name: 'Date.now' },
  { pattern: /\bnew\s+Date\b/, name: 'new Date' },
  { pattern: /\bperformance\s*\.\s*now\b/, name: 'performance.now' },
  { pattern: /\bcrypto\s*\.\s*(getRandomValues|randomUUID)\b/, name: 'crypto (acak)' },
];

const IMPORT_PATTERNS = [
  /\bfrom\s*['"]([^'"]+)['"]/g,
  /\bimport\s*['"]([^'"]+)['"]/g,
  /\b(?:import|require)\s*\(\s*['"]([^'"]+)['"]/g,
];

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
}

/** Semua tujuan impor di sebuah file, termasuk `import type` dan `export ... from`. */
export function findImports(source: string): string[] {
  const code = stripComments(source);
  const found = new Set<string>();
  for (const pattern of IMPORT_PATTERNS) {
    for (const match of code.matchAll(pattern)) {
      if (match[1]) found.add(match[1]);
    }
  }
  return [...found];
}

/**
 * Pelanggaran aturan lapisan di satu file. `file` adalah path relatif dari
 * akar proyek dengan garis miring biasa, misalnya `src/core/engine.ts`.
 */
export function findViolations(file: string, source: string): string[] {
  const layer = Object.keys(LAYER_RULES).find((root) => file.startsWith(`${root}/`));
  const rule = layer ? LAYER_RULES[layer] : undefined;
  if (!layer || !rule) return [];

  const violations: string[] = [];
  const isTestFile = /\.test\.ts$/.test(file);

  for (const target of findImports(source)) {
    if (target.startsWith('.')) {
      const resolved = posix.normalize(posix.join(posix.dirname(file), target));
      const layers = isTestFile
        ? [...rule.allowedLayers, ...(rule.testLayers ?? [])]
        : rule.allowedLayers;
      const allowed = layers.some((root) => resolved === root || resolved.startsWith(`${root}/`));
      if (!allowed) {
        violations.push(
          `${file}: mengimpor "${target}" (${resolved}), di luar ${rule.allowedLayers.join(' dan ')}`,
        );
      }
    } else if (!(isTestFile && TEST_ONLY_PACKAGES.includes(target))) {
      violations.push(`${file}: mengimpor paket "${target}"; ${layer} tidak boleh memakai paket`);
    }
  }

  const code = stripComments(source);
  for (const { pattern, name } of FORBIDDEN_APIS) {
    if (pattern.test(code)) {
      violations.push(`${file}: memakai ${name}; pakai RNG ber-seed dari src/core/rng`);
    }
  }

  return violations;
}
