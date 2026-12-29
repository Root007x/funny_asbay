import { expect, test, type Page } from '@playwright/test';
import { captureMouse, openManual, watchErrors } from './helpers';

/** Stands the player somewhere, at rest, with the camera behind them looking along a heading in degrees. */
const stand = (page: Page, x: number, z: number, heading = 0) =>
  page.evaluate(
    ({ x, z, heading }) => {
      const { game } = window.game!;
      Object.assign(game.player, { x, z, px: x, pz: z, y: 0, vx: 0, vy: 0, vz: 0, grounded: true });
      game.cameraRig.snapTo(game.player, 1);
      game.cameraRig.face((heading * Math.PI) / 180);
    },
    { x, z, heading },
  );

/** Holds the keys for a number of steps and notes where the player is after each one. */
async function run(page: Page, keys: readonly string[], count: number) {
  for (const key of keys) await page.keyboard.down(key);
  const way = await page.evaluate((n) => {
    const handle = window.game!;
    const { player, street, cameraRig } = handle.game;
    return Array.from({ length: n }, () => {
      handle.step(1, false);
      const { x, y, z, speed, grounded } = player;
      const depth = street.collision.depthAt(x, z, 0.5, y + 0.25);
      return { x, y, z, speed, grounded, depth, back: cameraRig.distance };
    });
  }, count);
  for (const key of keys) await page.keyboard.up(key);
  // Whatever the test is about: never inside anything, and never thrown.
  for (const [i, p] of way.entries()) {
    expect(p.depth).toBeLessThan(0.02);
    if (i) expect(Math.hypot(p.x - way[i - 1].x, p.z - way[i - 1].z)).toBeLessThan(0.26);
  }
  return way;
}

/** Walks to a place with W held, looking where the way leads, as a player does. Returns the seconds it took. */
const walkTo = (page: Page, x: number, z: number) =>
  page.evaluate(
    ({ x, z }) => {
      const handle = window.game!;
      const { player, nav, cameraRig, street } = handle.game;
      const way = nav.flowTo(x, z);
      let steps = 0;
      let deepest = 0;
      handle.hold('KeyW', true);
      while (Math.hypot(player.x - x, player.z - z) > 0.8 && steps < 60 * 20) {
        let [bx, bz, best]: number[] = [x, z, 1e9];
        for (let a = 0; a < 16; a++) {
          const [px, pz] = [player.x + Math.sin(a * 0.3927) * 1.1, player.z + Math.cos(a * 0.3927) * 1.1];
          const left = way[nav.cellOf(px, pz)] ?? -1;
          if (left >= 0 && left < best) [bx, bz, best] = [px, pz, left];
        }
        cameraRig.face(Math.atan2(-(bx - player.x), -(bz - player.z)));
        for (let i = 0; i < 3; i++) {
          handle.step(1, false);
          deepest = Math.max(deepest, street.collision.depthAt(player.x, player.z, 0.5, player.y + 0.25));
        }
        steps += 3;
      }
      handle.hold('KeyW', false);
      return { seconds: steps / 60, deepest };
    },
    { x, z },
  );

