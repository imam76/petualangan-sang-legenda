import type { Action, ActionError, GameEvent } from './actions';
import { beginBattle } from './battle';
import {
  addCoins,
  addXp,
  dealDamage,
  gainShield,
  grantItem,
  HERO_REF,
  healCombatant,
  type MutableState,
  performSkillCheck,
  spendCoins,
} from './combat';
import {
  type Condition,
  describeCondition,
  isFlagName,
  meets,
  parseCondition,
  STAT_WORDS,
  scopeOf,
} from './condition';
import type { ContentIndex } from './content';
import type { HeroStatName } from './effects';
import { advanceBoard, endRun } from './flow';
import { heroStat } from './hero';
import { consumeCarried, locateItem } from './inventory';
import { nextInt } from './rng';
import { BOARD_COLUMNS, MAX_ENEMIES, SKILL_CHECK_DC } from './rules';
import type { EventChoice, EventLine, GameState, PendingEnemy } from './state';

/**
 * Kartu event: cerita bercabang yang ditulis sebagai naskah, bukan kode (#28).
 *
 * Core tidak tahu bahasa naskahnya. Yang ia kenal hanya `StoryRunner`: benda
 * yang menjalankan naskah selangkah demi selangkah dan, di tengah jalan,
 * memanggil fungsi game lewat `StoryHost`. Runner yang sebenarnya (Ink) ada di
 * `src/story` dan disuntikkan lewat `indexContent`, karena core tidak boleh
 * memakai paket.
 *
 * Seluruh hubungan naskah dengan game ada di dua daftar di file ini:
 * - **fungsi** (`STORY_FUNCTIONS`): yang bisa dibaca dan dilakukan naskah;
 * - **tag pilihan** (`syarat:`, `uji:`, `lawan:`): yang terjadi saat pilihan diambil.
 * Cerita baru cukup memakai kosakata ini, jadi menambah cabang tidak menambah kode.
 */

/** Nilai yang lewat antara naskah dan game. */
export type StoryValue = number | string | boolean;

/** Yang bisa diminta naskah dari game selama sebuah langkah berjalan. */
export interface StoryHost {
  /** Panggil fungsi kosakata `name`. Melempar error kalau nama atau argumennya salah. */
  call(name: string, args: readonly StoryValue[]): StoryValue | null;
}

/** Hasil menjalankan naskah sampai butuh pilihan pemain atau tamat. */
export interface StoryStep {
  /** Keadaan naskah sesudah langkah ini, sebagai teks buram yang ikut disimpan di save. */
  readonly saved: string;
  /** Baris teks yang baru muncul di langkah ini. */
  readonly lines: readonly EventLine[];
  /** Pilihan yang sekarang terbuka; kosong kalau naskah tamat. */
  readonly choices: readonly EventChoice[];
  readonly ended: boolean;
}

/**
 * Penjalan naskah. Tidak menyimpan apa pun di antara dua panggilan: keadaan
 * naskah selalu masuk dan keluar lewat `saved`, jadi save dan co-op tidak bisa
 * berbeda dari yang berjalan di memori.
 */
export interface StoryRunner {
  /** Mulai naskah `script` dari awal. `seed` menentukan keacakan bawaan naskah. */
  begin(script: string, seed: number, host: StoryHost): StoryStep;
  /** Lanjutkan dari `saved` dengan mengambil pilihan ke-`index`. */
  choose(script: string, saved: string, index: number, host: StoryHost): StoryStep;
}

// Kosakata fungsi

/** Jenis argumen sebuah fungsi kosakata. Selain `number`, semuanya teks berisi id atau nama. */
export type StoryArgKind = 'number' | 'stat' | 'item' | 'class' | 'background' | 'flag' | 'ending';

export interface StoryFunctionDef {
  readonly name: string;
  readonly args: readonly StoryArgKind[];
  /**
   * `true` untuk fungsi yang hanya membaca. Runner boleh memanggilnya lebih awal
   * saat menyusun teks; fungsi yang mengubah game hanya dipanggil tepat saat barisnya tercapai.
   */
  readonly pure: boolean;
  /** Fungsi ini memasang flag (argumen pertama). Dipakai pemeriksa flag saat naskah dikompilasi. */
  readonly writesFlag?: boolean;
  /** Penjelasan singkat untuk penulis naskah. */
  readonly summary: string;
}

