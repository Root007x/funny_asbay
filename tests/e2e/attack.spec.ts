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
const LIGHT = 'start LIGHT, strike LIGHT, end LIGHT, ';
/** A heavy attack without full power. */
const HEAVY = 'charge HEAVY, start HEAVY, strike HEAVY, end HEAVY, ';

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

  test('the left button makes one light attack, even when it is held', async ({ page }) => {
    await page.mouse.down();
    expect(await step(page, 3)).toMatchObject({ state: 'LIGHT_ATTACK', mood: 'angry' });
    expect((await step(page, 20)).state).toBe('LIGHT_ATTACK');
    expect((await step(page, 150)).calls).toBe(LIGHT);
    await page.mouse.up();
    const after = await step(page, 30);
    expect(after).toMatchObject({ state: 'IDLE', pose: 'idle', mood: 'calm', calls: LIGHT });
  });

  test('the right button charges while it is held and bats when it is let go', async ({ page }) => {
    /** How high the end of the broom is over the player's feet, and how far ahead of them. */
    const bat = () =>
      page.evaluate(() => {
        const { player } = window.game!.game;
        const broom = player.person.broom!;
        broom.updateWorldMatrix(true, false);
        const tip = broom.localToWorld(broom.position.clone().set(0, 1.5, 0));
        const ahead = (tip.x - player.x) * Math.sin(player.yaw) + (tip.z - player.z) * Math.cos(player.yaw);
        return { up: tip.y - player.y, ahead };
      });
    await page.mouse.down({ button: 'right' });
    expect(await step(page, 30)).toMatchObject({ state: 'HEAVY_CHARGE', mood: 'angry', calls: 'charge HEAVY, ' });
    // For as long as one likes, with the bat up behind.
    expect(await step(page, 300)).toMatchObject({ state: 'HEAVY_CHARGE', calls: 'charge HEAVY, charged HEAVY, ' });
    const lifted = await bat();
    expect(lifted.up).toBeGreaterThan(1.8);
    expect(lifted.ahead).toBeLessThan(0);

    await page.mouse.up({ button: 'right' });
    expect((await step(page, 2)).state).toBe('HEAVY_ATTACK');
    let lowest = Infinity;
    let farthest = -Infinity;
    for (let i = 0; i < 12; i++) {
      await step(page, 2);
      const { up, ahead } = await bat();
      lowest = Math.min(lowest, up);
      farthest = Math.max(farthest, ahead);
    }
    // Down, through the ball, and up over the shoulder.
    expect(lowest).toBeLessThan(0.8);
    expect(farthest).toBeGreaterThan(1);
    expect((await bat()).up).toBeGreaterThan(1.8);

    const after = await step(page, 60);
    expect(after.calls).toBe('charge HEAVY, charged HEAVY, start HEAVY, strike HEAVY, end HEAVY, ');
    expect(after).toMatchObject({ state: 'IDLE', pose: 'idle', mood: 'calm' });
  });

  test('letting go in the pause menu calls the charge off', async ({ page }) => {
    await page.mouse.down({ button: 'right' });
    expect((await step(page, 30)).state).toBe('HEAVY_CHARGE');
    await page.keyboard.press('KeyP');
    expect((await step(page, 3)).scene).toBe('pause');
    await page.mouse.up({ button: 'right' });
    await page.keyboard.press('KeyP');
    const after = await step(page, 60);
    expect(after).toMatchObject({ scene: 'play', state: 'IDLE', calls: 'charge HEAVY, end HEAVY, ' });
  });

  test('both buttons together make one attack, and a second button does not break in', async ({ page }) => {
    await page.mouse.down({ button: 'left' });
    await page.mouse.down({ button: 'right' });
    expect((await step(page)).state).toBe('LIGHT_ATTACK');
    await page.mouse.up({ button: 'left' });
    await page.mouse.up({ button: 'right' });
    expect((await step(page, 120)).calls).toBe(LIGHT);

    // The right button is down already when the left one comes.
    await page.mouse.down({ button: 'right' });
    await step(page, 5);
    await page.mouse.down({ button: 'left' });
    expect((await step(page, 20)).state).toBe('HEAVY_CHARGE');
    await page.mouse.up({ button: 'right' });
    await page.mouse.up({ button: 'left' });
    expect((await step(page, 120)).calls).toBe(LIGHT + HEAVY);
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
      ['right', 'HEAVY_ATTACK', 3, 6],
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

  test('a light attack tags who is near', async ({ page }) => {
    await page.evaluate(() => {
      const { player, crowd } = window.game!.game;
      const [npc] = crowd.npcs;
      Object.assign(player, { x: npc.x + 0.6, z: npc.z + 0.6, vx: 0, vz: 0 });
    });
    await page.mouse.click(320, 180);
    expect((await step(page, 60)).score).toBe(0);
    expect(await page.evaluate(() => window.game!.game.crowd.npcs[0].hits)).toBe(1);
  });

  test('it takes several swings to knock somebody down, and one swing counts once', async ({ page }) => {
    await standAt(page, 2);
    const state = () =>
      page.evaluate(() => {
        const { crowd, run } = window.game!.game;
        return { hits: crowd.npcs[0]?.hits, tags: run.tags };
      });
    for (let swing = 1; swing <= 4; swing++) {
      // Back within reach, wherever the last one shoved them.
      await page.evaluate(() => {
        const { player, crowd } = window.game!.game;
        const [npc] = crowd.npcs;
        Object.assign(player, { x: npc.x, z: npc.z + 1.5, vx: 0, vz: 0 });
      });
      await page.mouse.click(320, 180);
      await step(page, 40);
      expect(await state()).toEqual({ hits: swing, tags: swing < 4 ? 0 : 1 });
    }
  });

  /** Stands somebody still on open ground, ahead of the player, who looks along -z, or behind. */
  const standAt = (page: Page, ahead: number) =>
    page.evaluate((ahead) => {
      const { player, crowd, cameraRig } = window.game!.game;
      crowd.clear();
      Object.assign(player, { x: 0, z: 4, vx: 0, vz: 0, yaw: Math.PI });
      cameraRig.face(0);
      crowd.add('neta', { x: 0, z: 4 - ahead }, { mode: 'innocent', born: 1, talk: 99 });
    }, ahead);
  /** Follows the one who was batted until they are gone. */
  const follow = (page: Page) =>
    page.evaluate(() => {
      const { crowd, player, run } = window.game!.game;
      const [npc] = crowd.npcs;
      const from = { x: npc.x, z: npc.z };
      const seen = { far: 0, high: 0, landed: false, poses: [] as string[] };
      for (let i = 0; i < 400 && crowd.npcs.includes(npc); i++) {
        window.game!.step(1, false);
        seen.far = Math.max(seen.far, Math.hypot(npc.x - from.x, npc.z - from.z));
        seen.high = Math.max(seen.high, npc.lift);
        if (npc.mode === 'caught' && npc.reaction === 'twirl') seen.landed = true;
      }
      return { ...seen, left: crowd.npcs.includes(npc), tags: run.tags, score: run.score, away: npc.z < player.z };
    });

  test('a heavy attack knocks people away, and out of the park at full power', async ({ page }) => {
    await standAt(page, 2);
    // One hit short of down.
    await page.evaluate(() => (window.game!.game.crowd.npcs[0].hits = 3));
    await page.mouse.click(320, 180, { button: 'right' });
    const tap = await follow(page);
    expect(tap).toMatchObject({ tags: 1, landed: true, left: false, away: true });
    expect(tap.score).toBeGreaterThan(0);
    expect(tap.far).toBeGreaterThan(1.5);
    expect(tap.far).toBeLessThan(9);

    await step(page, 120);
    // They would run off while the bat goes up, so they come when it is ready.
    await page.mouse.down({ button: 'right' });
    await standAt(page, 30);
    await step(page, 60);
    await standAt(page, 2);
    // A full charge counts twice.
    await page.evaluate(() => (window.game!.game.crowd.npcs[0].hits = 2));
    await page.mouse.up({ button: 'right' });
    const six = await follow(page);
    expect(six).toMatchObject({ tags: 2, landed: false, left: false, away: true });
    expect(six.high).toBeGreaterThan(tap.high * 4);
    expect(six.far).toBeGreaterThan(20);
  });

  test('a heavy attack misses who is behind or too far away', async ({ page }) => {
    for (const ahead of [-2.6, 7]) {
      await standAt(page, ahead);
      await page.evaluate(() => {
        // Nobody runs into the bat, or away from it.
        window.game!.game.crowd.npcs[0].mode = 'returning';
      });
      await page.mouse.click(320, 180, { button: 'right' });
      await page.evaluate(() => window.game!.step(120, false));
      expect(await page.evaluate(() => window.game!.game.run.tags)).toBe(0);
    }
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
    await page.getByRole('button', { name: 'আবার দৌড়ান' }).click();
    expect((await step(page, 5)).calls).toBe('');
    const finger = { pointerId: 5, pointerType: 'touch', bubbles: true, button: 0, buttons: 1 };
    await page.dispatchEvent('.game-canvas', 'pointerdown', { ...finger, clientX: 200, clientY: 200 });
    await page.dispatchEvent('.game-canvas', 'pointerup', { ...finger, buttons: 0, clientX: 200, clientY: 200 });
    expect((await step(page, 5)).calls).toBe('');
  });

  test('losing the window forgets a click', async ({ page }) => {
    await page.mouse.down();
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await page.evaluate(() => window.game!.game.resume());
    expect((await step(page, 5)).calls).toBe('');
    await page.mouse.up();
    await page.mouse.down();
    expect((await step(page, 5)).state).toBe('LIGHT_ATTACK');
    await page.mouse.up();
  });

  test('losing the window calls a charge off instead of batting', async ({ page }) => {
    await page.mouse.down({ button: 'right' });
    expect((await step(page, 20)).state).toBe('HEAVY_CHARGE');
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await step(page, 60);
    await page.mouse.up({ button: 'right' });
    await page.evaluate(() => window.game!.game.resume());
    const after = await step(page, 60);
    expect(after.state).toBe('IDLE');
    expect(after.calls).not.toContain('strike');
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

    await page.getByRole('button', { name: 'আবার দৌড়ান' }).click();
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

  // Should the browser also report the Escape that did it, the menu stays.
  for (const order of ['before', 'after'] as const) {
    test(`when the browser takes the mouse, the game pauses and stays so, with Escape ${order} it`, async ({
      page,
    }) => {
      await openManual(page, 'scene=play&seed=1');
      await captureMouse(page);
      await page.evaluate((order) => {
        const escape = () => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' }));
        const lost = () => document.pointerLockElement === null && escape();
        if (order === 'before') escape();
        else document.addEventListener('pointerlockchange', lost);
        document.exitPointerLock();
      }, order);
      await expect(page.getByRole('heading', { name: 'খেলা থামানো' })).toBeVisible();
      expect((await step(page, 3)).scene).toBe('pause');
    });
  }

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
    expect((await step(page, 60)).calls).toBe(LIGHT);
  });
});