test.describe('collision in the running game', () => {
  let noErrors: () => void;
  test.beforeEach(async ({ page }) => {
    noErrors = watchErrors(page);
    await openManual(page, 'scene=play&seed=1');
    // Nobody and nothing gets in the way by chance.
    await page.evaluate(() => {
      window.game!.game.events.cooldown.wait = 1e9;
      window.game!.game.crowd.clear();
    });
  });
  test.afterEach(() => noErrors());

  test('a building stops who walks straight at it', async ({ page }) => {
    await stand(page, 19, -27);
    const way = await run(page, ['KeyW', 'ShiftLeft'], 120);
    const end = way[way.length - 1];
    // The front of the house is at -32.2, with its frames a little before it.
    expect(end.z).toBeCloseTo(-31.5, 1);
    expect(end.x).toBeCloseTo(19, 1);
    expect(end.speed).toBeLessThan(0.05);
  });

  test('along a wall the player slides, at a steady pace', async ({ page }) => {
    await stand(page, -22, -21.3, 225);
    const way = await run(page, ['KeyW'], 80);
    const along = way.slice(30, 70);
    for (const p of along) {
      expect(p.z).toBeCloseTo(-20.61, 1);
      expect(p.speed).toBeGreaterThan(5);
      expect(p.speed).toBeLessThan(6.5);
    }
    expect(along[39].x - along[0].x).toBeGreaterThan(3.4);
  });

  test('a corner that is brushed lets the player round it', async ({ page }) => {
    // The end of the flower shop lies a little in the way.
    await stand(page, -7.2, 15.8, 180);
    const way = await run(page, ['KeyW'], 70);
    const end = way[way.length - 1];
    expect(end.z).toBeGreaterThan(21);
    // Pushed aside by no more than it takes, and a little sway.
    expect(end.x).toBeGreaterThan(-6.91);
    expect(end.x).toBeLessThan(-6.5);
    for (const p of way.slice(20)) expect(p.speed).toBeGreaterThan(3);
  });

  test('a parked bus stops the player, and leads them past it on a diagonal', async ({ page }) => {
    await stand(page, -27.8, -4.6);
    const straight = await run(page, ['KeyW'], 90);
    expect(straight[89].z).toBeCloseTo(-7.55, 1);
    const diagonal = await run(page, ['KeyW', 'KeyD'], 200);
    // Along its side, round its nose and on.
    expect(diagonal[60].x).toBeGreaterThan(-26);
    expect(diagonal[199].z).toBeLessThan(-12);
  });

  test('the market can be walked from its gate to the shops, and the tea stall all the way round', async ({ page }) => {
    await stand(page, 29, 8);
    for (const [x, z] of [
      [15, 18.6],
      [31, 18.6],
      [24, 28.4],
      [11, 28],
    ]) {
      const { seconds, deepest } = await walkTo(page, x, z);
      expect(seconds, `${x} ${z}`).toBeLessThan(8);
      expect(deepest).toBeLessThan(0.02);
    }
    await stand(page, -4, -5.2);
    for (const [x, z] of [
      [0.6, -9],
      [-4, -11.8],
      [-10, -9],
      [-4, -5.2],
    ]) {
      const { seconds, deepest } = await walkTo(page, x, z);
      expect(seconds, `${x} ${z}`).toBeLessThan(5);
      expect(deepest).toBeLessThan(0.02);
    }
  });

  test('a jump lands once, on the road, on a flower bed and back beside it', async ({ page }) => {
    const landings = (way: { grounded: boolean }[]) => way.filter((p, i) => i && p.grounded && !way[i - 1].grounded);
    await stand(page, 10, 2);
    const flat = await run(page, ['Space'], 80);
    expect(Math.max(...flat.map((p) => p.y))).toBeCloseTo(1.5, 1);
    expect(landings(flat)).toHaveLength(1);
    expect(flat[79]).toMatchObject({ y: 0, grounded: true });

    // The bed between the campus gate and the wall: 0.9 deep and 0.37 high.
    await stand(page, 34.6, -12.6, 180);
    const blocked = await run(page, ['KeyW'], 40);
    expect(blocked[39].z).toBeCloseTo(-11.55, 1);
    await page.keyboard.press('Space');
    const up = await run(page, ['KeyW'], 10);
    const onto = [...up, ...(await run(page, [], 60))];
    expect(landings(onto)).toHaveLength(1);
    expect(onto[69].y).toBeCloseTo(0.37);
    const off = await run(page, ['KeyS'], 60);
    expect(landings(off)).toHaveLength(1);
    expect(off[59]).toMatchObject({ y: 0, grounded: true });
  });

  test('the edge of the world holds everywhere, and always behind something one can see', async ({ page }) => {
    const found = await page.evaluate(() => {
      const { nav, street } = window.game!.game;
      const { collision } = street;
      const seen = collision.obstaclesNear(0, 0, 200, []).filter((c) => c.kind !== 'boundary');
      const World = collision.constructor as new (statics: typeof seen) => typeof collision;
      const visible = new World(seen);
      const escaped: string[] = [];
      const invisible: string[] = [];
      let tried = 0;
      // From every open cell near an edge, straight at it.
      for (let cell = 0; cell < nav.cols * nav.rows; cell += 3) {
        const start = nav.centreOf(cell);
        if (nav.blocked(start.x, start.z)) continue;
        for (const [dx, dz] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const o = { ...start };
          let [x, z] = [o.x, o.z];
          for (let i = 0; i < 40; i++) {
            [x, z] = [o.x, o.z];
            collision.move(o, dx * 0.2, dz * 0.2, 0.5);
          }
          tried++;
          if (Math.abs(o.x) > 38.9 || o.z < -32.2 || o.z > 36) escaped.push(`${o.x} ${o.z}`);
          // Whoever was stopped has something in front of them that is drawn.
          const stopped = Math.hypot(o.x - x, o.z - z) < 0.01;
          if (stopped && !visible.solidAt(o.x + dx * 0.25, o.z + dz * 0.25, 0.55))
            invisible.push(`${o.x.toFixed(1)} ${o.z.toFixed(1)} going ${dx} ${dz}`);
        }
      }
      return { tried, escaped, invisible: [...new Set(invisible)] };
    });
    expect(found.tried).toBeGreaterThan(5000);
    expect(found.escaped).toEqual([]);
    expect(found.invisible).toEqual([]);
  });

  test('the player runs into the barricade at the end of the road and stays in the game', async ({ page }) => {
    for (const [x, heading, edge] of [
      [-32, 90, -38.4],
      // The east end is the border.
      [30, 270, 34.3],
    ] as const) {
      await stand(page, x, 2, heading);
      const way = await run(page, ['KeyW', 'ShiftLeft', 'Space'], 120);
      expect(way[119].x).toBeCloseTo(edge, 1);
    }
  });

  test('with a wall behind it the camera comes closer or rises, and goes back smoothly', async ({ page }) => {
    // Their back to a house: the camera would be inside it.
    await stand(page, 19, -31.2, 180);
    const film = (count: number) =>
      page.evaluate((n) => {
        const handle = window.game!;
        const { stage, cameraRig, street, player } = handle.game;
        return Array.from({ length: n }, () => {
          const { x: px, z: pz } = player;
          handle.step(1);
          const { x, y, z } = stage.camera.position;
          const inside = street.viewBoxes.some(
            (b) => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && z > b.z0 && z < b.z1,
          );
          return { x, y, z, inside, back: cameraRig.distance, moved: Math.hypot(player.x - px, player.z - pz) };
        });
      }, count);
    await film(90);
    const near = await film(30);
    expect(near.some((f) => f.inside)).toBe(false);
    const still = near.map((f) => Math.hypot(f.x - near[0].x, f.y - near[0].y, f.z - near[0].z));
    // At rest it does not tremble.
    expect(Math.max(...still)).toBeLessThan(0.05);

    await page.keyboard.down('KeyW');
    const away = await film(150);
    await page.keyboard.up('KeyW');
    expect(away.some((f) => f.inside)).toBe(false);
    for (let i = 1; i < away.length; i++) {
      const step = Math.hypot(away[i].x - away[i - 1].x, away[i].y - away[i - 1].y, away[i].z - away[i - 1].z);
      expect(step).toBeLessThan(0.45);
    }
    expect(near[29].back).toBeLessThan(away[149].back - 1);
    expect(away[149].back).toBeGreaterThan(9.3);
    // The camera's walls never hold the player.
    expect(away[60].moved).toBeGreaterThan(0.13);
  });

  test('the mouse turns the camera and attacks, also right at a wall', async ({ page }) => {
    await stand(page, 19, -31.4);
    await captureMouse(page);
    const before = await page.evaluate(() => {
      window.game!.step(60);
      return window.game!.game.cameraRig.heading;
    });
    await page.mouse.move(420, 180);
    const after = await page.evaluate(() => {
      window.game!.step(30);
      return window.game!.game.cameraRig.heading;
    });
    expect(Math.abs(after - before)).toBeGreaterThan(0.1);

    const attack = () => page.evaluate(() => window.game!.game.player.attack.state);
    await page.mouse.down({ button: 'left' });
    await run(page, ['KeyW'], 2);
    expect(await attack()).toBe('LIGHT_ATTACK');
    await page.mouse.up({ button: 'left' });
    await run(page, ['KeyW'], 60);
    await page.mouse.down({ button: 'right' });
    await run(page, ['KeyW'], 30);
    expect(await attack()).toBe('HEAVY_CHARGE');
    await page.mouse.up({ button: 'right' });
    // It steps in toward the wall, and not into it: run() checks every step.
    await run(page, ['KeyW'], 6);
    expect(await attack()).toBe('HEAVY_ATTACK');
    await run(page, ['KeyW'], 60);
  });
});

