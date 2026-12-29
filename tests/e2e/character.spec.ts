import { expect, test, type Page } from '@playwright/test';
import { openManual, watchErrors } from './helpers';

const MODEL = '**/models/jharu-bhai.glb';

/** Takes steps, draws, and tells where the player is and where the model really is. */
const step = (page: Page, count = 1) =>
  page.evaluate((n) => {
    const handle = window.game!;
    handle.step(n);
    const { player } = handle.game;
    const { person } = player;
    const { root } = person;
    root.updateWorldMatrix(true, true);
    const at = (name: string) => {
      const o = root.getObjectByName(name)!;
      return o.getWorldPosition(root.position.clone());
    };
    const [hips, mouth, footL, footR] = ['hips', 'mouth', 'footL', 'footR'].map(at);
    return {
      ...{ x: player.x, y: player.y, z: player.z, yaw: player.yaw, speed: player.speed, grounded: player.grounded },
      ...{ pose: person.now, overlaid: person.overlaid, hips: { x: hips.x, z: hips.z } },
      faces: Math.atan2(mouth.x - hips.x, mouth.z - hips.z),
      lowestFoot: Math.min(footL.y, footR.y),
      stride: Math.hypot(footL.x - footR.x, footL.z - footR.z),
      timeScale: person.now ? person.action(person.now).timeScale : 0,
    };
  }, count);
/** The height of the ankle when the foot is flat on the ground. */
const ANKLE = 0.1;
const isModel = (page: Page) =>
  page.evaluate(() => window.game!.game.player.person.root.getObjectByName('gripR') !== undefined);
const angle = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

test.describe('the player model', () => {
  let noErrors: () => void;
  test.beforeEach(async ({ page }) => {
    noErrors = watchErrors(page);
    await openManual(page, 'scene=play&seed=1');
    await page.evaluate(() => Object.assign(window.game!.game.player, { x: 0, z: 2.8 }));
  });
  test.afterEach(() => noErrors());

  test('stands on the ground where the controller is, and looks where it goes', async ({ page }) => {
    expect(await isModel(page)).toBe(true);
    const still = await step(page, 20);
    expect(still.pose).toBe('idle');
    expect(Math.abs(still.lowestFoot - ANKLE)).toBeLessThan(0.02);

    for (const [key, yaw] of [
      ['KeyD', Math.PI / 2],
      ['KeyS', 0],
      ['KeyA', -Math.PI / 2],
      ['KeyW', Math.PI],
    ] as const) {
      await page.keyboard.down(key);
      const now = await step(page, 30);
      await page.keyboard.up(key);
      expect(now.pose).toBe('run');
      expect(angle(now.yaw, yaw)).toBeLessThan(0.15);
      expect(angle(now.faces, now.yaw)).toBeLessThan(0.35);
      expect(Math.hypot(now.hips.x - now.x, now.hips.z - now.z)).toBeLessThan(0.15);
    }
  });

  test('walks, runs and sprints in time with the ground', async ({ page }) => {
    const thumb = { pointerId: 9, pointerType: 'touch', isPrimary: true, bubbles: true };
    // A thumb pushed only a little: a walk.
    await page.dispatchEvent('.game-canvas', 'pointerdown', { ...thumb, clientX: 100, clientY: 250 });
    await page.dispatchEvent('.game-canvas', 'pointermove', { ...thumb, clientX: 122, clientY: 250 });
    const walk = await step(page, 40);
    await page.dispatchEvent('.game-canvas', 'pointerup', { ...thumb, clientX: 122, clientY: 250 });
    expect(walk.pose).toBe('walk');
    expect(walk.timeScale).toBeCloseTo(walk.speed / 3.2, 2);

    await step(page, 40);
    await page.keyboard.down('KeyA');
    const run = await step(page, 40);
    expect(run.pose).toBe('run');
    expect(run.timeScale).toBeCloseTo(run.speed / 8.4, 2);
    await page.keyboard.down('ShiftLeft');
    const sprint = await step(page, 40);
    expect(sprint.pose).toBe('sprint');
    expect(sprint.timeScale).toBeCloseTo(sprint.speed / 10.6, 2);
  });

  test('leaves the ground with a jump, gives way in the knees and runs on', async ({ page }) => {
    await page.keyboard.down('KeyD');
    await step(page, 30);
    await page.keyboard.press('Space');
    const up = await step(page, 18);
    expect(up).toMatchObject({ pose: 'jump', grounded: false });
    expect(up.y).toBeGreaterThan(1);
    expect(up.lowestFoot).toBeGreaterThan(up.y);
    let now = up;
    while (!now.grounded) now = await step(page);
    expect(now).toMatchObject({ pose: 'run', overlaid: 'land' });
    now = await step(page, 20);
    expect(now).toMatchObject({ pose: 'run', overlaid: '' });
    expect(now.lowestFoot).toBeLessThan(0.4);
  });

  test('keeps running below an attack', async ({ page }) => {
    await page.keyboard.down('KeyA');
    await step(page, 30);
    await page.keyboard.press('KeyF');
    let stride = 0;
    for (let i = 0; i < 20; i++) {
      const now = await step(page);
      expect(now).toMatchObject({ pose: 'run', overlaid: 'swing' });
      stride = Math.max(stride, now.stride);
    }
    expect(stride).toBeGreaterThan(0.45);
  });

  test('does not pile anything up in the graphics card from run to run', async ({ page }) => {
    const again = () =>
      page.evaluate(() => {
        const handle = window.game!;
        const { game } = handle;
        game.reset();
        handle.step(5);
        const { geometries, textures } = game.stage.renderer.info.memory;
        return { geometries, textures };
      });
    for (let i = 0; i < 3; i++) await again();
    const before = await again();
    for (let i = 0; i < 6; i++) await again();
    expect(await again()).toEqual(before);
  });
});

test('without the model file a simple figure plays the whole game', async ({ page }) => {
  const errors: string[] = [];
  const warnings: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'warning' && warnings.push(m.text()));
  await page.route(MODEL, (route) => route.fulfill({ status: 404, body: '' }));
  await openManual(page, 'scene=play&seed=1');
  expect(await isModel(page)).toBe(false);
  await page.keyboard.press('Space');
  await page.keyboard.press('KeyF');
  await page.evaluate(() => window.game!.step(60));
  const { hidden, broom } = await page.evaluate(() => {
    const { person } = window.game!.game.player;
    return { hidden: !person.root.children[0].visible, broom: person.broom !== null };
  });
  expect({ hidden, broom }).toEqual({ hidden: false, broom: true });
  expect(errors).toEqual([]);
  expect(warnings.join()).toContain('a simple figure plays');
});

test('a start pressed while the model loads is not lost', async ({ page }) => {
  let arrive = () => {};
  const held = new Promise<void>((resolve) => (arrive = resolve));
  await page.route(MODEL, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/?debug=1&render=cheap&seed=1');
  const button = page.getByRole('button', { name: 'লোড হচ্ছে…' });
  await button.click();
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.game!.game.sceneName)).toBe('title');
  arrive();
  // The television clip comes first, then the chase.
  await page.getByRole('button', { name: 'সরাসরি খেলুন' }).click();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  expect(await isModel(page)).toBe(true);
});
