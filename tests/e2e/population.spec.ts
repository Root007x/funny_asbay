import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { captureMouse, openManual, watchErrors } from './helpers';
import { playRun, type Trace } from './playRun';

const USUAL = 8;
const MOST = 12;

/** Opens the street and lets the first people come. */
async function openStreet(page: Page, population: number, seed = 1): Promise<void> {
  await openManual(page, `scene=play&seed=${seed}&population=${population}`);
  await page.waitForFunction(() => window.game!.game.population.open, null, { timeout: 30_000 });
  await page.evaluate(() => window.game!.step(20));
}

/** Everybody who is out, with what the street says about where they stand. */
const look = (page: Page) =>
  page.evaluate(() => {
    const { population, street, nav, player, crowd } = window.game!.game;
    const { collision, spots } = street;
    return population.npcs.map(({ id, place, character }) => {
      const { x, y, z } = character.root.position;
      const from = (list: readonly { x: number; z: number }[]) =>
        Math.min(...list.map((o) => Math.hypot(o.x - x, o.z - z)));
      const zone = population.places.squares.find((s) => s.zone.name === place.zone)!.zone;
      return {
        ...{ id, kind: character.definition.id, zone: place.zone, x, y, z },
        ...{ inScene: character.root.parent === window.game!.game.stage.scene, state: character.state },
        floor: collision.floorAt(x, z),
        blocked: nav.blocked(x, z) || collision.solidAt(x, z, 0.7),
        inZone: x >= zone.x0 && x <= zone.x1 && z >= zone.z0 && z <= zone.z1,
        toPlayer: from([player]),
        toNext: from(population.npcs.filter((o) => o.id !== id).map((o) => o.character.root.position)),
        toCrowd: from(crowd.npcs),
        toSpot: from(spots),
      };
    });
  });

