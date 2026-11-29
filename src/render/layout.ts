/** Resolusi desain: semua scene digambar pada bidang landscape 16:9 ini. */
export const DESIGN_WIDTH = 1920;
export const DESIGN_HEIGHT = 1080;

export interface ScreenFit {
  /** Pengali dari ukuran desain ke piksel layar. */
  readonly scale: number;
  /** Letak pojok kiri atas bidang desain di layar. */
  readonly x: number;
  readonly y: number;
}

/**
 * Skala terbesar yang membuat bidang desain muat utuh di layar, lalu
 * ditengahkan. Sisa layar di kiri-kanan atau atas-bawah dibiarkan kosong,
 * jadi proporsi tampilan tidak pernah berubah.
 */
export function fitDesignToScreen(screenWidth: number, screenHeight: number): ScreenFit {
  if (!(screenWidth > 0) || !(screenHeight > 0)) {
    return { scale: 0, x: 0, y: 0 };
  }
  const scale = Math.min(screenWidth / DESIGN_WIDTH, screenHeight / DESIGN_HEIGHT);
  return {
    scale,
    x: (screenWidth - DESIGN_WIDTH * scale) / 2,
    y: (screenHeight - DESIGN_HEIGHT * scale) / 2,
  };
}
