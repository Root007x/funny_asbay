import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameLoop } from '../../src/game/core/GameLoop';

/** Runs the loop for ten seconds of made-up time on a screen of this many frames a second. */
function stepsIn10Seconds(fps: number, onStep = () => {}, onFrame: (second: number) => void = () => {}): number {
  let now = 0;
  let next: (() => void) | null = null;
  vi.stubGlobal('performance', { now: () => now });
  vi.stubGlobal('requestAnimationFrame', (callback: () => void) => {
    next = callback;
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', () => (next = null));
  vi.stubGlobal('window', { setInterval: () => 1 });
  let steps = 0;
  const step = () => {
    onStep();
    steps++;
  };
  const loop = new GameLoop({ frame: () => {}, step, draw: () => {} });
  loop.start();
  for (let i = 1; i <= fps * 10; i++) {
    now = (i * 1000) / fps;
    onFrame(now / 1000);
    try {
      next!();
    } catch {
      // The browser reports it and asks for the next frame all the same.
    }
  }
  loop.stop();
  return steps;
}

describe('GameLoop', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([20, 30, 60, 75, 144, 240])('takes the same steps on a screen of %i frames a second', (fps) => {
    expect(Math.abs(stepsIn10Seconds(fps) - 600)).toBeLessThanOrEqual(1);
  });

  it('does not make up for steps that failed', () => {
    let failing = true;
    const most = stepsIn10Seconds(
      60,
      () => {
        if (failing) throw new Error('broken');
      },
      (second) => (failing = second < 5),
    );
    // Five good seconds, and at most the quarter of a second any stall may cost.
    expect(most).toBeLessThanOrEqual(5 * 60 + 16);
  });
});
