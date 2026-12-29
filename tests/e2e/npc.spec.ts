import { expect, test, type Page } from '@playwright/test';
import { openManual, watchErrors } from './helpers';

const FILES = ['confused', 'dramatic', 'lazy', 'nervous', 'overconfident', 'runner'];
const EVERYBODY = 11;

/** The model files of street characters that the page asks for, in order of their names. */
function watchFiles(page: Page): () => string[] {
  const asked: string[] = [];
  page.on('request', (r) => {
    const name = /models\/npc\/(\w+)\.glb/.exec(r.url())?.[1];
    if (name) asked.push(name);
  });
  return () => asked.sort();
}

async function openArea(page: Page, count = EVERYBODY): Promise<void> {
  await openManual(page, 'npcs=1&seed=1');
  await page.waitForFunction((n) => window.game!.npcs?.npcs.length === n, count, { timeout: 30_000 });
}

const memory = (page: Page) =>
  page.evaluate(() => {
    window.game!.step(0);
    const { geometries, textures } = window.game!.game.stage.renderer.info.memory;
    return { geometries, textures };
  });

test.describe('the test area for street characters', () => {
  test('puts everybody on free ground, each file loaded once', async ({ page }) => {
    const noErrors = watchErrors(page);
    const asked = watchFiles(page);
    await openArea(page);
    const all = await page.evaluate(() => {
      const { game, npcs } = window.game!;
      window.game!.step(1);
      return npcs!.npcs.map((npc) => {
        const { x, y, z } = npc.root.position;
        npc.root.updateWorldMatrix(true, true);
        const feet = ['footL', 'footR'].map(
          (name) => npc.root.getObjectByName(name)!.getWorldPosition(npc.root.position.clone()).y,
        );
        return {
          ...{ id: npc.definition.id, x, y, z, state: npc.state },
          ...{ floor: game.street.collision.floorAt(x, z), blocked: game.nav.blocked(x, z), foot: Math.min(...feet) },
        };
      });
    });
    expect(asked()).toEqual(FILES);
    expect(new Set(all.map((n) => n.id)).size).toBe(6);
    for (const n of all) {
      expect(n).toMatchObject({ state: 'IDLE', blocked: false, y: n.floor });
      // The ankle of a foot that stands flat.
      expect(n.foot - n.y).toBeGreaterThan(0.06);
      expect(n.foot - n.y).toBeLessThan(0.14);
      for (const o of all) if (o !== n) expect(Math.hypot(o.x - n.x, o.z - n.z)).toBeGreaterThan(1.4);
    }
    await expect(page.locator('.npc-name:visible')).toHaveCount(6);
    noErrors();
  });

  test('shows every state in turn with N', async ({ page }) => {
    const noErrors = watchErrors(page);
    await openArea(page);
    const seen: string[] = [];
    for (let i = 0; i < 7; i++) {
      const now = await page.evaluate(() => {
        const { npcs } = window.game!;
        const hand = () =>
          npcs!.npcs.map((npc) => {
            npc.root.updateWorldMatrix(true, true);
            return npc.root.getObjectByName('handL')!.getWorldPosition(npc.root.position.clone());
          });
        for (let k = 0; k < 15; k++) npcs!.update(1 / 60);
        const before = hand();
        for (let k = 0; k < 15; k++) npcs!.update(1 / 60);
        window.game!.game.draw(1);
        const moved = hand().map((p, k) => p.distanceTo(before[k]));
        return { states: [...new Set(npcs!.npcs.map((npc) => npc.state))], most: Math.max(...moved) };
      });
      expect(now.states).toHaveLength(1);
      expect(now.most).toBeGreaterThan(0.005);
      seen.push(now.states[0]!);
      await page.keyboard.press('KeyN');
    }
    expect(seen).toEqual(['IDLE', 'WALK', 'RUN', 'PANIC', 'LOOK_BACK', 'REACTION', 'HIDE']);
    noErrors();
  });

  test('changes nothing about the chase', async ({ page }) => {
    /** The same run, with a few keys, in numbers. */
    const run = () =>
      page.evaluate(() => {
        const handle = window.game!;
        const { game } = handle;
        // Loading takes no steps, but be sure that both begin alike.
        game.reset();
        const way: number[] = [];
        for (let i = 0; i < 420; i++) {
          if (i === 20) handle.hold('KeyW', true);
          if (i === 110) handle.press('Space');
          if (i === 200) handle.hold('KeyD', true);
          if (i % 90 === 45) handle.press('KeyF');
          handle.step(1, false);
          handle.npcs?.update(1 / 60);
          if (i % 20 === 0) {
            const { x, y, z, yaw } = game.player;
            way.push(x, y, z, yaw, game.run.score, ...game.crowd.npcs.flatMap((n) => [n.x, n.z]));
          }
        }
        return way;
      });
    await openManual(page, 'scene=play&seed=1');
    const alone = await run();
    await openArea(page);
    expect(await run()).toEqual(alone);
  });

  test('takes nothing from the others when some change their looks, and leaves nothing behind', async ({ page }) => {
    const noErrors = watchErrors(page);
    await openArea(page);
    /** What the front row looks like: the second one is out of the picture. */
    const front = () =>
      page.evaluate(() => {
        const { game, npcs } = window.game!;
        for (const { root } of npcs!.npcs) root.visible = root.userData.row === 0;
        game.player.person.root.visible = false;
        game.draw(1);
        const picture = game.stage.renderer.domElement.toDataURL();
        for (const { root } of npcs!.npcs) root.visible = true;
        game.draw(1);
        return picture;
      });
    const before = await front();
    const used = await memory(page);
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('KeyV');
      await page.evaluate(() => window.game!.game.draw(1));
    }
    expect((await front()) === before).toBe(true);
    expect(await memory(page)).toEqual(used);
    expect(await page.evaluate(() => window.game!.game.npcAssets.stats().active)).toBe(EVERYBODY);

    const left = await page.evaluate(() => {
      const { game, npcs } = window.game!;
      npcs!.close();
      game.draw(1);
      const error = game.stage.renderer.getContext().getError();
      return { ...game.npcAssets.stats(), error, unloaded: game.npcAssets.unload('lazy') };
    });
    expect(left).toMatchObject({ active: 0, looks: 0, error: 0, unloaded: true });
    // A body, a face and a set of joints for each of the eleven looks.
    const after = await memory(page);
    expect(used.geometries - after.geometries).toBe(2 * EVERYBODY);
    expect(used.textures - after.textures).toBe(EVERYBODY);
    await expect(page.locator('.npc-name')).toHaveCount(0);
    noErrors();
  });

  test('goes on without a file that is missing', async ({ page }) => {
    const warnings: string[] = [];
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'warning' && warnings.push(m.text()));
    await page.route('**/models/npc/lazy.glb', (route) => route.fulfill({ status: 404, body: '' }));
    await openArea(page, EVERYBODY - 2);
    expect(await page.evaluate(() => window.game!.game.npcAssets.stats().failed)).toEqual(['lazy']);
    await page.evaluate(() => window.game!.step(30));
    expect(errors).toEqual([]);
    expect(warnings.join()).toContain('"lazy" cannot come out');
  });
});

test('nobody loads the street characters when no population is wanted', async ({ page }) => {
  const asked = watchFiles(page);
  await openManual(page, 'scene=play&seed=1');
  await page.evaluate(() => window.game!.step(120));
  expect(asked()).toEqual([]);
  expect(await page.evaluate(() => window.game!.npcs)).toBeUndefined();
});
