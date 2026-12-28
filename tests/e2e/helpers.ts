import { expect, type Page } from '@playwright/test';

/** Fails the test on any error the page throws. Call the result at the end. */
export function watchErrors(page: Page): () => void {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return () => expect(errors).toEqual([]);
}

/** Opens the game with its loop stopped: the test takes every step itself. */
export async function openManual(page: Page, query: string): Promise<void> {
  await page.goto(`/?manual=1&render=cheap&${query}`);
  // The game starts as the page loads, so a missing handle means that it failed.
  await page.waitForFunction(() => window.game !== undefined, null, { timeout: 15_000 });
}

/** The random events, in the order they join the hat. */
export const EVENT_IDS = [
  ...['returnDate', 'leaderCall', 'suitcase', 'newsVan', 'press', 'gate'],
  ...['convoy', 'announce', 'rumour', 'countdown', 'gatekeeper', 'speech'],
] as const;
