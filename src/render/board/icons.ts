import { Graphics } from 'pixi.js';
import type { CardLook } from './describe';

/**
 * Ikon tiap ragam kartu, digambar di sekitar titik (0, 0) dengan tinggi sekitar
 * 100. Bentuknya sengaja berbeda jauh supaya jenis kartu terbaca tanpa warna.
 * `ink` dipakai untuk detail di dalam ikon (mata, tanda tambah, dan sejenisnya).
 */
export function drawIcon(look: CardLook, color: number, ink: number): Graphics {
  const g = new Graphics();
  switch (look) {
    case 'monster':
      drawMonsterHead(g, color, ink);
      break;
    case 'elite':
      drawMonsterHead(g, color, ink);
      g.star(0, -64, 5, 15, 7).fill(color);
      break;
    case 'boss':
      drawMonsterHead(g, color, ink);
      g.poly([-32, -44, -32, -74, -16, -58, 0, -80, 16, -58, 32, -74, 32, -44]).fill(color);
      break;
    case 'potion':
      g.roundRect(-17, -56, 34, 12, 4).fill(color);
      g.rect(-10, -46, 20, 28).fill(color);
      g.circle(0, 10, 36).fill(color);
      g.rect(-5, -8, 10, 36).fill(ink);
      g.rect(-18, 5, 36, 10).fill(ink);
      break;
    case 'shield':
      g.poly([-38, -46, 38, -46, 38, 2, 0, 50, -38, 2]).fill(color);
      g.poly([-22, -30, 22, -30, 22, -4, 0, 26, -22, -4]).stroke({ color: ink, width: 6 });
      break;
    case 'coin':
      g.circle(0, 0, 42).fill(color);
      g.circle(0, 0, 29).stroke({ color: ink, width: 5 });
      g.poly([0, -15, 13, 0, 0, 15, -13, 0]).fill(ink);
      break;
  }
  return g;
}

function drawMonsterHead(g: Graphics, color: number, ink: number): void {
  // Tanduk kiri dan kanan, lalu kepala.
  g.poly([-36, -14, -48, -52, -14, -32]).fill(color);
  g.poly([36, -14, 48, -52, 14, -32]).fill(color);
  g.circle(0, 2, 38).fill(color);
  // Mata dan mulut bergerigi.
  g.poly([-22, -10, -6, -4, -8, 6, -20, 2]).fill(ink);
  g.poly([22, -10, 6, -4, 8, 6, 20, 2]).fill(ink);
  g.poly([-20, 16, -10, 24, 0, 16, 10, 24, 20, 16, 14, 30, -14, 30]).fill(ink);
}

/** Bidak hero di papan, digambar di sekitar titik (0, 0). */
export function drawHeroToken(color: number, outline: number): Graphics {
  return new Graphics()
    .poly([-30, 40, -14, -6, 14, -6, 30, 40])
    .fill(color)
    .stroke({ color: outline, width: 4 })
    .circle(0, -22, 20)
    .fill(color)
    .stroke({ color: outline, width: 4 });
}
