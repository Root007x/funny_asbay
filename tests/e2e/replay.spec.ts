import { readFileSync, writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { EVENT_IDS, openManual, watchErrors } from './helpers';
import { playRun, type RunOptions, type Trace } from './playRun';

/**
 * The same seed and the same keys must give the same run, second by second. The first traces were recorded from
 * the game as it was before React and TypeScript.
 *
 * After a wanted change to the rules, let the robot play them again: npm run test:record
 */
const RECORD = process.env.RECORD_TRACES === '1';

const RUNS: Record<string, RunOptions & { query: string }> = {
  'endless-a': { query: 'seed=2', steps: 18_000 },
  'endless-b': { query: 'seed=7', steps: 18_000 },
};
for (const id of EVENT_IDS) {
  RUNS[`event-${id}`] = { query: `seed=3&event=${id}`, steps: 2700, stopAfterEvent: true };
  RUNS[`ignored-${id}`] = { query: `seed=8&event=${id}`, steps: 2700, stopAfterEvent: true, lazy: true };
}

for (const [name, { query, ...options }] of Object.entries(RUNS)) {
  test(`${name} plays out as recorded`, async ({ page }) => {
    const noErrors = watchErrors(page);
    const file = new URL(`./traces/${name}.json`, import.meta.url);
    await openManual(page, `scene=play&${query}`);
    if (RECORD) {
      const trace: Trace = { query, ...(await page.evaluate(playRun, options)) };
      writeFileSync(file, `${JSON.stringify(trace, null, 1)}\n`);
      return noErrors();
    }

    const trace = JSON.parse(readFileSync(file, 'utf8')) as Trace;
    const now = await page.evaluate(playRun, { inputs: trace.inputs });
    const first = trace.samples.findIndex((s, i) => s !== now.samples[i]);
    // The first second that differs says much more than a long list of them.
    if (first >= 0) expect(now.samples[first], `second ${first + 1}`).toBe(trace.samples[first]);
    expect(now.samples).toHaveLength(trace.samples.length);
    expect(now.sounds).toEqual(trace.sounds);
    expect(now.log).toEqual(trace.log);
    noErrors();
  });
}