/**
 * Semua yang bisa dipanggil naskah. Daftar ini satu-satunya sumber: runner
 * mengikat fungsi dari sini, pengompilasi naskah memeriksa id dari sini, dan
 * `kosakata.ink` harus mendeklarasikan persis fungsi-fungsi ini (dijaga test).
 */
export const STORY_FUNCTIONS: readonly StoryFunctionDef[] = [
  // Membaca
  {
    name: 'stat',
    args: ['stat'],
    pure: true,
    summary: 'Stat efektif hero: "kekuatan", "kelincahan", "akal", atau "karisma".',
  },
  { name: 'level', args: [], pure: true, summary: 'Level hero.' },
  { name: 'hp', args: [], pure: true, summary: 'HP hero sekarang.' },
  { name: 'hp_maks', args: [], pure: true, summary: 'HP maksimum hero.' },
  { name: 'koin', args: [], pure: true, summary: 'Jumlah koin hero.' },
  { name: 'perisai', args: [], pure: true, summary: 'Perisai hero.' },
  { name: 'nama', args: [], pure: true, summary: 'Nama hero, untuk disisipkan ke teks.' },
  { name: 'punya', args: ['item'], pure: true, summary: 'Benar kalau hero membawa item ini.' },
  { name: 'kelas', args: ['class'], pure: true, summary: 'Benar kalau kelas hero ini.' },
  {
    name: 'latar',
    args: ['background'],
    pure: true,
    summary: 'Benar kalau latar belakang hero ini.',
  },
  {
    name: 'flag',
    args: ['flag'],
    pure: true,
    summary: 'Nilai flag cerita; 0 kalau belum dipasang.',
  },
  {
    name: 'lolos',
    args: [],
    pure: true,
    summary: 'Benar kalau skill check terakhir di event ini (tag `uji:`) berhasil.',
  },
  // Mengubah
  {
    name: 'acak',
    args: ['number', 'number'],
    pure: false,
    summary: 'Bilangan bulat acak dari a sampai b, memakai RNG run.',
  },
  { name: 'beri_item', args: ['item'], pure: false, summary: 'Beri hero sebuah item.' },
  {
    name: 'ambil_item',
    args: ['item'],
    pure: false,
    summary: 'Ambil satu item dari hero; benar kalau hero membawanya.',
  },
  { name: 'beri_koin', args: ['number'], pure: false, summary: 'Tambah koin.' },
  {
    name: 'ambil_koin',
    args: ['number'],
    pure: false,
    summary: 'Kurangi koin (tidak di bawah 0); mengembalikan yang benar-benar diambil.',
  },
  { name: 'pulih', args: ['number'], pure: false, summary: 'Pulihkan HP.' },
  {
    name: 'luka',
    args: ['number'],
    pure: false,
    summary: 'Kurangi HP langsung, menembus Perisai. HP 0 mengakhiri run.',
  },
  { name: 'beri_perisai', args: ['number'], pure: false, summary: 'Tambah Perisai.' },
  { name: 'beri_xp', args: ['number'], pure: false, summary: 'Tambah XP; bisa menaikkan level.' },
  {
    name: 'set_flag',
    args: ['flag', 'number'],
    pure: false,
    writesFlag: true,
    summary: 'Pasang flag cerita ke sebuah nilai; 0 menghapusnya.',
  },
  {
    name: 'tambah_flag',
    args: ['flag', 'number'],
    pure: false,
    writesFlag: true,
    summary: 'Tambah nilai flag cerita (boleh negatif).',
  },
  {
    name: 'tamat',
    args: ['ending'],
    pure: false,
    summary: 'Run berakhir dengan akhir cerita ini begitu event ditutup.',
  },
];

// Tag pilihan

