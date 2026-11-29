import type { Container } from 'pixi.js';

/**
 * Hancurkan sebuah tampilan beserta seluruh isinya.
 *
 * Opsi `context` dan `style` wajib ada. Tanpa keduanya, Pixi tetap menahan
 * data gambar tiap Graphics dan gaya tiap Text walau objeknya sudah
 * dihancurkan, sehingga memori bertambah terus selama game dimainkan.
 * Tekstur sengaja tidak dihancurkan karena dipakai bersama lewat pemuat aset.
 */
export function destroyView(view: Container): void {
  view.destroy({ children: true, context: true, style: true });
}
