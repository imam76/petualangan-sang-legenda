import { describe, expect, test } from 'bun:test';
import { DESIGN_HEIGHT, DESIGN_WIDTH, fitDesignToScreen } from './layout';

describe('fitDesignToScreen', () => {
  test('layar 16:9 terisi penuh tanpa sisa', () => {
    expect(fitDesignToScreen(1920, 1080)).toEqual({ scale: 1, x: 0, y: 0 });
    expect(fitDesignToScreen(1280, 720)).toEqual({ scale: 1280 / 1920, x: 0, y: 0 });
  });

  test('layar lebih lebar (HP landscape) menyisakan ruang di kiri dan kanan', () => {
    const fit = fitDesignToScreen(844, 390);
    expect(fit.scale).toBeCloseTo(390 / 1080);
    expect(fit.y).toBeCloseTo(0);
    expect(fit.x).toBeCloseTo((844 - 1920 * (390 / 1080)) / 2);
    expect(fit.x).toBeGreaterThan(0);
  });

  test('layar lebih tinggi (HP portrait) menyisakan ruang di atas dan bawah', () => {
    const fit = fitDesignToScreen(390, 844);
    expect(fit.scale).toBeCloseTo(390 / 1920);
    expect(fit.x).toBeCloseTo(0);
    expect(fit.y).toBeCloseTo((844 - 1080 * (390 / 1920)) / 2);
    expect(fit.y).toBeGreaterThan(0);
  });

  test('bidang desain selalu muat utuh dan proporsinya tetap', () => {
    const screens = [
      [320, 568],
      [568, 320],
      [1024, 768],
      [2560, 1080],
      [3840, 2160],
      [500, 500],
    ] as const;
    for (const [width, height] of screens) {
      const fit = fitDesignToScreen(width, height);
      const drawnWidth = DESIGN_WIDTH * fit.scale;
      const drawnHeight = DESIGN_HEIGHT * fit.scale;
      expect(drawnWidth).toBeLessThanOrEqual(width + 1e-9);
      expect(drawnHeight).toBeLessThanOrEqual(height + 1e-9);
      expect(drawnWidth / drawnHeight).toBeCloseTo(16 / 9);
      // Menyentuh minimal satu pasang tepi layar, dan berada di tengah.
      expect(Math.min(width - drawnWidth, height - drawnHeight)).toBeCloseTo(0);
      expect(fit.x * 2 + drawnWidth).toBeCloseTo(width);
      expect(fit.y * 2 + drawnHeight).toBeCloseTo(height);
    }
  });

  test('ukuran layar nol atau tidak sah tidak menghasilkan NaN', () => {
    for (const [width, height] of [
      [0, 0],
      [0, 600],
      [800, 0],
      [-1, 600],
      [Number.NaN, 600],
    ] as const) {
      expect(fitDesignToScreen(width, height)).toEqual({ scale: 0, x: 0, y: 0 });
    }
  });
});
