/**
 * Versi "boleh diubah" dari tipe state yang readonly.
 * Hanya dipakai di dalam core, pada salinan state yang sedang diproses satu action.
 */
export type Draft<T> = T extends readonly (infer U)[]
  ? Draft<U>[]
  : T extends object
    ? { -readonly [K in keyof T]: Draft<T[K]> }
    : T;

/**
 * Salin state lewat JSON. Ini sengaja: state yang tersimpan di memori selalu
 * sama persis dengan bentuknya setelah disimpan ke JSON, jadi save/load dan
 * kiriman lewat jaringan tidak bisa menghasilkan state yang berbeda.
 */
export function cloneAsDraft<T>(value: T): Draft<T> {
  return JSON.parse(JSON.stringify(value)) as Draft<T>;
}
