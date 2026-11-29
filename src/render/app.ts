import { Application, Container } from 'pixi.js';
import { fitDesignToScreen } from './layout';
import { COLORS } from './theme';
import { setTextResolution } from './ui';

export interface GameApp {
  readonly app: Application;
  /** Wadah semua scene. Koordinat di dalamnya memakai resolusi desain. */
  readonly world: Container;
}

/**
 * Buat kanvas Pixi seukuran jendela, dengan `world` yang selalu diskalakan
 * supaya bidang desain muat utuh dan berada di tengah.
 */
export async function createGameApp(parent: HTMLElement): Promise<GameApp> {
  const app = new Application();
  await app.init({
    background: COLORS.letterbox,
    antialias: true,
    autoDensity: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    width: window.innerWidth,
    height: window.innerHeight,
  });
  parent.appendChild(app.canvas);

  if (import.meta.env.DEV) {
    // Dibaca ekstensi PixiJS DevTools untuk memeriksa isi scene saat pengembangan.
    (globalThis as { __PIXI_APP__?: Application }).__PIXI_APP__ = app;
  }

  const world = new Container();
  app.stage.addChild(world);

  const relayout = () => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    app.renderer.resize(width, height);
    const fit = fitDesignToScreen(width, height);
    world.scale.set(fit.scale);
    world.position.set(fit.x, fit.y);
    // Teks digambar setajam piksel layar, juga saat bidang desain diperbesar (dibatasi 3x).
    const sharpness = app.renderer.resolution * Math.max(1, fit.scale);
    setTextResolution(Math.min(3, Math.ceil(sharpness * 4) / 4));
  };
  window.addEventListener('resize', relayout);
  relayout();

  return { app, world };
}