/** Arti tag-tag sebuah pilihan. */
export interface ChoiceSpec {
  /** `syarat:`: pilihan tetap terlihat, tetapi terkunci kalau syaratnya tidak terpenuhi. */
  readonly requirement: {
    readonly condition: Condition;
    /** Alasan khusus dari naskah (sesudah `|`), atau `null` supaya dibuat dari syaratnya. */
    readonly reason: string | null;
  } | null;
  /** `uji:`: skill check dilempar begitu pilihan diambil; naskah membaca hasilnya lewat `lolos()`. */
  readonly check: { readonly stat: HeroStatName; readonly dc: number } | null;
  /** `lawan:`: battle melawan monster-monster ini dulu; naskah baru lanjut kalau hero menang. */
  readonly battle: readonly string[] | null;
}

const DC_WORDS: Readonly<Record<string, number>> = {
  mudah: SKILL_CHECK_DC.easy,
  sedang: SKILL_CHECK_DC.medium,
  sulit: SKILL_CHECK_DC.hard,
};

const MONSTER_ID = /^[a-z][a-z0-9_]*$/;

/**
 * Baca tag sebuah pilihan. Tag yang bukan `syarat:`, `uji:`, atau `lawan:`
 * dibiarkan (lapisan tampilan boleh memakainya). Melempar error untuk tag yang
 * salah tulis; pengompilasi naskah memanggil ini supaya kesalahan tertangkap saat build.
 *
 * - `syarat: akal>=3` atau `syarat: flag:kenal_nenek | Nenek belum mengenalmu` (lihat `parseCondition`)
 * - `uji: akal sulit` atau `uji: karisma 10` (DC: `mudah`, `sedang`, `sulit`, atau angka)
 * - `lawan: serigala_hutan` atau `lawan: serigala_hutan, tikus_gua` (paling banyak tiga)
 */
export function parseChoiceTags(tags: readonly string[]): ChoiceSpec {
  let requirement: ChoiceSpec['requirement'] = null;
  let check: ChoiceSpec['check'] = null;
  let battle: ChoiceSpec['battle'] = null;

  for (const tag of tags) {
    const separator = tag.indexOf(':');
    if (separator < 0) continue;
    const key = tag.slice(0, separator).trim();
    const value = tag.slice(separator + 1).trim();
    if (key === 'syarat') {
      const [conditionText = '', ...reasonParts] = value.split('|');
      const reason = reasonParts.join('|').trim();
      requirement = {
        condition: parseCondition(conditionText),
        reason: reason === '' ? null : reason,
      };
    } else if (key === 'uji') {
      const [statWord = '', dcWord = ''] = value.split(/\s+/);
      const stat = STAT_WORDS[statWord];
      if (!stat) {
        throw new Error(
          `tag "uji: ${value}": stat tidak dikenal (yang sah: ${Object.keys(STAT_WORDS).join(', ')})`,
        );
      }
      const dc = DC_WORDS[dcWord] ?? (/^\d+$/.test(dcWord) ? Number(dcWord) : Number.NaN);
      if (!Number.isInteger(dc) || dc < 1 || dc > 40) {
        throw new Error(
          `tag "uji: ${value}": kesulitan harus mudah, sedang, sulit, atau angka 1 sampai 40`,
        );
      }
      check = { stat, dc };
    } else if (key === 'lawan') {
      const ids = value.split(',').map((id) => id.trim());
      if (ids.length === 0 || ids.length > MAX_ENEMIES || ids.some((id) => !MONSTER_ID.test(id))) {
        throw new Error(
          `tag "lawan: ${value}": tulis 1 sampai ${MAX_ENEMIES} id monster, dipisah koma`,
        );
      }
      battle = ids;
    }
  }
  return { requirement, check, battle };
}

/** Peluang berhasil skill check `1d20 + modifier` melawan `dc`, dalam persen (0 sampai 100). */
export function checkChance(modifier: number, dc: number): number {
  const needed = dc - modifier;
  return Math.max(0, Math.min(100, (21 - needed) * 5));
}

/** Yang perlu diketahui pemain tentang sebuah pilihan sebelum mengambilnya. */
export interface ChoiceInfo {
  /** `true` kalau syaratnya tidak terpenuhi; pilihan terlihat tetapi tidak bisa diambil. */
  readonly locked: boolean;
  /** Syarat dalam kalimat ("Perlu Akal 3"), atau `null` kalau pilihannya tanpa syarat. */
  readonly requirement: string | null;
  readonly check: {
    readonly stat: HeroStatName;
    readonly dc: number;
    /** Stat efektif hero yang ditambahkan ke lemparan. */
    readonly modifier: number;
    /** Peluang berhasil dalam persen. */
    readonly chance: number;
  } | null;
  /** Id monster yang harus dikalahkan dulu, atau `null`. */
  readonly battle: readonly string[] | null;
}