test.describe('the population of the street', () => {
  test('every zone has free ground that one can walk to', async ({ page }) => {
    await openManual(page, 'scene=play&seed=1');
    const zones = await page.evaluate(() => {
      const { nav, population, player } = window.game!.game;
      const way = nav.flowTo(player.x, player.z);
      return population.places.squares.map(({ zone, squares }) => ({
        ...{ name: zone.name, most: zone.most, squares: squares.length },
        cutOff: squares.filter((s) => way[nav.cellOf(s.x, s.z)] < 0).length,
      }));
    });
    expect(zones.length).toBeGreaterThan(15);
    for (const { name, most, squares, cutOff } of zones) {
      expect(squares, name).toBeGreaterThan(most * 12);
      expect(cutOff, name).toBe(0);
    }
  });

  test('stands on free ground, spread out, whatever the chances', async ({ page }) => {
    const noErrors = watchErrors(page);
    await openStreet(page, MOST);
    const used = new Set<string>();
    for (let round = 0; round < 6; round++) {
      const all = await look(page);
      expect(all.length).toBeGreaterThanOrEqual(MOST - 1);
      expect(all.length).toBeLessThanOrEqual(MOST);
      expect(new Set(all.map((n) => n.id)).size).toBe(all.length);
      expect(new Set(all.map((n) => n.kind)).size).toBeGreaterThanOrEqual(5);
      expect(new Set(all.map((n) => n.zone)).size).toBeGreaterThanOrEqual(6);
      for (const n of all) {
        expect(n).toMatchObject({ inScene: true, state: 'IDLE', blocked: false, inZone: true, y: n.floor });
        expect(n.toPlayer).toBeGreaterThan(8.9);
        expect(n.toNext).toBeGreaterThanOrEqual(2.4);
        // Those of the chase have moved a little since.
        expect(n.toCrowd).toBeGreaterThan(1);
        expect(n.toSpot).toBeGreaterThanOrEqual(1.3);
        used.add(n.zone);
      }
      // Others next time, out of the same chances going on, seen from another place.
      await page.evaluate((round) => {
        const { population, player } = window.game!.game;
        population.npcs.forEach((n) => population.remove(n.id));
        Object.assign(player, [{ x: 20, z: 2 }, { x: -30, z: 24 }, { x: 0, z: 24 }, { x: 30, z: -26 }, { x: -20, z: -26 }, { x: 0, z: 2 }][round]); // prettier-ignore
        population.spawnMany(50);
        window.game!.step(20);
      }, round);
    }
    expect(used.size).toBeGreaterThan(14);
    noErrors();
  });

  test('a small one stays small', async ({ page }) => {
    await openStreet(page, 2);
    expect(await look(page)).toHaveLength(2);
    await page.evaluate(() => window.game!.step(1200, false));
    expect(await look(page)).toHaveLength(2);
  });

  test('keeps its number while people go, never passes the maximum, and stops with the game', async ({ page }) => {
    await openStreet(page, USUAL);
    const found = await page.evaluate(() => {
      const { game } = window.game!;
      const step = (n: number, draw?: boolean) => window.game!.step(n, draw);
      const { population } = game;
      const first = population.npcs.map((n) => n.id);
      first.slice(0, 4).forEach((id) => population.remove(id));
      const after = population.count;
      step(60 * 45, false);
      const refilled = population.count;
      population.spawnMany(500);
      let most = 0;
      for (let i = 0; i < 600; i++) {
        step(1, false);
        most = Math.max(most, population.size);
      }
      const ages = () => population.npcs.map((n) => n.age).join();
      const before = ages();
      game.pause();
      step(120, false);
      const still = ages() === before;
      game.resume();
      return { after, refilled, most, still, kept: population.npcs.filter((n) => first.includes(n.id)).length };
    });
    expect(found).toMatchObject({ after: USUAL - 4, refilled: USUAL, still: true });
    expect(found.most).toBe(MOST);
    expect(found.kept).toBeLessThanOrEqual(4);
  });

  test('follows the player through the town, out of sight', async ({ page }) => {
    await openStreet(page, USUAL);
    const found = await page.evaluate(() => {
      const { game } = window.game!;
      const step = (n: number, draw?: boolean) => window.game!.step(n, draw);
      const { population, player, cameraRig } = game;
      const seen: string[] = [];
      let sentHome = 0;
      const ahead = (x: number, z: number) => {
        const [dx, dz] = [x - player.x, z - player.z];
        const [ax, az] = [-Math.sin(cameraRig.heading), -Math.cos(cameraRig.heading)];
        return dx * ax + dz * az > Math.hypot(dx, dz) * 0.8;
      };
      population.on((e) => {
        if (e.type === 'spawn' && ahead(e.x, e.z)) seen.push(`${e.id} came`);
        if (e.type !== 'despawn') return;
        sentHome++;
        const { x, z } = population.byId(e.id)!.body;
        if (ahead(x, z)) seen.push(`${e.id} went`);
      });
      const far: number[] = [];
      for (const [x, z] of [
        [36, -27],
        [-36, 32],
        [36, 28],
        [-36, -27],
        [36, 2],
      ]) {
        Object.assign(player, { x, z, px: x, pz: z, vx: 0, vz: 0 });
        cameraRig.snapTo(player, 1);
        cameraRig.face(x > 0 ? -Math.PI / 2 : Math.PI / 2);
        step(60 * 30, false);
        far.push(Math.max(...population.npcs.map((n) => Math.hypot(n.body.x - x, n.body.z - z))));
      }
      return { seen, sentHome, far, count: population.count };
    });
    expect(found.seen).toEqual([]);
    expect(found.sentHome).toBeGreaterThan(3);
    expect(Math.max(...found.far)).toBeLessThan(53);
    expect(found.count).toBe(USUAL);
  });

  test('changes nothing about a recorded run', async ({ page }) => {
    const { inputs, samples, log, sounds } = JSON.parse(
      readFileSync(new URL('./traces/event-press.json', import.meta.url), 'utf8'),
    ) as Trace;
    await openManual(page, `scene=play&seed=3&event=press&population=${MOST}`);
    await page.waitForFunction(() => window.game!.game.population.open, null, { timeout: 30_000 });
    const now = await page.evaluate(playRun, { inputs });
    expect(await page.evaluate(() => window.game!.game.population.stats().spawned)).toBeGreaterThanOrEqual(MOST - 1);
    expect(now).toEqual({ inputs: now.inputs, samples, log, sounds });
  });

  test('leaves the player, the camera and both attacks alone', async ({ page }) => {
    const noErrors = watchErrors(page);
    await page.goto(`/?debug=1&scene=play&seed=1&render=cheap&population=${MOST}`);
    await page.waitForFunction(() => (window.game?.game.population.count ?? 0) > 8, null, { timeout: 30_000 });
    await captureMouse(page);
    const now = () =>
      page.evaluate(() => {
        const { player, cameraRig } = window.game!.game;
        return { x: player.x, z: player.z, heading: cameraRig.heading, attack: player.attack.state };
      });
    const start = await now();
    await page.keyboard.down('KeyW');
    await expect.poll(async () => Math.hypot((await now()).x - start.x, (await now()).z - start.z)).toBeGreaterThan(2);
    await page.keyboard.up('KeyW');
    await page.mouse.move(420, 180, { steps: 5 });
    await expect.poll(async () => Math.abs((await now()).heading - start.heading)).toBeGreaterThan(0.05);
    await page.evaluate(() => {
      window.game!.game.player.attack.on((phase, kind) => {
        if (phase === 'strike') document.body.dataset[kind === 'LIGHT_ATTACK' ? 'light' : 'heavy'] = 'yes';
      });
    });
    await page.mouse.click(420, 180);
    await expect(page.locator('body')).toHaveAttribute('data-light', 'yes');
    await expect.poll(async () => (await now()).attack).toBe('IDLE');
    await page.mouse.down({ button: 'right' });
    await expect.poll(async () => (await now()).attack).toBe('HEAVY_CHARGE');
    await page.waitForTimeout(300);
    await page.mouse.up({ button: 'right' });
    await expect(page.locator('body')).toHaveAttribute('data-heavy', 'yes');
    noErrors();
  });

  test('is drawn within a budget', async ({ page }) => {
    await openStreet(page, USUAL);
    const heaviest = await page.evaluate(() => {
      const { game } = window.game!;
      const step = (n: number, draw?: boolean) => window.game!.step(n, draw);
      const { player, cameraRig, stage } = game;
      let [calls, triangles] = [0, 0];
      for (const [x, z] of [
        [-33, 2],
        [0, 2],
        [35, 2],
        [-24, -12],
        [18, 18],
        [-32, 24],
        [5, 24],
        [30, -15],
        [-34, -25],
      ]) {
        Object.assign(player, { x, z, px: x, pz: z, vx: 0, vz: 0 });
        for (const heading of [0, 90, 180, 270]) {
          cameraRig.snapTo(player, 1);
          cameraRig.face((heading * Math.PI) / 180);
          step(40);
          calls = Math.max(calls, stage.renderer.info.render.calls);
          triangles = Math.max(triangles, stage.renderer.info.render.triangles);
        }
      }
      return { calls, triangles };
    });
    test.info().annotations.push({ type: 'heaviest', description: JSON.stringify(heaviest) });
    console.log('heaviest view', heaviest);
    expect(heaviest.calls).toBeLessThan(230);
    // The street alone stays below 380,000, see street.spec.ts. People walk about, so at worst all eight are near, with
    // 20,000 each on average.
    expect(heaviest.triangles).toBeLessThan(540_000);
  });

  test('gives back what it took from the graphics card, run after run', async ({ page }) => {
    await openStreet(page, MOST);
    const found = await page.evaluate(async () => {
      const { game } = window.game!;
      const step = (n: number, draw?: boolean) => window.game!.step(n, draw);
      const { population, stage, npcAssets } = game;
      const { memory } = stage.renderer.info;
      const drawn = () => {
        step(0);
        return { geometries: memory.geometries, textures: memory.textures };
      };
      // Everybody is drawn, wherever they are: so everybody is in the graphics card.
      const show = () => population.npcs.forEach((n) => n.character.root.traverse((o) => (o.frustumCulled = false)));
      population.clear();
      const empty = drawn();
      const after: (typeof empty)[] = [];
      let fullest = 0;
      let came = 0;
      for (let i = 0; i < 25; i++) {
        await population.initialize();
        step(12, false);
        show();
        came += population.count;
        fullest = Math.max(fullest, drawn().textures);
        population.clear();
        after.push(drawn());
      }
      const { active, looks, ready } = npcAssets.stats();
      const error = stage.renderer.getContext().getError();
      return { empty, last: after.at(-1)!, second: after[1], fullest, came, active, looks, ready: ready.length, error };
    });
    expect(found.came).toBeGreaterThan(250);
    expect(found.fullest).toBeGreaterThan(found.empty.textures + 9);
    expect(found.last).toEqual(found.empty);
    expect(found.last).toEqual(found.second);
    expect(found).toMatchObject({ active: 0, looks: 0, ready: 6, error: 0 });
  });

  test('is not on the title, and a new run starts with new people', async ({ page }) => {
    const noErrors = watchErrors(page);
    await openManual(page, `seed=1&population=${USUAL}`);
    await page.waitForFunction(() => window.game!.game.npcAssets.stats().ready.length === 6, null, { timeout: 30_000 });
    await page.evaluate(() => window.game!.step(60));
    expect(await look(page)).toEqual([]);
    const ids: string[][] = [];
    for (let i = 0; i < 2; i++) {
      await page.evaluate(() => window.game!.game.start());
      await page.waitForFunction(() => window.game!.game.population.open);
      await page.evaluate(() => window.game!.step(20));
      ids.push((await look(page)).map((n) => n.id));
    }
    expect(ids.map((run) => run.length)).toEqual([USUAL, USUAL]);
    expect(ids[0].filter((id) => ids[1].includes(id))).toEqual([]);
    await page.evaluate(() => window.game!.game.go('title'));
    expect(await look(page)).toEqual([]);
    noErrors();
  });

  test('goes on without files that are missing, with some and with none', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/models/npc/{lazy,runner}.glb', (route) => route.fulfill({ status: 404, body: '' }));
    await openStreet(page, USUAL);
    const kinds = (await look(page)).map((n) => n.kind);
    expect(kinds).toHaveLength(USUAL);
    expect(kinds).not.toContain('lazy');
    expect(kinds).not.toContain('runner');

    await page.route('**/models/npc/*.glb', (route) => route.fulfill({ status: 404, body: '' }));
    await openManual(page, 'scene=play&seed=1&population=8');
    await page.waitForFunction(() => window.game!.game.npcAssets.stats().failed.length === 6, null, {
      timeout: 30_000,
    });
    const x = await page.evaluate(() => {
      const handle = window.game!;
      const { game } = handle;
      handle.hold('KeyW', true);
      handle.step(120);
      return { count: game.population.count, open: game.population.open, ran: game.player.z };
    });
    expect(x).toMatchObject({ count: 0, open: false });
    expect(errors).toEqual([]);
  });

  test('gives everything back when the game ends', async ({ page }) => {
    await openStreet(page, MOST);
    const left = await page.evaluate(() => {
      const { game } = window.game!;
      const { memory } = game.stage.renderer.info;
      game.crowd.clear();
      game.dispose();
      return { ...memory, count: game.population.count, active: game.npcAssets.stats().active };
    });
    expect(left).toMatchObject({ count: 0, active: 0 });
    expect(left.geometries).toBeLessThan(5);
    expect(left.textures).toBeLessThan(5);
  });
});

