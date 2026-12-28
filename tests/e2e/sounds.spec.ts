import { expect, test } from '@playwright/test';
import { EVENT_IDS, openManual } from './helpers';

const ACTIONS = [
  ...['tock', 'reel', 'ring', 'answer', 'found', 'open', 'honk', 'paper', 'beep', 'flash', 'creak', 'pass'],
  ...['bonk', 'cluck', 'drone', 'unplug', 'burst', 'wrong', 'reset', 'bat', 'right', 'beat', 'boo', 'clap'],
];

test('every event sound can be heard, does not clip, and is like no other', async ({ page }) => {
  await openManual(page, 'scene=play');
  const peaks = await page.evaluate(
    async ({ openings, actions }) => {
      const render = async (name: string, play: (sound: InstanceType<typeof SoundSystem>) => void) => {
        const context = new OfflineAudioContext(1, 44_100 * 2.5, 44_100);
        const sound = new SoundSystem(() => context);
        sound.start();
        play(sound);
        const samples = (await context.startRendering()).getChannelData(0);
        let peak = 0;
        let print = 0;
        samples.forEach((v, i) => {
          peak = Math.max(peak, Math.abs(v));
          print += Math.abs(v) * ((i % 997) + 1);
        });
        return { name, peak, print: print.toFixed(3) };
      };
      const { SoundSystem } = window.game!;
      type Action = Parameters<InstanceType<typeof SoundSystem>['act']>[0];
      return Promise.all([
        ...openings.map((id) => render(id, (s) => s.opening(id))),
        ...actions.map((name) => render(name, (s) => s.act(name as Action))),
        render('prize', (s) => s.prize()),
        render('pity', (s) => s.pity()),
      ]);
    },
    { openings: [...EVENT_IDS], actions: ACTIONS },
  );
  expect(peaks).toHaveLength(38);
  for (const { name, peak } of peaks) {
    expect(peak, `${name} is silent`).toBeGreaterThan(0.02);
    expect(peak, `${name} clips`).toBeLessThan(1);
  }
  expect(new Set(peaks.map((p) => p.print)).size).toBe(peaks.length);
});
