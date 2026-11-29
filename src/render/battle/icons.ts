import { Graphics } from 'pixi.js';
import type { IntentIcon } from './describe';

/**
 * Ikon niat musuh, digambar di sekitar titik (0, 0) dengan tinggi sekitar
 * 100. Bentuknya berbeda jauh supaya jenis aksi terbaca tanpa warna.
 */
export function drawIntentIcon(icon: IntentIcon, color: number, ink: number): Graphics {
  const g = new Graphics();
  switch (icon) {
    case 'attack':
      drawSword(g, color, ink, 1);
      break;
    case 'heavy':
      // Latar bergerigi di belakang pedang besar: serangan yang berbahaya.
      g.star(0, 0, 9, 54, 38).fill({ color, alpha: 0.35 });
      drawSword(g, color, ink, 0.85);
      break;
    case 'windup':
      // Jam pasir: tenaga sedang dikumpulkan.
      g.rect(-30, -50, 60, 8).fill(color);
      g.rect(-30, 42, 60, 8).fill(color);
      g.poly([-24, -42, 24, -42, 0, 0]).fill(color);
      g.poly([-24, 42, 24, 42, 0, 0]).fill(color);
      g.poly([-12, 36, 12, 36, 0, 20]).fill(ink);
      break;
    case 'defend':
      g.poly([-38, -46, 38, -46, 38, 2, 0, 50, -38, 2]).fill(color);
      g.poly([-22, -30, 22, -30, 22, -4, 0, 26, -22, -4]).stroke({ color: ink, width: 6 });
      break;
    case 'status':
      // Tetesan.
      g.poly([-24, 6, 0, -48, 24, 6]).fill(color);
      g.circle(0, 14, 28).fill(color);
      g.circle(-9, 10, 7).fill({ color: ink, alpha: 0.5 });
      break;
    case 'summon':
      // Gerbang berpendar dengan tanda tambah.
      g.circle(0, 0, 44).stroke({ color, width: 7 });
      g.circle(0, 0, 30).stroke({ color, width: 3, alpha: 0.6 });
      g.rect(-5, -20, 10, 40).fill(color);
      g.rect(-20, -5, 40, 10).fill(color);
      break;
    case 'stunned':
      // Tiga bintang berputar: pusing.
      g.star(0, -30, 5, 16, 7).fill(color);
      g.star(-30, 22, 5, 16, 7).fill(color);
      g.star(30, 22, 5, 16, 7).fill(color);
      break;
  }
  return g;
}

function drawSword(g: Graphics, color: number, ink: number, scale: number): void {
  const s = (value: number) => value * scale;
  g.poly([0, s(-52), s(10), s(-36), s(10), s(14), s(-10), s(14), s(-10), s(-36)]).fill(color);
  g.rect(s(-1.5), s(-40), s(3), s(48)).fill({ color: ink, alpha: 0.5 });
  g.rect(s(-26), s(14), s(52), s(9)).fill(color);
  g.rect(s(-5), s(23), s(10), s(22)).fill(color);
  g.circle(0, s(48), s(7)).fill(color);
}

/** Ikon kecil: Perisai sementara dari Bertahan dipisahkan dari Perisai biasa lewat garis putus-putus. */
export function drawTempShieldIcon(color: number, ink: number): Graphics {
  const g = new Graphics();
  g.poly([-38, -46, 38, -46, 38, 2, 0, 50, -38, 2]).stroke({ color, width: 7 });
  g.poly([-20, -28, 20, -28, 20, -4, 0, 24, -20, -4]).fill({ color, alpha: 0.5 });
  g.circle(0, -8, 5).fill(ink);
  return g;
}