test.describe('the view of the spawn zones', () => {
  test('shows zones, numbers and events, and takes them away again', async ({ page }) => {
    const noErrors = watchErrors(page);
    const said: string[] = [];
    page.on('console', (m) => m.text().startsWith('[population]') && said.push(m.text()));
    await openManual(page, 'spawns=1&seed=1&population=5');
    await page.waitForFunction(() => window.game!.game.population.open, null, { timeout: 30_000 });
    await expect(page.locator('.population-panel')).toBeVisible();
    await page.evaluate(() => {
      window.game!.step(20);
      const { population } = window.game!.game;
      population.remove(population.npcs[0].id);
      population.spawnMany(1);
      window.game!.step(2);
    });
    await expect(page.locator('.population-panel')).toContainText('5 / 12');
    await expect(page.locator('.population-panel')).toContainText(/npc-\d+/);
    await expect(page.locator('.population-tag')).toHaveCount(5);
    const marks = () => page.evaluate(() => !!window.game!.game.stage.scene.getObjectByName('population debug'));
    expect(await marks()).toBe(true);
    expect(said.some((s) => /spawn npc-\d+ \w+ in /.test(s))).toBe(true);
    expect(said.some((s) => /despawn npc-\d+/.test(s))).toBe(true);
    await page.keyboard.press('KeyZ');
    expect(await marks()).toBe(false);
    await expect(page.locator('.population-panel')).toHaveCount(0);
    await expect(page.locator('.population-tag')).toHaveCount(0);
    noErrors();
  });

  test('is never loaded for players', async ({ page }) => {
    const asked: string[] = [];
    const said: string[] = [];
    page.on('request', (r) => asked.push(r.url()));
    page.on('console', (m) => said.push(m.text()));
    await page.goto('/?scene=play&render=cheap');
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
    // The people themselves are there.
    await expect.poll(() => asked.filter((u) => u.includes('models/npc/')).length, { timeout: 30_000 }).toBe(6);
    await page.keyboard.press('KeyZ');
    await page.waitForTimeout(500);
    expect(asked.filter((u) => u.includes('PopulationDebug'))).toEqual([]);
    expect(said.filter((s) => s.startsWith('[population]'))).toEqual([]);
    await expect(page.locator('.population-panel')).toHaveCount(0);
  });
});
