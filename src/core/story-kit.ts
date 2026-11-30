import type { StoryDef, StoryUses } from './content';
import type { EventLine } from './state';
import type { StoryHost, StoryRunner, StoryStep, StoryValue } from './story';

/**
 * Penjalan naskah tiruan untuk test core. Core tidak boleh memakai paket, jadi
 * test di sini tidak bisa menjalankan Ink; naskah tiruan ini cukup untuk menguji
 * semua yang dilakukan core terhadap sebuah cerita (pilihan, syarat, skill check,
 * battle, flag, akhir cerita, save). Naskah Ink yang sebenarnya diuji di `tests/`.
 * Tidak dipakai game.
 */

type Call = readonly [name: string, ...args: StoryValue[]];

export interface FakeNode {
  /** Fungsi game yang dipanggil saat node ini dimasuki, berurutan. */
  readonly calls?: readonly Call[];
  /** Baris yang tampil sesudah `calls`; teks polos berarti tanpa tag. */
  readonly lines?: readonly (string | EventLine)[];
  readonly choices?: readonly {
    readonly text: string;
    readonly tags?: readonly string[];
    readonly to: string;
  }[];
  /** Tanpa pilihan: pindah ke node `yes` atau `no` menurut hasil sebuah fungsi game. */
  readonly branch?: { readonly call: Call; readonly yes: string; readonly no: string };
}

/** Naskah tiruan: kumpulan node; cerita selalu mulai dari node `mulai`. */
export type FakeScript = Readonly<Record<string, FakeNode>>;

const NO_USES: StoryUses = {
  items: [],
  monsters: [],
  classes: [],
  backgrounds: [],
  endings: [],
  flagsRead: [],
  flagsWritten: [],
};

/** `StoryDef` dari naskah tiruan. `uses` diisi kalau test perlu pemeriksaan kontennya. */
export function fakeStory(id: string, script: FakeScript, uses: Partial<StoryUses> = {}): StoryDef {
  return { id, name: id, script: JSON.stringify(script), uses: { ...NO_USES, ...uses } };
}

function run(script: FakeScript, from: string, host: StoryHost): StoryStep {
  const lines: EventLine[] = [];
  let at = from;
  for (let guard = 0; guard < 100; guard++) {
    const node = script[at];
    if (!node) throw new Error(`Naskah tiruan: node "${at}" tidak ada`);
    for (const [name, ...args] of node.calls ?? []) host.call(name, args);
    for (const line of node.lines ?? []) {
      lines.push(typeof line === 'string' ? { text: line, tags: [] } : line);
    }
    if (node.branch) {
      const [name, ...args] = node.branch.call;
      at = host.call(name, args) ? node.branch.yes : node.branch.no;
      continue;
    }
    const choices = (node.choices ?? []).map((choice, index) => ({
      index,
      text: choice.text,
      tags: [...(choice.tags ?? [])],
    }));
    return { saved: at, lines, choices, ended: choices.length === 0 };
  }
  throw new Error('Naskah tiruan berputar tanpa henti');
}

/** Penjalan naskah tiruan. Keadaan yang disimpan hanyalah id node tempat cerita menunggu. */
export const fakeRunner: StoryRunner = {
  begin(script, _seed, host) {
    return run(JSON.parse(script) as FakeScript, 'mulai', host);
  },
  choose(script, saved, index, host) {
    const parsed = JSON.parse(script) as FakeScript;
    const choice = parsed[saved]?.choices?.[index];
    if (!choice) throw new Error(`Naskah tiruan: pilihan ${index} tidak ada di node "${saved}"`);
    return run(parsed, choice.to, host);
  },
};
