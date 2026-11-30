import { isFlagName } from './condition';
import type { ContentIndex } from './content';
import { EQUIP_SLOTS, PORTRAIT_LAYERS, SAVE_VERSION } from './rules';
import type { GameSession } from './session';
import type { GameState } from './state';

/**
 * Simpan dan lanjutkan run (#26). `GameState` sudah berupa data polos aman JSON,
 * jadi save hanyalah state itu dibungkus nomor versi skema. Membaca save tidak
 * pernah melempar error: save yang rusak, terlalu baru, atau tidak cocok dengan
 * konten sekarang dilaporkan sebagai hasil, dan pemanggil memutuskan apa yang
 * ditampilkan.
 *
 * Mengubah bentuk `GameState` berarti menaikkan `SAVE_VERSION` dan menambah
 * satu migrasi di `SAVE_MIGRATIONS` yang mengubah state versi lama ke versi
 * berikutnya.
 */

/** Tempat save disimpan. Browser memakai localStorage; Electron dan Android menyusul di M9. */
export interface SaveStore {
  /** Isi save terakhir, atau `null` kalau belum ada. */
  read(): Promise<string | null>;
  write(data: string): Promise<void>;
  clear(): Promise<void>;
}

/** Penyimpanan di memori, untuk test. */
export class MemorySaveStore implements SaveStore {
  data: string | null;
  constructor(initial: string | null = null) {
    this.data = initial;
  }
  async read(): Promise<string | null> {
    return this.data;
  }
  async write(data: string): Promise<void> {
    this.data = data;
  }
  async clear(): Promise<void> {
    this.data = null;
  }
}

/** Ubah state versi `from` menjadi state versi `from + 1`. */
export interface SaveMigration {
  readonly from: number;
  readonly migrate: (state: unknown) => unknown;
}

/**
 * Migrasi yang dikenal, urut menurut versi.
 * - 1 ke 2: cerita masuk (M4). State mendapat event, flag, beat, akhir cerita,
 *   baris cerita di papan, dan asal battle. Run lama tidak punya cerita yang
 *   sedang berjalan, jadi semuanya diisi kosong.
 */
export const SAVE_MIGRATIONS: readonly SaveMigration[] = [
  {
    from: 1,
    migrate: (state) => {
      if (!isRecord(state)) return state;
      const board = isRecord(state.board) ? { ...state.board, storyRow: null } : state.board;
      const battle = isRecord(state.battle) ? { ...state.battle, origin: 'board' } : state.battle;
      return { ...state, board, battle, event: null, flags: {}, beats: [], ending: null };
    },
  },
];

/** Penanda supaya file lain di folder penyimpanan tidak salah dibaca sebagai save game ini. */
const SAVE_MARKER = 'petualangan-sang-legenda';

export function serializeSave(state: GameState): string {
  return JSON.stringify({ game: SAVE_MARKER, version: SAVE_VERSION, state });
}

export type SaveProblem =
  /** Tidak ada save. */
  | 'empty'
  /** Bukan JSON, atau bukan save game ini. */
  | 'corrupt'
  /** Dibuat versi game yang lebih baru. */
  | 'too_new'
  /** Versi lama yang tidak punya migrasi. */
  | 'no_migration'
  /** Bentuknya sah tetapi isinya tidak cocok dengan konten atau aturan sekarang. */
  | 'invalid';

export interface LoadFailure {
  readonly ok: false;
  readonly problem: SaveProblem;
  readonly message: string;
}

export type LoadResult =
  | { readonly ok: true; readonly state: GameState; readonly migratedFrom: number | null }
  | LoadFailure;

const fail = (problem: SaveProblem, message: string): LoadFailure => ({
  ok: false,
  problem,
  message,
});

/**
 * Naikkan `state` dari `version` ke `target` satu migrasi demi satu. Mengembalikan
 * state hasilnya, atau alasan kenapa tidak bisa.
 */
export function migrateSave(
  version: number,
  state: unknown,
  migrations: readonly SaveMigration[] = SAVE_MIGRATIONS,
  target: number = SAVE_VERSION,
): { readonly ok: true; readonly state: unknown } | LoadFailure {
  if (!Number.isInteger(version) || version < 1) {
    return fail('corrupt', `Nomor versi save tidak sah: ${String(version)}.`);
  }
  if (version > target) {
    return fail(
      'too_new',
      `Save ini dibuat versi game yang lebih baru (skema ${version}, game ini memahami sampai ${target}).`,
    );
  }
  let current = state;
  for (let at = version; at < target; at++) {
    const migration = migrations.find((candidate) => candidate.from === at);
    if (!migration) {
      return fail('no_migration', `Tidak ada migrasi dari skema ${at} ke ${at + 1}.`);
    }
    current = migration.migrate(current);
  }
  return { ok: true, state: current };
}

