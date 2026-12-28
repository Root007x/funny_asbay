import { expect, test, type Page } from '@playwright/test';
import { captureMouse, openManual, watchErrors } from './helpers';

/** Takes steps and tells what the player does after them. */
const step = (page: Page, count = 1) =>
  page.evaluate((n) => {
    const handle = window.game!;
    handle.step(n);
    const { player, cameraRig, sceneName, run } = handle.game;
    const { x, z, yaw, speed, attack, person, swing } = player;
    return {
      ...{ x, z, yaw, speed, swing, state: attack.state, pose: person.now, mood: person.currentMood },
      ...{ heading: cameraRig.heading, scene: sceneName, score: run.score, calls: document.body.dataset.calls ?? '' },
    };
  }, count);
const isCaptured = (page: Page) => page.evaluate(() => document.pointerLockElement !== null);
/** What the attack events said since the test began. */
const listen = (page: Page) =>
  page.evaluate(() => {
    document.body.dataset.calls = '';
    window.game!.game.player.attack.on((phase, kind) => {
      document.body.dataset.calls += `${phase} ${kind.split('_')[0]}, `;
    });
  });
const ALL_OF = (kind: string) => `start ${kind}, strike ${kind}, end ${kind}, `;

test.describe('the mouse attacks', () => {
  let noErrors: () => void;
  test.beforeEach(async ({ page }) => {
    noErrors = watchErrors(page);
    await openManual(page, 'scene=play&seed=1');
    // Open ground, with nobody near.
    await page.evaluate(() => Object.assign(window.game!.game.player, { x: 0, z: 4 }));
    await listen(page);
    await page.mouse.move(320, 180);
  });
  test.afterEach(() => noErrors());

  for (const [button, kind, seconds] of [
    ['left', 'LIGHT', 0.42],
    ['right', 'HEAVY', 0.84],
  ] as const) {
    test(`the ${button} button makes one ${kind} attack, even when it is held`, async ({ page }) => {
      await page.mouse.down({ button });
      const during = await step(page, 3);
      expect(during.state).toBe(`${kind}_ATTACK`);
      expect(during.mood).toBe('angry');
      expect((await step(page, Math.floor(seconds * 60) - 5)).state).toBe(`${kind}_ATTACK`);
      expect((await step(page, 150)).calls).toBe(ALL_OF(kind));
      await page.mouse.up({ button });
      const after = await step(page, 30);
      expect(after.calls).toBe(ALL_OF(kind));
      expect(after).toMatchObject({ state: 'IDLE', pose: 'idle', mood: 'calm' });
    });
  }

  test('both buttons together make one attack, and a second button does not break in', async ({ page }) => {
    await page.mouse.down({ button: 'left' });
    await page.mouse.down({ button: 'right' });
    expect((await step(page)).state).toBe('LIGHT_ATTACK');
    await page.mouse.up({ button: 'left' });
    await page.mouse.up({ button: 'right' });
    expect((await step(page, 120)).calls).toBe(ALL_OF('LIGHT'));

    // The right button is down already when the left one comes.
    await page.mouse.down({ button: 'right' });
    await step(page, 5);
    await page.mouse.down({ button: 'left' });
    expect((await step(page, 5)).state).toBe('HEAVY_ATTACK');
    expect((await step(page, 120)).calls).toBe(ALL_OF('LIGHT') + ALL_OF('HEAVY'));
  });

  test('wild clicking respects the cooldowns', async ({ page }) => {
    for (const [button, most] of [
      ['left', 5],
      ['right', 2],
    ] as const) {
      await page.evaluate(() => (document.body.dataset.calls = ''));
      // Two seconds.
      for (let i = 0; i < 30; i++) {
        await page.mouse.click(320, 180, { button });
        await step(page, 4);
      }
      const count = (await step(page)).calls.split('start').length - 1;
      expect(count).toBeGreaterThan(1);
      expect(count).toBeLessThanOrEqual(most);
      await step(page, 120);
    }
  });

  test('moving the mouse never attacks and never moves the player', async ({ page }) => {
    await captureMouse(page);
    // The click that captured it was an attack.
    const before = await step(page, 60);
    await page.evaluate(() => (document.body.dataset.calls = ''));
    for (let i = 0; i < 10; i++) await page.mouse.move(100 + i * 40, 100 + i * 10);
    const after = await step(page, 30);
    expect(after.heading).not.toBeCloseTo(before.heading, 1);
    expect(after.calls).toBe('');
    expect(after.x).toBeCloseTo(before.x, 5);
    expect(after.z).toBeCloseTo(before.z, 5);
  });

  test('the player runs on and the camera turns on during both attacks', async ({ page }) => {
    await captureMouse(page);
    await page.keyboard.down('KeyA');
    let before = await step(page, 40);
    for (const [button, state, slowest, fastest] of [
      ['left', 'LIGHT_ATTACK', 8, 8.5],
      ['right', 'HEAVY_ATTACK', 4.5, 6],
    ] as const) {
      await page.mouse.down({ button });
      await page.mouse.up({ button });
      await step(page, 4);
      await page.mouse.move(button === 'left' ? 250 : 320, 180);
      const during = await step(page, 18);
      expect(during.state).toBe(state);
      expect(during.speed).toBeGreaterThan(slowest);
      expect(during.speed).toBeLessThan(fastest);
      expect(Math.hypot(during.x - before.x, during.z - before.z)).toBeGreaterThan(1);
      expect(Math.abs(during.heading - before.heading)).toBeGreaterThan(0.1);
      // Back to running, at full speed.
      before = await step(page, 60);
      expect(before).toMatchObject({ state: 'IDLE', pose: 'run' });
      expect(before.speed).toBeCloseTo(8.4, 0);
    }
    await page.keyboard.up('KeyA');
  });

  test('a heavy attack from a standstill goes where the camera looks', async ({ page }) => {
    await page.evaluate(() => window.game!.game.cameraRig.face(-Math.PI / 2));
    await page.mouse.down({ button: 'right' });
    const { yaw } = await step(page, 40);
    await page.mouse.up({ button: 'right' });
    // This camera looks along +x.
    expect(Math.sin(yaw)).toBeCloseTo(1, 1);
  });

  test('a light attack still tags; a heavy one tags nobody yet', async ({ page }) => {
    const beside = () =>
      page.evaluate(() => {
        const { player, crowd } = window.game!.game;
        const npc = crowd.npcs.find((n) => n.mode !== 'caught')!;
        Object.assign(player, { x: npc.x + 0.6, z: npc.z + 0.6, vx: 0, vz: 0 });
      });
    await beside();
    await page.mouse.click(320, 180, { button: 'right' });
    expect((await step(page, 70)).score).toBe(0);
    await beside();
    await page.mouse.click(320, 180);
    expect((await step(page, 60)).score).toBeGreaterThan(0);
  });

  test('the right button opens no menu on the street, and still does elsewhere', async ({ page }) => {
    const opens = (selector: string) =>
      page.evaluate((s) => {
        const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 });
        return document.querySelector(s)!.dispatchEvent(event);
      }, selector);
    expect(await opens('.game-canvas')).toBe(false);
    expect(await opens('body')).toBe(true);
    expect(await opens('.pause-button')).toBe(true);

    // The real button too.
    await page.evaluate(() => {
      addEventListener('contextmenu', (e) => (document.body.dataset.menu = String(e.defaultPrevented)));
    });
    await page.mouse.click(320, 180, { button: 'right' });
    await expect(page.locator('body')).toHaveAttribute('data-menu', 'true');
  });

  test('buttons of the interface and touches do not attack', async ({ page }) => {
    await page.getByRole('button', { name: 'Pause' }).click();
    await page.mouse.click(320, 30);
    expect((await step(page, 2)).scene).toBe('pause');
    await page.getByRole('button', { name: 'Keep chasing' }).click();
    expect((await step(page, 5)).calls).toBe('');
    const finger = { pointerId: 5, pointerType: 'touch', bubbles: true, button: 0, buttons: 1 };
    await page.dispatchEvent('.game-canvas', 'pointerdown', { ...finger, clientX: 200, clientY: 200 });
    await page.dispatchEvent('.game-canvas', 'pointerup', { ...finger, buttons: 0, clientX: 200, clientY: 200 });
    expect((await step(page, 5)).calls).toBe('');
  });

  test('losing the window forgets a click', async ({ page }) => {
    await page.mouse.down();
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    expect((await step(page, 5)).calls).toBe('');
    await page.mouse.up();
    await page.mouse.down();
    expect((await step(page, 5)).state).toBe('LIGHT_ATTACK');
    await page.mouse.up();
  });
});