test('the crowd keeps out of the walls too, with everything going on', async ({ page }) => {
  const noErrors = watchErrors(page);
  await openManual(page, 'scene=play&seed=6');
  const worst = await page.evaluate(() => {
    const handle = window.game!;
    const { game } = handle;
    const { collision } = game.street;
    const still = new (collision.constructor as new (s: typeof collision.statics) => typeof collision)(
      collision.statics,
    );
    let deepest = 0;
    let seen = 0;
    let at = '';
    for (let i = 0; i < 60 * 180; i++) {
      if (i % 40 === 0) {
        handle.hold('KeyW', i % 80 === 0);
        handle.hold('KeyD', i % 120 === 0);
        handle.press('KeyF');
      }
      handle.step(1, false);
      for (const n of game.crowd.npcs) {
        // Who was knocked away comes down wherever they come down.
        if (!['running', 'returning', 'detected'].includes(n.mode) || n.lift > 0) continue;
        seen++;
        const depth = still.depthAt(n.x, n.z, 0.42);
        if (depth > deepest) [deepest, at] = [depth, `${n.x.toFixed(1)} ${n.z.toFixed(1)} after ${i}`];
      }
    }
    return { deepest, seen, at };
  });
  expect(worst.seen).toBeGreaterThan(1000);
  expect(worst.deepest, worst.at).toBeLessThan(0.05);
  noErrors();
});