/** Baca save dari teks. Tidak pernah melempar error. */
export function parseSave(
  raw: string | null,
  content: ContentIndex,
  migrations: readonly SaveMigration[] = SAVE_MIGRATIONS,
  target: number = SAVE_VERSION,
): LoadResult {
  if (raw === null || raw === '') return fail('empty', 'Belum ada save.');
  let envelope: unknown;
  try {
    envelope = JSON.parse(raw);
  } catch {
    return fail('corrupt', 'Save bukan JSON yang sah.');
  }
  if (!isRecord(envelope) || envelope.game !== SAVE_MARKER || !('state' in envelope)) {
    return fail('corrupt', 'Berkas ini bukan save Petualangan Sang Legenda.');
  }
  const migrated = migrateSave(envelope.version as number, envelope.state, migrations, target);
  if (!migrated.ok) return migrated;

  try {
    const problem = findStateProblem(migrated.state, content);
    if (problem) return fail('invalid', `Save tidak bisa dipakai: ${problem}`);
  } catch (error) {
    return fail('invalid', `Save tidak bisa diperiksa: ${String(error)}`);
  }
  return {
    ok: true,
    state: migrated.state as GameState,
    migratedFrom: envelope.version === target ? null : (envelope.version as number),
  };
}

// Pemeriksaan isi

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const isInt = (value: unknown, min = 0): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= min;

const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((entry) => typeof entry === 'string');

/**
 * Periksa bentuk dan rujukan sebuah state yang dibaca dari save. Mengembalikan
 * satu kalimat tentang masalah pertama yang ditemukan, atau `null` kalau state
 * sah. Yang dijaga: tipe tiap bagian, id yang harus ada di konten, dan keterkaitan
 * antara fase dan isi state (battle hanya saat `battle`, toko hanya saat `shop`, event
 * hanya saat `event` atau battle yang dimulainya).
 */
