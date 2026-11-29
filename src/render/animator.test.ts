import { describe, expect, test } from 'bun:test';
import { Animator, easeInOutCubic, easeOutCubic, linear } from './animator';

/** Beri kesempatan promise yang sudah selesai untuk menjalankan lanjutannya. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('Animator', () => {
  test('run: kemajuan berjalan dari 0 ke 1 lalu promise selesai', async () => {
    const animator = new Animator();
    const seen: number[] = [];
    let done = false;
    void animator
      .run(100, (progress) => seen.push(progress), linear)
      .then(() => {
        done = true;
      });

    expect(seen).toEqual([0]);
    expect(animator.busy).toBe(true);

    animator.update(25);
    animator.update(25);
    await settle();
    expect(seen).toEqual([0, 0.25, 0.5]);
    expect(done).toBe(false);

    animator.update(80);
    await settle();
    expect(seen.at(-1)).toBe(1);
    expect(done).toBe(true);
    expect(animator.busy).toBe(false);
  });

  test('to: menggerakkan properti dari nilai sekarang ke nilai tujuan', async () => {
    const animator = new Animator();
    const target = { x: 10, y: 100, alpha: 1, label: 'tetap' };
    const done = animator.to(target, { x: 30, alpha: 0 }, 200, linear);

    animator.update(100);
    expect(target).toEqual({ x: 20, y: 100, alpha: 0.5, label: 'tetap' });

    animator.update(100);
    await done;
    expect(target).toEqual({ x: 30, y: 100, alpha: 0, label: 'tetap' });
  });

  test('beberapa animasi berjalan bersamaan dan selesai sendiri-sendiri', async () => {
    const animator = new Animator();
    const order: string[] = [];
    const fast = { v: 0 };
    const slow = { v: 0 };
    void animator.to(fast, { v: 1 }, 50, linear).then(() => order.push('cepat'));
    void animator.to(slow, { v: 1 }, 150, linear).then(() => order.push('lambat'));

    animator.update(50);
    await settle();
    expect(order).toEqual(['cepat']);
    expect(slow.v).toBeCloseTo(1 / 3);
    expect(animator.busy).toBe(true);

    animator.update(100);
    await settle();
    expect(order).toEqual(['cepat', 'lambat']);
  });

  test('animasi berurutan dengan await', async () => {
    const animator = new Animator();
    const target = { x: 0 };
    const sequence = (async () => {
      await animator.to(target, { x: 10 }, 100, linear);
      await animator.wait(50);
      await animator.to(target, { x: 0 }, 100, linear);
    })();

    for (let i = 0; i < 3; i++) {
      animator.update(50);
      await settle();
    }
    expect(target.x).toBe(10);
    for (let i = 0; i < 2; i++) {
      animator.update(50);
      await settle();
    }
    await sequence;
    expect(target.x).toBe(0);
  });

  test('durasi nol langsung ke keadaan akhir', async () => {
    const animator = new Animator();
    const target = { x: 0 };
    await animator.to(target, { x: 5 }, 0);
    expect(target.x).toBe(5);
    expect(animator.busy).toBe(false);
  });

  test('clear membuang animasi tanpa menyelesaikannya', async () => {
    const animator = new Animator();
    const target = { x: 0 };
    let done = false;
    void animator.to(target, { x: 10 }, 100, linear).then(() => {
      done = true;
    });
    animator.update(50);
    animator.clear();
    animator.update(100);
    await settle();
    expect(target.x).toBe(5);
    expect(done).toBe(false);
    expect(animator.busy).toBe(false);
  });

  test('easing dimulai di 0 dan berakhir di 1', () => {
    for (const easing of [linear, easeOutCubic, easeInOutCubic]) {
      expect(easing(0)).toBe(0);
      expect(easing(1)).toBe(1);
      expect(easing(0.5)).toBeGreaterThan(0);
      expect(easing(0.5)).toBeLessThan(1);
    }
  });
});
