import { expect, test, type Page } from '@playwright/test';
import { openManual, watchErrors } from './helpers';

/** Takes steps and tells how the player stands after them. */
const step = (page: Page, count: number) =>
  page.evaluate((n) => {
    const handle = window.game!;
    handle.step(n);
    const p = handle.game.player;
    const { x, y, z, yaw, speed, grounded, swing } = p;
    return { x, y, z, yaw, speed, grounded, swing, pose: p.person.now, frozen: handle.game.feedback.freeze > 0 };
  }, count);

const thumb = { pointerId: 9, pointerType: 'touch', isPrimary: true, bubbles: true };

test.describe('the player controller', () => {
  let noErrors: () => void;
  test.beforeEach(async ({ page }) => {
    noErrors = watchErrors(page);
    await openManual(page, 'scene=play&seed=1');
    // Open ground in the middle of the road.
    await page.evaluate(() => Object.assign(window.game!.game.player, { x: 0, z: 2.8 }));
  });
  test.afterEach(() => noErrors());

  for (const [keys, x, z] of [
    [['KeyW', 'ArrowUp'], 0, -1],
    [['KeyS', 'ArrowDown'], 0, 1],
    [['KeyA', 'ArrowLeft'], -1, 0],
    [['KeyD', 'ArrowRight'], 1, 0],
  ] as const) {
    test(`${keys.join(' and ')} run the right way`, async ({ page }) => {
      for (const key of keys) {
        const before = await step(page, 1);
        await page.keyboard.down(key);
        const after = await step(page, 12);
        await page.keyboard.up(key);
        expect(Math.sign(Math.round(after.x - before.x))).toBe(x);
        expect(Math.sign(Math.round(after.z - before.z))).toBe(z);
        await page.evaluate(() => Object.assign(window.game!.game.player, { x: 0, z: 2.8, vx: 0, vz: 0 }));
      }
    });
  }

  test('Shift sprints, and the poses follow without starting over', async ({ page }) => {
    await page.keyboard.down('KeyD');
    const run = await step(page, 50);
    expect(run.speed).toBeCloseTo(8.4, 1);
    expect(run.pose).toBe('run');
    await page.keyboard.down('ShiftLeft');
    const sprint = await step(page, 40);
    expect(sprint.speed).toBeGreaterThan(10.4);
    expect(sprint.pose).toBe('sprint');

    // Within one pose the clip only ever runs on.
    const restarts = await page.evaluate(() => {
      const { game } = window.game!;
      const action = game.player.person.action('sprint');
      let count = 0;
      const reset = action.reset.bind(action);
      action.reset = () => {
        count++;
        return reset();
      };
      window.game!.step(30, false);
      return count;
    });
    expect(restarts).toBe(0);

    await page.keyboard.up('ShiftLeft');
    expect((await step(page, 30)).pose).toBe('run');
    await page.keyboard.up('KeyD');
    expect((await step(page, 40)).pose).toBe('idle');
  });

  test('Space jumps once, even when it is held', async ({ page }) => {
    await page.keyboard.down('Space');
    const heights: number[] = [];
    for (let i = 0; i < 100; i++) {
      // A real keyboard repeats a held key.
      if (i % 3 === 0) await page.keyboard.down('Space');
      const now = await step(page, 1);
      heights.push(now.y);
      if (!now.grounded) expect(now.pose).toBe('jump');
    }
    const landed = heights.findIndex((y, i) => i > 0 && y === 0);
    expect(Math.max(...heights)).toBeCloseTo(1.5, 1);
    expect(landed).toBeGreaterThan(30);
    expect(heights.slice(landed).every((y) => y === 0)).toBe(true);

    await page.keyboard.up('Space');
    await page.keyboard.press('Space');
    expect((await step(page, 5)).grounded).toBe(false);
    // No second jump in the air.
    await page.keyboard.press('Space');
    expect((await step(page, 45)).y).toBe(0);
  });

  test('F and J swing the broom, on the ground and in the air', async ({ page }) => {
    await page.keyboard.press('KeyF');
    expect((await step(page, 2)).swing).toBeGreaterThan(0);
    await step(page, 40);
    await page.keyboard.press('Space');
    await step(page, 5);
    await page.keyboard.press('KeyJ');
    const now = await step(page, 2);
    expect(now.grounded).toBe(false);
    expect(now.swing).toBeGreaterThan(0);
  });

  test('a press while the game holds still on a hit is not lost', async ({ page }) => {
    await page.evaluate(() => (window.game!.game.feedback.freeze = 0.06));
    await page.keyboard.press('Space');
    expect((await step(page, 1)).frozen).toBe(true);
    expect((await step(page, 6)).grounded).toBe(false);
  });

  test('losing the window pauses and lets go of every key, and the keys work again after', async ({ page }) => {
    await page.keyboard.down('KeyD');
    await page.keyboard.down('ShiftLeft');
    expect((await step(page, 30)).speed).toBeGreaterThan(8);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    const { scene, t } = await page.evaluate(() => {
      const { game } = window.game!;
      const { t } = game.run;
      window.game!.step(60);
      return { scene: game.sceneName, t: game.run.t - t };
    });
    expect(scene).toBe('pause');
    expect(t).toBe(0);
    await page.evaluate(() => window.game!.game.resume());
    expect((await step(page, 60)).speed).toBeLessThan(0.05);

    await page.keyboard.up('KeyD');
    await page.keyboard.up('ShiftLeft');
    await page.keyboard.down('KeyA');
    expect((await step(page, 40)).speed).toBeCloseTo(8.4, 0);
    await page.keyboard.up('KeyA');
    expect((await step(page, 60)).speed).toBeLessThan(0.05);
  });

  test('a browser shortcut does not move the player', async ({ page }) => {
    await page.evaluate(() =>
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', key: 'd', ctrlKey: true })),
    );
    expect((await step(page, 20)).speed).toBeLessThan(0.01);
  });

  test('keyboard and touch work side by side', async ({ page }) => {
    await page.dispatchEvent('.game-canvas', 'pointerdown', { ...thumb, clientX: 200, clientY: 200 });
    await page.dispatchEvent('.game-canvas', 'pointermove', { ...thumb, clientX: 320, clientY: 200 });
    await page.keyboard.down('KeyW');
    const both = await step(page, 20);
    expect(both.x).toBeGreaterThan(1);
    expect(both.z).toBeLessThan(1.8);
    expect(both.speed).toBeLessThanOrEqual(8.41);

    // Lifting the thumb leaves the key alone.
    await page.dispatchEvent('.game-canvas', 'pointerup', { ...thumb, clientX: 320, clientY: 200 });
    const move = await page.evaluate(() => ({ ...window.game!.game.input.move }));
    expect(move).toEqual({ x: 0, z: -1, sprint: false });
    await page.keyboard.up('KeyW');
  });

  test('touch can jump and sprint once there are buttons for them', async ({ page }) => {
    await page.evaluate(() => {
      window.game!.game.input.touch.press('jump');
      window.game!.game.input.touch.holdSprint(true);
    });
    expect(await page.evaluate(() => window.game!.game.input.move.sprint)).toBe(true);
    expect((await step(page, 3)).grounded).toBe(false);
  });

  test('running follows the camera when it turns', async ({ page }) => {
    await page.evaluate(() => window.game!.game.cameraRig.face(-Math.PI / 2));
    const before = await step(page, 1);
    await page.keyboard.down('KeyW');
    const after = await step(page, 30);
    // This camera looks along +x.
    expect(after.x - before.x).toBeGreaterThan(2);
    expect(after.z).toBeCloseTo(before.z, 1);
  });

  test('five wild minutes: never inside a wall, never lost', async ({ page }) => {
    const worst = await page.evaluate(() => {
      const handle = window.game!;
      const { game } = handle;
      const { player, street } = game;
      const KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft'];
      let deepest = 0;
      let highest = 0;
      let seed = 5;
      const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 60 * 300; i++) {
        if (i % 25 === 0) for (const key of KEYS) handle.hold(key, chance() < 0.45);
        if (chance() < 0.03) handle.press('Space');
        if (chance() < 0.02) handle.press('KeyF');
        handle.step(1, false);
        if (![player.x, player.y, player.z, player.yaw].every(Number.isFinite)) return null;
        highest = Math.max(highest, player.y);
        // What is low enough to stand on is no wall for who is up there.
        deepest = Math.max(deepest, street.collision.depthAt(player.x, player.z, 0.5, Math.max(player.y, 1) + 0.25));
      }
      return { deepest, highest };
    });
    expect(worst).not.toBeNull();
    expect(worst!.deepest).toBeLessThan(0.05);
    // A jump from the highest thing one can stand on.
    expect(worst!.highest).toBeLessThanOrEqual(1.5 + 1.2);
  });

  test('the picture stands still while the game is paused', async ({ page }) => {
    await page.keyboard.down('KeyD');
    await step(page, 20);
    await page.keyboard.press('KeyP');
    const drawn = await page.evaluate(() => {
      const handle = window.game!;
      handle.step(1);
      return [0, 0.3, 0.9].map((alpha) => {
        handle.step(1, true, alpha);
        return handle.game.player.person.root.position.x;
      });
    });
    expect(new Set(drawn).size).toBe(1);
  });

  test('stopping the game takes its listeners with it', async ({ page }) => {
    const move = await page.evaluate(() => {
      const { game } = window.game!;
      game.dispose();
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD' }));
      const canvas = game.stage.renderer.domElement;
      document.body.append(canvas);
      for (const pointerType of ['mouse', 'touch']) {
        const pointer = { pointerId: 1, pointerType, buttons: 1, bubbles: true };
        canvas.dispatchEvent(new PointerEvent('pointerdown', { ...pointer, clientX: 10 }));
        canvas.dispatchEvent(new PointerEvent('pointermove', { ...pointer, clientX: 90, movementX: 80 }));
      }
      const { input } = game;
      return { x: input.move.x, turn: input.look.turn, attack: input.pressed('lightAttack') };
    });
    expect(move).toEqual({ x: 0, turn: 0, attack: false });
  });
});

test('the first touch during a run started by keyboard brings up the stick', async ({ page }) => {
  const noErrors = watchErrors(page);
  await openManual(page, 'scene=title');
  // Once for the television clip, and once to get past it.
  for (let i = 0; i < 2; i++) {
    await page.keyboard.press('Enter');
    await page.evaluate(() => window.game!.step(1));
  }
  await expect(page.locator('.hud')).toBeVisible();
  await page.dispatchEvent('.game-canvas', 'pointerdown', { ...thumb, clientX: 200, clientY: 200 });
  await expect(page.locator('.stick')).toBeVisible();
  // The angry face of the title stays on the title.
  expect(await page.evaluate(() => window.game!.game.player.person.currentMood)).toBe('calm');
  noErrors();
});
