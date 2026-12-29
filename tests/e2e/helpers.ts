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

/**
 * Opens the game with its loop stopped: the test takes every step itself. The street is empty of people who have
 * nothing to do with the chase, unless the query asks for a population; population.spec.ts checks that they change
 * nothing.
 */
export async function openManual(page: Page, query: string): Promise<void> {
  const people = query.includes('population=') ? '' : '&population=0';
  await page.goto(`/?manual=1&render=cheap&${query}${people}`);
  // The game starts as the page loads, so a missing handle means that it failed.
  await page.waitForFunction(() => window.game?.game.store.get().loading === false, null, { timeout: 15_000 });
}

/** Clicks the street until the browser has given the game the mouse. The click is also a light attack. */
export async function captureMouse(page: Page): Promise<void> {
  await page.mouse.move(320, 180);
  await expect(async () => {
    if (await page.evaluate(() => document.pointerLockElement === null)) await page.mouse.click(320, 180);
    await expect.poll(() => page.evaluate(() => document.pointerLockElement !== null), { timeout: 400 }).toBe(true);
  }).toPass({ timeout: 10_000 });
}

/** The random events, in the order they join the hat. */
export const EVENT_IDS = [
  ...['returnDate', 'leaderCall', 'suitcase', 'newsVan', 'press', 'gate'],
  ...['convoy', 'announce', 'rumour', 'countdown', 'gatekeeper', 'speech'],
] as const;
