import { expect, test } from '@playwright/test';
import { EVENT_IDS, openManual, watchErrors } from './helpers';
import { playRun } from './playRun';

/** Whether the first event left anything on the street. */
const leftovers = () => {
  const { events, props } = window.game!.game;
  return { actors: events.actors.length, solids: events.solids.length, props: props.borrowed };
};

for (const id of EVENT_IDS) {
  test(`${id} can be won, can be lost, and cleans up after itself`, async ({ page }) => {
    const noErrors = watchErrors(page);
    for (const { seed, lazy } of [
      { seed: 3, lazy: false },
      { seed: 21, lazy: false },
      { seed: 3, lazy: true },
    ]) {
      await openManual(page, `scene=play&event=${id}&seed=${seed}`);
      const { log } = await page.evaluate(playRun, { steps: 2700, stopAfterEvent: true, lazy });
      const phases = log.filter((entry) => entry.event === id).map((entry) => entry.phase);
      expect(phases, `seed ${seed}`).toEqual(['announce', lazy ? 'lost' : 'won']);
      // The bouncing pointer always stays borrowed.
      expect(await page.evaluate(leftovers)).toEqual({ actors: 0, solids: 0, props: ['marker'] });
    }
    noErrors();
  });
}

test('fifteen minutes: every event comes once in the first twelve, 45 to 61 seconds apart', async ({ page }) => {
  const noErrors = watchErrors(page);
  await openManual(page, 'scene=play&seed=11');
  const { log } = await page.evaluate(playRun, { steps: 60 * 60 * 15 });
  const starts = log.filter((entry) => entry.phase === 'announce');
  expect(new Set(starts.slice(0, 12).map((entry) => entry.event)).size).toBe(12);
  starts.forEach((entry, i) => {
    const gap = Number(entry.t) - (i ? Number(starts[i - 1].t) : 0);
    expect(gap).toBeGreaterThanOrEqual(45);
    expect(gap).toBeLessThanOrEqual(61);
  });
  noErrors();
});