test.describe('capturing the mouse', () => {
  test('a click captures it, Escape gives it back and pauses, and the chase goes on after', async ({ page }) => {
    const noErrors = watchErrors(page);
    await openManual(page, 'scene=play&seed=1');
    expect(await isCaptured(page)).toBe(false);
    await captureMouse(page);

    await page.keyboard.press('Escape');
    expect((await step(page, 2)).scene).toBe('pause');
    await expect.poll(() => isCaptured(page)).toBe(false);

    await page.getByRole('button', { name: 'Keep chasing' }).click();
    await captureMouse(page);
    const before = await step(page, 60);
    expect(before.scene).toBe('play');
    await page.keyboard.down('KeyD');
    await page.mouse.move(400, 180);
    const after = await step(page, 40);
    await page.keyboard.up('KeyD');
    expect(after.speed).toBeGreaterThan(8);
    expect(after.heading).not.toBeCloseTo(before.heading, 1);
    noErrors();
  });

  test('when the browser takes the mouse, the game pauses once and stays paused', async ({ page }) => {
    await openManual(page, 'scene=play&seed=1');
    await captureMouse(page);
    // Should the browser also report the Escape that did it, the menu stays.
    await page.evaluate(() => {
      const again = () => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' }));
      document.addEventListener('pointerlockchange', again, { once: true });
      document.exitPointerLock();
    });
    await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
    expect((await step(page, 3)).scene).toBe('pause');
  });

  test('without Pointer Lock, the free mouse looks and attacks all the same', async ({ page }) => {
    await page.addInitScript(() => {
      HTMLElement.prototype.requestPointerLock = () => Promise.reject(new DOMException('no', 'NotSupportedError'));
    });
    const noErrors = watchErrors(page);
    await openManual(page, 'scene=play&seed=1');
    await page.mouse.click(320, 180);
    expect((await step(page, 2)).state).toBe('LIGHT_ATTACK');
    const before = await step(page, 60);
    await page.mouse.move(420, 180);
    expect((await step(page, 40)).heading).toBeLessThan(before.heading - 0.15);
    noErrors();
  });

  test('starting and restarting many times leaves one listener for each thing', async ({ page }) => {
    await openManual(page, 'scene=play&seed=1');
    await page.evaluate(() => {
      for (let i = 0; i < 5; i++) window.game!.game.start();
    });
    await listen(page);
    await page.mouse.move(320, 180);
    await page.mouse.click(320, 180);
    expect((await step(page, 60)).calls).toBe(ALL_OF('LIGHT'));
  });
});