/** Jelaskan pilihan `choice` untuk keadaan sekarang. Dipakai tampilan dan pemeriksaan action. */
export function describeChoice(
  state: Pick<GameState, 'hero' | 'flags' | 'depth' | 'regionId'>,
  content: ContentIndex,
  choice: Pick<EventChoice, 'tags'>,
): ChoiceInfo {
  const spec = parseChoiceTags(choice.tags);
  const requirement = spec.requirement;
  const modifier = spec.check ? heroStat(state.hero, content, spec.check.stat) : 0;
  return {
    locked: requirement !== null && !meets(requirement.condition, scopeOf(state, content), content),
    requirement:
      requirement === null
        ? null
        : requirement.reason ||
          describeCondition(requirement.condition, content) ||
          'Syaratnya belum terpenuhi',
    check: spec.check
      ? { ...spec.check, modifier, chance: checkChance(modifier, spec.check.dc) }
      : null,
    battle: spec.battle,
  };
}

// Fungsi game yang dipanggil naskah

function createHost(state: MutableState, content: ContentIndex, events: GameEvent[]): StoryHost {
  const { hero } = state;

  const text = (name: string, value: StoryValue | undefined, what: string): string => {
    if (typeof value !== 'string' || value === '') {
      throw new Error(
        `Naskah: ${name}() butuh ${what} berupa teks, tetapi mendapat ${String(value)}`,
      );
    }
    return value;
  };
  const whole = (name: string, value: StoryValue | undefined, min: number): number => {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < min) {
      throw new Error(
        `Naskah: ${name}() butuh bilangan bulat minimal ${min}, tetapi mendapat ${String(value)}`,
      );
    }
    return value;
  };
  const flagName = (name: string, value: StoryValue | undefined): string => {
    if (!isFlagName(value)) {
      throw new Error(`Naskah: ${name}() mendapat nama flag yang tidak sah: ${String(value)}`);
    }
    return value;
  };
  const setFlag = (flag: string, value: number) => {
    if ((state.flags[flag] ?? 0) === value) return;
    // Flag bernilai 0 sama dengan tidak ada, jadi tidak disimpan.
    if (value === 0) delete state.flags[flag];
    else state.flags[flag] = value;
    events.push({ type: 'flagChanged', flag, value });
  };

  return {
    call(name, args) {
      const [first, second] = args;
      switch (name) {
        case 'stat': {
          const stat = STAT_WORDS[text(name, first, 'nama stat')];
          if (!stat) {
            throw new Error(
              `Naskah: stat(${JSON.stringify(first)}) tidak dikenal (yang sah: ${Object.keys(STAT_WORDS).join(', ')})`,
            );
          }
          return heroStat(hero, content, stat);
        }
        case 'level':
          return hero.level;
        case 'hp':
          return hero.hp;
        case 'hp_maks':
          return hero.maxHp;
        case 'koin':
          return hero.coins;
        case 'perisai':
          return hero.shield;
        case 'nama':
          return hero.name;
        case 'punya':
          return locateItem(hero, content.item(text(name, first, 'id item')).id) !== null;
        case 'kelas':
          return hero.classId === content.class(text(name, first, 'id kelas')).id;
        case 'latar':
          return hero.backgroundId === content.background(text(name, first, 'id latar')).id;
        case 'flag':
          return state.flags[flagName(name, first)] ?? 0;
        case 'lolos':
          return state.event?.lastCheck === true;
        case 'acak': {
          const min = whole(name, first, -9999);
          const max = whole(name, second, min);
          return nextInt(state.rng, min, max);
        }
        case 'beri_item':
          grantItem(state, content, content.item(text(name, first, 'id item')).id, events);
          return null;
        case 'ambil_item': {
          const itemId = content.item(text(name, first, 'id item')).id;
          if (!consumeCarried(state, itemId)) return false;
          events.push({ type: 'itemRemoved', itemId, reason: 'story' });
          return true;
        }
        case 'beri_koin':
          addCoins(state, whole(name, first, 0), events);
          return null;
        case 'ambil_koin': {
          const taken = Math.min(hero.coins, whole(name, first, 0));
          if (taken > 0) spendCoins(state, taken, events);
          return taken;
        }
        case 'pulih':
          healCombatant(state, HERO_REF, whole(name, first, 0), events);
          return null;
        case 'luka':
          dealDamage(
            state,
            content,
            HERO_REF,
            whole(name, first, 0),
            { pierceShield: true },
            events,
          );
          return null;
        case 'beri_perisai':
          gainShield(state, HERO_REF, whole(name, first, 0), events);
          return null;
        case 'beri_xp':
          addXp(state, content, whole(name, first, 0), events);
          return null;
        case 'set_flag':
          setFlag(flagName(name, first), whole(name, second, -9999));
          return null;
        case 'tambah_flag': {
          const flag = flagName(name, first);
          setFlag(flag, (state.flags[flag] ?? 0) + whole(name, second, -9999));
          return null;
        }
        case 'tamat': {
          if (!state.event) throw new Error('Naskah: tamat() dipanggil di luar event');
          state.event.finale = content.ending(text(name, first, 'id akhir cerita')).id;
          return null;
        }
        default:
          throw new Error(`Naskah memanggil fungsi yang tidak dikenal: ${name}()`);
      }
    },
  };
}