test.describe('the debug view', () => {
  const shown = (page: Page) =>
    page.evaluate(() => {
      const handle = window.game!;
      handle.step(1);
      const { stage, player } = handle.game;
      const { memory } = stage.renderer.info;
      const group = stage.scene.getObjectByName('collision debug');
      return { parts: group?.children.length ?? 0, onPlayer: player.person.root.children.length, ...memory };
    });

  test('is never loaded in a normal game', async ({ page }) => {
    const files: string[] = [];
    page.on('request', (r) => files.push(r.url()));
    await openManual(page, 'scene=play&seed=1');
    await page.keyboard.press('KeyC');
    expect((await shown(page)).parts).toBe(0);
    expect(files.filter((f) => f.includes('CollisionDebug'))).toEqual([]);
  });

  test('shows with ?collision=1, and C takes all of it away and brings it back', async ({ page }) => {
    const noErrors = watchErrors(page);
    await openManual(page, 'scene=play&seed=1&collision=1');
    await expect.poll(async () => (await shown(page)).parts).toBeGreaterThan(10);
    const on = await shown(page);
    await page.keyboard.press('KeyC');
    const off = await shown(page);
    expect(off.parts).toBe(0);
    expect(off.onPlayer).toBe(on.onPlayer - 1);
    await page.keyboard.press('KeyC');
    expect(await shown(page)).toEqual(on);
    await page.keyboard.press('KeyC');
    // Nothing stays behind on the graphics card.
    expect(await shown(page)).toEqual(off);
    noErrors();
  });
});
