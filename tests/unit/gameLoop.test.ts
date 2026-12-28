import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameLoop } from '../../src/game/core/GameLoop';

/** Runs the loop for ten seconds of made-up time on a screen of this many frames a second. */
function stepsIn10Seconds(fps: number): number {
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
  const loop = new GameLoop({ frame: () => {}, step: () => steps++, draw: () => {} });
  loop.start();
  for (let i = 1; i <= fps * 10; i++) {
    now = (i * 1000) / fps;
    next!();
  }
  loop.stop();
  return steps;
}

describe('GameLoop', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([20, 30, 60, 75, 144, 240])('takes the same steps on a screen of %i frames a second', (fps) => {
    expect(Math.abs(stepsIn10Seconds(fps) - 600)).toBeLessThanOrEqual(1);
  });
});
