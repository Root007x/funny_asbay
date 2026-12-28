import { expect, test, type Page } from '@playwright/test';
import { captureMouse, openManual, watchErrors } from './helpers';

/** Puts the player somewhere on the real street, with the camera behind them looking along a heading in degrees. */
const stand = (page: Page, x: number, z: number, heading = 0, tilt?: number) =>
  page.evaluate(
    ({ x, z, heading, tilt }) => {
      const { game } = window.game!;
      Object.assign(game.player, { x, z, px: x, pz: z, vx: 0, vz: 0 });
      game.cameraRig.snapTo(game.player, 1);
      game.cameraRig.face((heading * Math.PI) / 180, tilt);
    },
    { x, z, heading, tilt },
  );

/** Takes steps and measures the camera after each one. */
const film = (page: Page, count: number) =>
  page.evaluate((n) => {
    const handle = window.game!;
    const { game } = handle;
    const { camera } = game.stage;
    const { cameraRig: rig, player } = game;
    const frames = [];
    for (let i = 0; i < n; i++) {
      handle.step(1);
      const { x, y, z } = camera.position;
      // How deep the lens is in anything that fills the view.
      let deepest = 0;
      for (const b of game.street.viewBoxes) {
        const sides = [x - b.x0, b.x1 - x, y - b.y0, b.y1 - y, z - b.z0, b.z1 - z];
        deepest = Math.max(deepest, Math.min(...sides));
      }
      const chest = camera.position
        .clone()
        .set(player.x, player.y + 1, player.z)
        .project(camera);
      frames.push({
        ...{ x, y, z, deepest, distance: rig.distance, heading: rig.heading },
        // The sideways axis of the camera is level when the horizon is.
        level: Math.abs(camera.matrixWorld.elements[1]),
        screen: { x: chest.x, y: chest.y, z: chest.z },
        player: { x: player.x, y: player.y, z: player.z, speed: player.speed },
      });
    }
    return frames;
  }, count);
type Frame = Awaited<ReturnType<typeof film>>[number];

/** The longest way the camera went in one step, apart from what the player did. */
const largestMove = (frames: Frame[]) =>
  Math.max(
    ...frames.slice(1).map((f, i) => {
      const b = frames[i];
      return Math.hypot(f.x - b.x, f.y - b.y, f.z - b.z);
    }),
  );
function expectFramed(frames: Frame[]) {
  for (const { screen, level, deepest } of frames) {
    expect(Math.abs(screen.x)).toBeLessThan(0.35);
    expect(Math.abs(screen.y)).toBeLessThan(0.6);
    expect(screen.z).toBeLessThan(1);
    expect(level).toBeLessThan(1e-6);
    expect(deepest).toBe(0);
  }
}

/** Moves the captured mouse, with steps after each move. It has no edge to run into. */
const mouse = { x: 320, y: 180 };
async function look(page: Page, dx: number, dy: number): Promise<Frame[]> {
  const from = { ...mouse };
  const frames = [];
  for (let i = 1; i <= 5; i++) {
    Object.assign(mouse, { x: from.x + (dx * i) / 5, y: from.y + (dy * i) / 5 });
    await page.mouse.move(mouse.x, mouse.y);
    frames.push(...(await film(page, 2)));
  }
  return [...frames, ...(await film(page, 60))];
}

