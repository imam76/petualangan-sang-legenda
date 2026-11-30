import { readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { Compiler } from 'inkjs/compiler/Compiler';
import { CompilerOptions } from 'inkjs/compiler/CompilerOptions';
import type { StoryDef, StoryUses } from '../src/core';
import { conditionRefs, parseChoiceTags, STAT_WORDS, STORY_FUNCTIONS } from '../src/core';

/**
 * Pengompilasi naskah cerita. Sebuah berkas `.ink` di `src/data/story` diubah
 * menjadi `StoryDef` saat build (lewat plugin Vite dan Bun), jadi yang sampai ke
 * game sudah berupa data: naskah terkompilasi dan daftar hal yang dirujuknya.
 *
 * Semua kesalahan yang bisa diketahui tanpa memainkan cerita ditolak di sini:
 * salah sintaks, fungsi atau variabel yang tidak dikenal, tag pilihan yang salah
 * tulis, dan nama stat yang salah. Id item, monster, kelas, dan flag dikumpulkan
 * ke `uses` dan dicocokkan dengan konten oleh `validateContent`.
 */

export interface CompiledStory {
  readonly story: StoryDef;
  /** Semua berkas yang dibaca (naskah dan yang di-INCLUDE), untuk dipantau saat pengembangan. */
  readonly files: readonly string[];
}

const ID_PATTERN = /^[a-z][a-z0-9_]*$/;
/** Tag di bagian atas naskah yang memberi judul cerita. */
const TITLE_TAG = 'judul';
const TITLE_LINE = new RegExp(`^[ \\t]*#[ \\t]*${TITLE_TAG}[ \\t]*:[ \\t]*(.+)$`, 'm');

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
}

/** Kumpulkan id dan flag yang dirujuk naskah, sekaligus menolak tag dan nama stat yang salah. */
function collectUses(source: string): StoryUses {
  const code = stripComments(source);
  const uses = {
    items: new Set<string>(),
    monsters: new Set<string>(),
    classes: new Set<string>(),
    backgrounds: new Set<string>(),
    endings: new Set<string>(),
    flagsRead: new Set<string>(),
    flagsWritten: new Set<string>(),
  };

  // Pemanggilan fungsi kosakata dengan argumen pertama berupa teks, misalnya beri_item("cincin").
  for (const def of STORY_FUNCTIONS) {
    const kind = def.args[0];
    if (kind === undefined || kind === 'number') continue;
    const calls = new RegExp(`\\b${def.name}\\s*\\(\\s*"([^"]*)"`, 'g');
    for (const [, value = ''] of code.matchAll(calls)) {
      if (kind === 'stat') {
        if (!(value in STAT_WORDS)) {
          throw new Error(
            `stat("${value}") tidak dikenal (yang sah: ${Object.keys(STAT_WORDS).join(', ')})`,
          );
        }
      } else if (kind === 'item') uses.items.add(value);
      else if (kind === 'class') uses.classes.add(value);
      else if (kind === 'background') uses.backgrounds.add(value);
      else if (kind === 'ending') uses.endings.add(value);
      else if (def.writesFlag) uses.flagsWritten.add(value);
      else uses.flagsRead.add(value);
    }
  }

  // Tag pilihan: syarat, uji, lawan. Dibaca dengan pembaca yang sama dengan yang dipakai game.
  const tags = /#\s*(syarat|uji|lawan)\s*:\s*([^#\]\n]*)/g;
  for (const [, key = '', value = ''] of code.matchAll(tags)) {
    const spec = parseChoiceTags([`${key}: ${value.trim()}`]);
    for (const monsterId of spec.battle ?? []) uses.monsters.add(monsterId);
    if (spec.requirement) {
      const refs = conditionRefs(spec.requirement.condition);
      for (const id of refs.items) uses.items.add(id);
      for (const id of refs.classes) uses.classes.add(id);
      for (const id of refs.backgrounds) uses.backgrounds.add(id);
      for (const flag of refs.flags) uses.flagsRead.add(flag);
    }
  }

  const list = (set: Set<string>) => [...set].sort();
  return {
    items: list(uses.items),
    monsters: list(uses.monsters),
    classes: list(uses.classes),
    backgrounds: list(uses.backgrounds),
    endings: list(uses.endings),
    flagsRead: list(uses.flagsRead),
    flagsWritten: list(uses.flagsWritten),
  };
}

/**
 * Kompilasi naskah `source` yang berasal dari berkas `file`. `read` membaca
 * berkas yang di-INCLUDE (path relatif terhadap folder naskah). Melempar error
 * berisi semua kesalahan, diawali nama berkasnya.
 */
export function compileStory(
  file: string,
  source: string,
  read: (path: string) => string,
): CompiledStory {
  const name = basename(file);
  const id = name.replace(/\.ink$/, '');
  const fail = (message: string): never => {
    throw new Error(`Naskah ${name}: ${message}`);
  };
  if (!ID_PATTERN.test(id)) {
    fail('nama berkas menjadi id cerita, jadi hanya boleh huruf kecil, angka, dan garis bawah');
  }

  const folder = dirname(file);
  const included = new Map<string, string>();
  const problems: string[] = [];
  const options = new CompilerOptions(
    name,
    [],
    false,
    (message: string) => {
      // Peringatan dan catatan penulis (TODO) tidak menggagalkan build; hanya kesalahan.
      if (message.startsWith('ERROR')) problems.push(message);
    },
    {
      ResolveInkFilename: (filename: string) => join(folder, filename),
      LoadInkFileContents: (path: string) => {
        const text = read(path);
        included.set(path, text);
        return text;
      },
    },
  );

  let script: string | undefined;
  try {
    script = new Compiler(source, options).Compile()?.ToJson() ?? undefined;
  } catch (error) {
    if (problems.length === 0) problems.push(String(error));
  }
  if (problems.length > 0 || script === undefined) {
    fail(`gagal dikompilasi:\n${problems.map((problem) => `  ${problem}`).join('\n')}`);
  }
  const compiled = script as string;

  // Judul dibaca dari teks naskah, bukan dari tag global Ink: tag sesudah INCLUDE tidak dianggap global.
  const title = TITLE_LINE.exec(stripComments(source))?.[1]?.trim();
  if (!title) {
    fail(`beri judul pada barisnya sendiri di bagian atas naskah: "# ${TITLE_TAG}: Judul Cerita"`);
  }

  let uses: StoryUses;
  try {
    uses = collectUses([source, ...included.values()].join('\n'));
  } catch (error) {
    return fail(error instanceof Error ? error.message : String(error));
  }
  return {
    story: { id, name: title as string, script: compiled, uses },
    files: [file, ...included.keys()],
  };
}

/** Kompilasi berkas naskah di `path`. */
export function compileStoryFile(path: string): CompiledStory {
  return compileStory(path, readFileSync(path, 'utf8'), (included) =>
    readFileSync(included, 'utf8'),
  );
}

/** Modul JavaScript yang mengekspor `StoryDef` hasil kompilasi sebagai ekspor bawaan. */
export function storyModule(story: StoryDef): string {
  return `export default ${JSON.stringify(story)};\n`;
}