// Jalannya event

function runnerOf(content: ContentIndex) {
  const runner = content.storyRunner;
  if (!runner) {
    throw new Error(
      'Kartu event dibuka tanpa penjalan naskah. Muat konten lewat `loadGameContent` (src/story), atau beri `indexContent` sebuah `StoryRunner`.',
    );
  }
  return runner;
}

/** Catat hasil satu langkah naskah ke state dan event. Hero yang tumbang di tengah cerita mengakhiri run. */
function applyStep(
  state: MutableState,
  content: ContentIndex,
  step: StoryStep,
  events: GameEvent[],
): void {
  const event = state.event;
  if (!event) return;
  event.script = step.saved;
  for (const line of step.lines) {
    const copy = { text: line.text, tags: [...line.tags] };
    event.lines.push(copy);
    events.push({ type: 'eventText', text: copy.text, tags: [...copy.tags] });
  }
  event.choices = step.choices.map((choice) => ({
    index: choice.index,
    text: choice.text,
    tags: [...choice.tags],
  }));
  // Naskah yang hanya menyisakan pilihan terkunci dianggap tamat, supaya pemain tidak pernah terjebak.
  const open = event.choices.some((choice) => !describeChoice(state, content, choice).locked);
  event.ended = step.ended || !open;
  if (event.ended) events.push({ type: 'eventFinished' });

  if (state.hero.hp <= 0) endRun(state, 'lost', events);
}

/** Buka kartu event di `column`: naskahnya berjalan sampai pilihan pertama. */
export function openEvent(
  state: MutableState,
  content: ContentIndex,
  column: number,
  storyId: string,
  events: GameEvent[],
): void {
  const story = content.story(storyId);
  const runner = runnerOf(content);
  state.phase = 'event';
  state.event = {
    column,
    storyId: story.id,
    script: '',
    lines: [],
    choices: [],
    ended: false,
    pendingChoice: null,
    lastCheck: null,
    finale: null,
  };
  events.push({ type: 'eventStarted', column, storyId: story.id });
  // Keacakan bawaan naskah diturunkan dari RNG run, supaya seed yang sama memberi cerita yang sama.
  const seed = nextInt(state.rng, 0, 0x7fffffff);
  const step = runner.begin(story.script, seed, createHost(state, content, events));
  applyStep(state, content, step, events);
}

export type EventAction = Extract<Action, { type: 'chooseEvent' | 'leaveEvent' }>;

export function isEventAction(action: Action): action is EventAction {
  return action.type === 'chooseEvent' || action.type === 'leaveEvent';
}