export function findStateProblem(value: unknown, content: ContentIndex): string | null {
  if (!isRecord(value)) return 'state bukan objek';
  const db = content.db;
  const ids = (list: readonly { readonly id: string }[]) => new Set(list.map((def) => def.id));
  const cards = ids(db.cards);
  const monsters = ids(db.monsters);
  const items = ids(db.items);
  const skills = ids(db.skills);
  const statuses = ids(db.statuses);
  const perks = ids(db.perks);

  if (typeof value.seed !== 'string') return 'seed bukan teks';
  const rng = value.rng;
  if (!isRecord(rng) || !['a', 'b', 'c', 'd'].every((key) => typeof rng[key] === 'number')) {
    return 'rng tidak lengkap';
  }
  if (!['exploring', 'battle', 'shop', 'event', 'ended'].includes(value.phase as string)) {
    return `fase tidak dikenal: ${String(value.phase)}`;
  }
  if (!(value.outcome === null || value.outcome === 'won' || value.outcome === 'lost')) {
    return 'outcome tidak sah';
  }
  if (!db.regions.some((region) => region.id === value.regionId)) {
    return `wilayah tidak ada di konten: ${String(value.regionId)}`;
  }
  if (!isInt(value.depth)) return 'depth bukan bilangan bulat';

  // Papan
  const board = value.board;
  if (!isRecord(board) || !Array.isArray(board.rows) || !Array.isArray(board.deck)) {
    return 'papan tidak lengkap';
  }
  for (const row of [...board.rows, ...board.deck]) {
    if (!Array.isArray(row)) return 'baris papan bukan daftar';
    for (const cardId of row) {
      if (cardId !== null && (typeof cardId !== 'string' || !cards.has(cardId))) {
        return `kartu tidak ada di konten: ${String(cardId)}`;
      }
    }
  }
  if (board.storyRow !== null && typeof board.storyRow !== 'string') {
    return 'penanda baris cerita tidak sah';
  }

  // Cerita
  const flags = value.flags;
  if (!isRecord(flags)) return 'flag cerita tidak ada';
  for (const [name, amount] of Object.entries(flags)) {
    if (!isFlagName(name) || typeof amount !== 'number' || !Number.isInteger(amount)) {
      return `flag cerita tidak sah: ${name}`;
    }
  }
  if (!isStringList(value.beats)) return 'daftar beat cerita tidak ada';
  if (value.ending !== null && !db.endings.some((ending) => ending.id === value.ending)) {
    return `akhir cerita tidak ada di konten: ${String(value.ending)}`;
  }

  // Hero
  const hero = value.hero;
  if (!isRecord(hero)) return 'hero tidak ada';
  if (typeof hero.name !== 'string') return 'nama hero bukan teks';
  for (const key of ['hp', 'maxHp', 'shield', 'coins', 'xp', 'perkPoints', 'column']) {
    if (!isInt(hero[key])) return `hero.${key} bukan bilangan bulat`;
  }
  if (!isInt(hero.level, 1)) return 'hero.level bukan bilangan bulat';
  if ((hero.maxHp as number) < 1 || (hero.hp as number) > (hero.maxHp as number)) {
    return 'HP hero di luar batas';
  }
  if (hero.classId !== null && !db.classes.some((def) => def.id === hero.classId)) {
    return `kelas tidak ada di konten: ${String(hero.classId)}`;
  }
  if (hero.backgroundId !== null && !db.backgrounds.some((def) => def.id === hero.backgroundId)) {
    return `latar belakang tidak ada di konten: ${String(hero.backgroundId)}`;
  }
  const portrait = hero.portrait;
  if (portrait !== null) {
    if (!isRecord(portrait)) return 'portrait tidak sah';
    for (const layer of PORTRAIT_LAYERS) {
      const part = db.portraitParts.find((def) => def.id === portrait[layer]);
      if (!part || part.layer !== layer) return `portrait lapis ${layer} tidak sah`;
    }
  }
  const stats = hero.stats;
  if (
    !isRecord(stats) ||
    !['strength', 'agility', 'wit', 'charisma'].every((key) => isInt(stats[key]))
  ) {
    return 'stat hero tidak lengkap';
  }
  const checkIds = (field: string, list: unknown, known: Set<string>) => {
    if (!isStringList(list)) return `hero.${field} bukan daftar id`;
    const missing = list.find((id) => !known.has(id));
    return missing === undefined ? null : `hero.${field} memuat id yang tidak ada: ${missing}`;
  };
  for (const [field, known] of [
    ['items', items],
    ['bag', items],
    ['consumables', items],
    ['skills', skills],
    ['perks', perks],
  ] as const) {
    const problem = checkIds(field, hero[field], known);
    if (problem) return problem;
  }
  const equipment = hero.equipment;
  if (!isRecord(equipment)) return 'equipment hero tidak ada';
  for (const slot of EQUIP_SLOTS) {
    const id = equipment[slot];
    if (id !== null && (typeof id !== 'string' || !items.has(id))) {
      return `equipment.${slot} tidak ada di konten: ${String(id)}`;
    }
  }
  const heroStatusProblem = checkStatuses(hero.statuses, statuses);
  if (heroStatusProblem) return `hero: ${heroStatusProblem}`;

  // Keterkaitan fase dan isi
  const phase = value.phase;
  if ((phase === 'battle') !== (value.battle !== null)) {
    return 'battle harus terisi tepat saat fase battle';
  }
  if ((phase === 'shop') !== (value.shop !== null)) {
    return 'toko harus terisi tepat saat fase shop';
  }
  const eventBattle = isRecord(value.battle) && value.battle.origin === 'event';
  if ((phase === 'event' || eventBattle) !== (value.event !== null)) {
    return 'event harus terisi tepat saat fase event, atau saat battle yang dimulai sebuah event';
  }
  if (phase === 'ended' && value.outcome === null) return 'run berakhir tanpa hasil';

  if (isRecord(value.battle)) {
    const battle = value.battle;
    if (battle.origin !== 'board' && battle.origin !== 'event') return 'asal battle tidak sah';
    for (const key of ['column', 'round', 'actionsLeft', 'tempShield']) {
      if (!isInt(battle[key])) return `battle.${key} bukan bilangan bulat`;
    }
    if (!isRecord(battle.cooldowns)) return 'battle.cooldowns tidak ada';
    if (!Array.isArray(battle.enemies) || !Array.isArray(battle.reinforcements)) {
      return 'daftar musuh battle tidak ada';
    }
    for (const enemy of battle.enemies) {
      if (
        !isRecord(enemy) ||
        typeof enemy.monsterId !== 'string' ||
        !monsters.has(enemy.monsterId)
      ) {
        return `musuh tidak ada di konten: ${isRecord(enemy) ? String(enemy.monsterId) : 'bukan objek'}`;
      }
      if (
        !isInt(enemy.slot) ||
        !isInt(enemy.hp) ||
        !isInt(enemy.maxHp) ||
        !isRecord(enemy.intent)
      ) {
        return 'data musuh tidak lengkap';
      }
      const enemyStatusProblem = checkStatuses(enemy.statuses, statuses);
      if (enemyStatusProblem) return `musuh: ${enemyStatusProblem}`;
    }
    for (const pending of battle.reinforcements) {
      if (
        !isRecord(pending) ||
        typeof pending.monsterId !== 'string' ||
        !monsters.has(pending.monsterId)
      ) {
        return 'bala bantuan tidak ada di konten';
      }
    }
  }

  if (isRecord(value.shop)) {
    const shop = value.shop;
    if (!isInt(shop.column) || !Array.isArray(shop.stock)) return 'toko tidak lengkap';
    for (const entry of shop.stock) {
      if (!isRecord(entry) || typeof entry.itemId !== 'string' || !items.has(entry.itemId)) {
        return 'stok toko memuat item yang tidak ada di konten';
      }
    }
  }

  if (value.event !== null) {
    const event = value.event;
    if (!isRecord(event)) return 'event tidak sah';
    if (!isInt(event.column)) return 'event.column bukan bilangan bulat';
    if (!db.stories.some((story) => story.id === event.storyId)) {
      return `naskah tidak ada di konten: ${String(event.storyId)}`;
    }
    if (typeof event.script !== 'string' || typeof event.ended !== 'boolean') {
      return 'keadaan naskah event tidak lengkap';
    }
    const isTextWithTags = (entry: unknown) =>
      isRecord(entry) && typeof entry.text === 'string' && isStringList(entry.tags);
    if (!Array.isArray(event.lines) || !event.lines.every(isTextWithTags)) {
      return 'teks event tidak sah';
    }
    if (
      !Array.isArray(event.choices) ||
      !event.choices.every((choice) => isTextWithTags(choice) && isInt(choice.index))
    ) {
      return 'pilihan event tidak sah';
    }
    if (event.pendingChoice !== null && !isInt(event.pendingChoice)) {
      return 'pilihan event yang menunggu battle tidak sah';
    }
    if (event.lastCheck !== null && typeof event.lastCheck !== 'boolean') {
      return 'hasil skill check event tidak sah';
    }
    if (event.finale !== null && !db.endings.some((ending) => ending.id === event.finale)) {
      return `akhir cerita tidak ada di konten: ${String(event.finale)}`;
    }
  }

  if (value.perkOffer !== null) {
    const problem = checkIds('perkOffer', value.perkOffer, perks);
    if (problem) return problem.replace('hero.', '');
  }
  if (
    !isRecord(value.stats) ||
    !isInt(value.stats.cardsTaken) ||
    !isInt(value.stats.monstersDefeated)
  ) {
    return 'ringkasan run tidak lengkap';
  }
  return null;
}