test.describe('the camera', () => {
  let noErrors: () => void;
  test.beforeEach(async ({ page }) => {
    noErrors = watchErrors(page);
    await openManual(page, 'scene=play&seed=1');
    await stand(page, 0, 4);
  });
  test.afterEach(() => noErrors());

  /** Takes the mouse, and waits until the click's attack is over. */
  const takeMouse = async (page: Page) => {
    await captureMouse(page);
    Object.assign(mouse, { x: 320, y: 180 });
    await film(page, 60);
  };

  test('stays still behind a player who stands still', async ({ page }) => {
    const frames = await film(page, 60);
    expectFramed(frames);
    expect(largestMove(frames)).toBeLessThan(0.001);
    expect(frames[0].z).toBeGreaterThan(frames[0].player.z + 6);
  });

  for (const [how, keys] of [
    ['walks', ['KeyA']],
    ['sprints', ['KeyA', 'ShiftLeft']],
  ] as const) {
    test(`follows a player who ${how} and turns round`, async ({ page }) => {
      for (const key of keys) await page.keyboard.down(key);
      const there = await film(page, 60);
      await page.keyboard.up('KeyA');
      await page.keyboard.down('KeyD');
      const all = [...there, ...(await film(page, 80))];
      expectFramed(all);
      expect(largestMove(all)).toBeLessThan(0.2);
      expect(there.at(-1)!.x).toBeLessThan(-5);
    });
  }

  test('follows a jump and the landing without a jolt', async ({ page }) => {
    await page.keyboard.press('Space');
    const frames = await film(page, 80);
    const highest = Math.max(...frames.map((f) => f.y)) - frames[0].y;
    expect(highest).toBeGreaterThan(0.5);
    expect(largestMove(frames)).toBeLessThan(0.15);
    expect(frames.at(-1)!.y).toBeCloseTo(frames[0].y, 1);
    expectFramed(frames);
  });

  test('the captured mouse looks around; the free one does not', async ({ page }) => {
    await page.mouse.move(100, 100);
    await page.mouse.move(500, 200);
    expect((await film(page, 5)).at(-1)!.heading).toBe(0);
    await takeMouse(page);
    const frames = await look(page, 300, 0);
    expect(frames.at(-1)!.heading).toBeCloseTo((-300 * 0.14 * Math.PI) / 180, 2);
    expectFramed(frames);
    // Looking does not move the player.
    expect(frames.at(-1)!.player.x).toBeCloseTo(0, 5);
  });

  test('never flips over, however far the mouse goes up or down', async ({ page }) => {
    await takeMouse(page);
    for (let i = 0; i < 5; i++) expectFramed(await look(page, 0, 300));
    const high = (await film(page, 1))[0];
    expect(high.y).toBeGreaterThan(9);
    expect(high.z).toBeGreaterThan(high.player.z + 1);
    for (let i = 0; i < 6; i++) await look(page, 0, -300);
    const low = (await film(page, 1))[0];
    expect(low.y).toBeGreaterThan(1.5);
    expect(low.y).toBeLessThan(3.5);
  });

  test('up always runs away from the camera, also while it turns', async ({ page }) => {
    // To the west, where the road is free.
    await takeMouse(page);
    await look(page, -600, 0);
    await page.keyboard.down('KeyW');
    const before = (await film(page, 20)).at(-1)!;
    const after = (await film(page, 15)).at(-1)!;
    const way = Math.atan2(before.player.x - after.player.x, before.player.z - after.player.z);
    expect(way).toBeCloseTo(after.heading, 1);
    // Turning on the run changes the way too.
    await look(page, 120, 0);
    const [first, last] = [(await film(page, 1))[0], (await film(page, 10)).at(-1)!];
    const turned = Math.atan2(first.player.x - last.player.x, first.player.z - last.player.z);
    expect(turned).toBeCloseTo(last.heading, 1);
    expect(turned).not.toBeCloseTo(way, 1);
    await page.keyboard.up('KeyW');
  });

  test('comes closer for walls and buses, never enters them, and goes back out smoothly', async ({ page }) => {
    // Behind the camera: a block of flats, a bus it can look over, and a low house, which a low camera cannot.
    for (const [x, z, tilt, over] of [
      [-20, -26, undefined, false],
      [-20.5, -11.4, undefined, true],
      [7.4, -2.6, 3, false],
    ] as const) {
      await stand(page, x, z, 180, tilt);
      // The camera was put down inside the house; it has settled when it has come out of it.
      const settled = (await film(page, 90)).slice(40);
      expectFramed(settled);
      for (const f of settled) expect(f.distance).toBeGreaterThan(3);
      if (over) expect(settled.at(-1)!.y).toBeGreaterThan(6);
      else expect(settled.at(-1)!.distance).toBeLessThan(9.2);

      // Off into the open: back to the full distance without a jolt.
      const before = settled.at(-1)!;
      const back = [before];
      for (let i = 0; i < 20; i++) {
        await page.evaluate(() => window.game!.game.cameraRig.turn({ turn: 9, tilt: 0 }));
        back.push(...(await film(page, 2)));
      }
      back.push(...(await film(page, 150)));
      if (!over) expect(back.at(-1)!.distance).toBeGreaterThan(before.distance);
      expect(largestMove(back)).toBeLessThan(1.6);
      for (const f of back) expect(f.deepest).toBe(0);
    }
  });

  // In parts, so that they can run at the same time.
  for (const [part, from, to] of [
    ['west', -37, -14],
    ['middle', -13, 12],
    ['east', 13, 37],
  ] as const)
    test(`every open place in the ${part}, from every side: room, sight and no lens in a wall`, async ({ page }) => {
      const found = await page.evaluate(
        ([from, to]) => {
          const { game } = window.game!;
          const { cameraRig: rig, stage, street } = game;
          const blockers = { boxes: street.viewBoxes, solids: [] };
          const bad: string[] = [];
          let views = 0;
          for (let x = from; x <= to; x += 2) {
            for (let z = -31.2; z <= 34.4; z += 1.6) {
              if (game.nav.blocked(x, z) || street.collision.solidAt(x, z, 0.5)) continue;
              const player = { x, y: 0, z };
              rig.snapTo(player, 1);
              // Turns all the way round, a little every step.
              for (let i = 0; i < 330; i++) {
                rig.turn({ turn: 1.12, tilt: 0 });
                rig.step(player, blockers, 1, 1 / 60);
                if (i < 60) continue; // It began wherever the walls were.
                views++;
                rig.draw(stage, 1, 0, 0);
                const { x: cx, y: cy, z: cz } = stage.camera.position;
                const inside = street.viewBoxes.some(
                  (b) =>
                    cx > b.x0 - 0.3 &&
                    cx < b.x1 + 0.3 &&
                    cy > b.y0 - 0.3 &&
                    cy < b.y1 + 0.3 &&
                    cz > b.z0 - 0.3 &&
                    cz < b.z1 + 0.3,
                );
                if (inside) bad.push(`in a wall: ${x} ${z} ${i}`);
                if (rig.distance < 1.5) bad.push(`too close: ${x} ${z} ${i}`);
              }
            }
          }
          return { views, bad: bad.slice(0, 5), count: bad.length };
        },
        [from, to] as const,
      );
      expect(found.views).toBeGreaterThan(60_000);
      expect(found.bad, `${found.count} of ${found.views}`).toEqual([]);
    });

  for (const start of [11, 21, 41])
    test(`wild run ${start} through the street: no jolts, no walls, no lost camera`, async ({ page }) => {
      const worst = await page.evaluate((start) => {
        const handle = window.game!;
        const { game } = handle;
        const { cameraRig: rig, player, stage, street } = game;
        let seed = start;
        const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const last = { x: 0, y: 0, z: 0, heading: 0 };
        const worst = { move: 0, cuts: 0, deepest: 0, closest: 99, offX: 0, finite: true };
        for (let i = 0; i < 60 * 120; i++) {
          if (i % 25 === 0)
            for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft']) handle.hold(k, chance() < 0.45);
          if (chance() < 0.02) handle.press('Space');
          // Looking around in long slow drags.
          rig.turn({ turn: Math.sin(i / 90) * 1.4, tilt: Math.cos(i / 140) * 0.3 });
          const { hidden } = rig as unknown as { hidden: number };
          handle.step(1, false);
          rig.draw(stage, 1, 0, 0);
          const { x, y, z } = stage.camera.position;
          // What turning itself does to a camera at the end of its arm is no jolt.
          const swing = Math.abs(rig.heading - last.heading) * 10;
          const move = i > 0 ? Math.hypot(x - last.x, y - last.y, z - last.z) - swing : 0;
          // Who has been out of sight for over half a second is shown again by a cut; see PATIENCE.
          if (hidden > 0.55 && move > 1.5) worst.cuts++;
          else worst.move = Math.max(worst.move, move);
          Object.assign(last, { x, y, z, heading: rig.heading });
          for (const b of street.viewBoxes)
            worst.deepest = Math.max(
              worst.deepest,
              Math.min(x - b.x0, b.x1 - x, y - b.y0, b.y1 - y, z - b.z0, b.z1 - z),
            );
          // From the player themself: a risen camera looks at a point above them.
          worst.closest = Math.min(worst.closest, Math.hypot(x - player.x, y - player.y - 1, z - player.z));
          stage.camera.updateMatrixWorld();
          const chest = stage.camera.position
            .clone()
            .set(player.x, player.y + 1, player.z)
            .project(stage.camera);
          worst.offX = Math.max(worst.offX, Math.abs(chest.x));
          worst.finite &&= [x, y, z, chest.x].every(Number.isFinite);
        }
        return worst;
      }, start);
      expect(worst.finite).toBe(true);
      expect(worst.deepest).toBe(0);
      expect(worst.closest).toBeGreaterThan(2);
      expect(worst.move).toBeLessThan(1.5);
      expect(worst.cuts).toBeLessThanOrEqual(1);
      expect(worst.offX).toBeLessThan(0.6);
    });

  test('one absurd jump of the mouse does not throw the camera round', async ({ page }) => {
    await takeMouse(page);
    await page.mouse.move(320 + 5000, 180);
    expect(Math.abs((await film(page, 60)).at(-1)!.heading)).toBeLessThan(0.6);
  });

  test('the mouse looks around only while the chase is on', async ({ page }) => {
    await takeMouse(page);
    await look(page, 100, 0);
    const before = (await film(page, 1))[0].heading;
    await page.keyboard.press('KeyP');
    await page.evaluate(() => window.game!.step(2));
    for (let i = 0; i < 5; i++) await page.mouse.move(100 + i * 80, 300);
    await page.evaluate(() => window.game!.step(2));
    await page.keyboard.press('KeyP');
    expect((await film(page, 40)).at(-1)!.heading).toBeCloseTo(before, 5);
  });

  test('the first finger runs and the second looks', async ({ page }) => {
    const touch = (type: string, pointerId: number, clientX: number, clientY: number) =>
      page.dispatchEvent('.game-canvas', type, {
        ...{ pointerId, pointerType: 'touch', bubbles: true, clientX, clientY },
      });
    await touch('pointerdown', 1, 150, 250);
    await touch('pointermove', 1, 260, 250);
    expect((await film(page, 20)).at(-1)!.heading).toBe(0);
    await touch('pointerdown', 2, 500, 150);
    await touch('pointermove', 2, 400, 150);
    const looking = (await film(page, 40)).at(-1)!;
    expect(looking.heading).toBeCloseTo((100 * 0.28 * Math.PI) / 180, 2);
    expect(looking.player.speed).toBeGreaterThan(8);
    // Lifting the looking finger leaves the running one alone.
    await touch('pointerup', 2, 400, 150);
    expect((await film(page, 10)).at(-1)!.player.speed).toBeGreaterThan(8);
    await touch('pointerup', 1, 260, 250);
    expect((await film(page, 60)).at(-1)!.player.speed).toBeLessThan(0.1);
  });

  test('a new window shape keeps the player in the picture', async ({ page }) => {
    for (const size of [
      { width: 360, height: 640 },
      { width: 900, height: 380 },
    ]) {
      await page.setViewportSize(size);
      await expect
        .poll(() => page.evaluate(() => window.game!.game.stage.camera.aspect), { timeout: 20_000 })
        .toBeCloseTo(size.width / size.height, 3);
      expectFramed((await film(page, 90)).slice(-1));
    }
  });

  test('the arrow points the right way from any side', async ({ page }) => {
    // The robot's nearest person is to the west: left when looking north, right when looking south.
    const arrowX = async (heading: number) => {
      await stand(page, 20, 2, heading);
      await film(page, 2);
      return page.evaluate(() => {
        const { game } = window.game!;
        const person = { x: game.player.x - 60, z: game.player.z };
        const hud = game as unknown as { hud: { aim(p: object): void; frame: { arrowTransform: string } } };
        hud.hud.aim(person);
        return Number(/translate\(([-\d.]+)px/.exec(hud.hud.frame.arrowTransform)![1]);
      });
    };
    expect(await arrowX(0)).toBeLessThan(200);
    expect(await arrowX(180)).toBeGreaterThan(440);
  });
});