/** Alasan `action` event tidak sah sekarang, atau `null`. Hanya dipanggil saat `phase` adalah `event`. */
export function checkEventAction(
  state: GameState,
  action: EventAction,
  content: ContentIndex,
): ActionError | null {
  const event = state.event;
  if (!event) return { code: 'not_in_event', message: 'Tidak ada event yang sedang dibuka.' };

  if (action.type === 'leaveEvent') {
    return event.ended
      ? null
      : { code: 'event_not_ended', message: 'Ceritanya belum selesai; ambil salah satu pilihan.' };
  }
  if (event.ended) {
    return { code: 'event_ended', message: 'Ceritanya sudah selesai; lanjutkan perjalanan.' };
  }
  const choice = event.choices.find((candidate) => candidate.index === action.index);
  if (!choice) {
    return {
      code: 'invalid_choice',
      message: `Pilihan ${String(action.index)} tidak ada (yang ada: ${event.choices.map((one) => one.index).join(', ')}).`,
    };
  }
  const info = describeChoice(state, content, choice);
  if (info.locked) {
    return {
      code: 'choice_locked',
      message: `Pilihan itu terkunci: ${info.requirement ?? 'syaratnya belum terpenuhi'}.`,
    };
  }
  return null;
}

/** Lanjutkan naskah dengan pilihan ke-`index`. */
function continueStory(
  state: MutableState,
  content: ContentIndex,
  index: number,
  events: GameEvent[],
): void {
  const event = state.event;
  if (!event) return;
  const story = content.story(event.storyId);
  const step = runnerOf(content).choose(
    story.script,
    event.script,
    index,
    createHost(state, content, events),
  );
  applyStep(state, content, step, events);
}

/** Susunan musuh untuk battle dari event: yang pertama di kolom kartunya, sisanya menyusul di kolom lain. */
function eventLineup(
  column: number,
  monsterIds: readonly string[],
): { main: PendingEnemy; reinforcements: PendingEnemy[] } {
  const [mainId = '', ...others] = monsterIds;
  const free = Array.from({ length: BOARD_COLUMNS }, (_, slot) => slot).filter(
    (slot) => slot !== column,
  );
  const reinforcements = others
    .flatMap((monsterId, at) => {
      const slot = free[at];
      return slot === undefined ? [] : [{ slot, monsterId }];
    })
    .sort((a, b) => a.slot - b.slot);
  return { main: { slot: column, monsterId: mainId }, reinforcements };
}

/** Jalankan action event yang sudah lolos `checkEventAction`. */
export function performEventAction(
  state: MutableState,
  content: ContentIndex,
  action: EventAction,
  events: GameEvent[],
): void {
  const event = state.event;
  if (!event) throw new Error('performEventAction dipanggil di luar event');

  if (action.type === 'leaveEvent') {
    const { column, finale } = event;
    state.event = null;
    state.phase = 'exploring';
    events.push({ type: 'eventClosed' });
    if (finale !== null) {
      state.ending = finale;
      events.push({ type: 'endingReached', endingId: finale });
      endRun(state, 'won', events);
      return;
    }
    advanceBoard(state, content, column, events);
    return;
  }

  const choice = event.choices.find((candidate) => candidate.index === action.index);
  if (!choice) throw new Error(`chooseEvent: pilihan ${action.index} tidak ada`);
  const spec = parseChoiceTags(choice.tags);
  events.push({ type: 'eventChosen', index: choice.index, text: choice.text });

  if (spec.check) {
    event.lastCheck = performSkillCheck(state, content, spec.check.stat, spec.check.dc, events);
  }
  if (spec.battle) {
    // Naskah menunggu: battle dulu, dan baru dilanjutkan kalau hero menang (`resumeEventAfterBattle`).
    for (const monsterId of spec.battle) content.monster(monsterId);
    event.pendingChoice = choice.index;
    beginBattle(
      state,
      content,
      { origin: 'event', column: event.column, ...eventLineup(event.column, spec.battle) },
      events,
    );
    return;
  }
  continueStory(state, content, choice.index, events);
}

/**
 * Hero baru saja menang battle yang dimulai sebuah pilihan event: lanjutkan
 * naskah dengan pilihan yang menunggu itu.
 */
export function resumeEventAfterBattle(
  state: MutableState,
  content: ContentIndex,
  events: GameEvent[],
): void {
  const event = state.event;
  if (!event || event.pendingChoice === null) return;
  const index = event.pendingChoice;
  event.pendingChoice = null;
  continueStory(state, content, index, events);
}