function checkStatuses(value: unknown, known: Set<string>): string | null {
  if (!Array.isArray(value)) return 'daftar status tidak ada';
  for (const status of value) {
    if (!isRecord(status) || typeof status.id !== 'string' || !known.has(status.id)) {
      return `status tidak ada di konten: ${isRecord(status) ? String(status.id) : 'bukan objek'}`;
    }
    if (!isInt(status.potency, 1) || !isInt(status.duration, 1))
      return 'potensi atau durasi status tidak sah';
  }
  return null;
}

/**
 * Simpan otomatis tiap action yang diterima sebuah sesi. Run yang sudah
 * berakhir menghapus save-nya, jadi "Lanjutkan" tidak pernah menawarkan run
 * yang sudah selesai. Penulisan berurutan dan yang terbaru selalu menang,
 * walau penyimpanannya lambat.
 */
export class AutoSaver {
  readonly #store: SaveStore;
  readonly #onError: (error: unknown) => void;
  #writing = false;
  #queued: { readonly data: string | null } | null = null;
  #idle: Promise<void> = Promise.resolve();

  constructor(store: SaveStore, onError: (error: unknown) => void = () => {}) {
    this.#store = store;
    this.#onError = onError;
  }

  /** Mulai menyimpan tiap action sesi ini. Mengembalikan fungsi untuk berhenti. */
  attach(session: GameSession): () => void {
    return session.subscribe((state) => {
      this.save(state);
    });
  }

  /** Simpan `state` (atau hapus save kalau run sudah berakhir). */
  save(state: GameState): void {
    this.#enqueue(state.phase === 'ended' ? null : serializeSave(state));
  }

  /** Hapus save, misalnya sesudah save yang rusak dibuang. */
  clear(): void {
    this.#enqueue(null);
  }

  /** Selesai kalau semua penulisan yang sudah diminta tuntas. Untuk test dan penutupan. */
  flush(): Promise<void> {
    return this.#idle;
  }

  #enqueue(data: string | null): void {
    this.#queued = { data };
    if (this.#writing) return;
    this.#writing = true;
    this.#idle = this.#drain();
  }

  async #drain(): Promise<void> {
    while (this.#queued) {
      const { data } = this.#queued;
      this.#queued = null;
      try {
        if (data === null) await this.#store.clear();
        else await this.#store.write(data);
      } catch (error) {
        this.#onError(error);
      }
    }
    this.#writing = false;
  }
}
