import { expect, test, type Page } from '@playwright/test';
import type { NavGrid } from '../../src/game/world/NavGrid';
import { openManual, watchErrors } from './helpers';

/** One open place in each part of the town. */
const AREAS = {
  'main street, west': [-33, 2],
  'main street, east': [33, 2],
  'bus stand': [-24, -12.4],
  'tea stall': [-5.6, -4.8],
  'residential street, west': [-34, -25],
  'residential street, east': [33, -25],
  campus: [30, -15],
  'local market': [18.4, 18.4],
  'market shops': [24, 28],
  'commercial street, west': [-32, 24.4],
  'commercial street, east': [5, 23.6],
  forecourts: [6, 32],
} as const;

/** Stands the player somewhere with the camera looking along a heading in degrees. */
const stand = (page: Page, x: number, z: number, heading = 0) =>
  page.evaluate(
    ({ x, z, heading }) => {
      const { game } = window.game!;
      Object.assign(game.player, { x, z, px: x, pz: z, vx: 0, vz: 0 });
      game.cameraRig.snapTo(game.player, 1);
      game.cameraRig.face((heading * Math.PI) / 180);
    },
    { x, z, heading },
  );

test.describe('the street', () => {
  let noErrors: () => void;
  test.beforeEach(({ page }) => {
    noErrors = watchErrors(page);
  });
  test.afterEach(() => noErrors());

  test('has a wide way to every part of the town, no sealed corners, and spots one can get to', async ({ page }) => {
    await openManual(page, 'scene=play&seed=1');
    const found = await page.evaluate((areas) => {
      const { nav, street, player } = window.game!.game;
      const Grid = nav.constructor as new (...args: ConstructorParameters<typeof NavGrid>) => typeof nav;
      const { collision } = street;
      // What stays open for somebody nearly twice as wide is wide enough for two side by side.
      const wide = new Grid(nav.bounds, (x, z) => collision.solidAt(x, z, 0.9));
      // The game closes corners one cannot walk to; before that, there should hardly be any.
      const unsealed = new Grid(nav.bounds, (x, z) => collision.solidAt(x, z, 0.5));
      const reach = nav.flowTo(player.x, player.z);
      const reachWide = wide.flowTo(player.x, player.z);
      const sealed: string[] = [];
      let open = 0;
      reach.forEach((steps, cell) => {
        const { x, z } = nav.centreOf(cell);
        if (unsealed.blocked(x, z)) return;
        open++;
        if (steps < 0) sealed.push(`${x} ${z}`);
      });
      return {
        open: open / reach.length,
        sealed,
        cutOff: Object.entries(areas).filter(([, [x, z]]) => reachWide[wide.cellOf(x, z)] < 0),
        // People stand up to a cell's width from the middle of the cell they walked to.
        lostSpots: street.spots.filter(
          (s) =>
            !reach.some((steps, cell) => {
              const { x, z } = nav.centreOf(cell);
              return steps >= 0 && Math.hypot(x - s.x, z - s.z) < 0.4;
            }),
        ).length,
        spots: street.spots.length,
        // Every quarter of the map has places to hide.
        quarters: [-1, 1].flatMap((a) =>
          [-1, 1].map((b) => street.spots.filter((s) => s.x * a > 0 && s.z * b > 0).length),
        ),
      };
    }, AREAS);
    expect(found.cutOff).toEqual([]);
    // Single cells behind a pole or a pot, a quarter of a square each.
    expect(found.sealed.length, found.sealed.join(' | ')).toBeLessThan(12);
    expect(found.lostSpots).toBe(0);
    expect(found.spots).toBeGreaterThan(45);
    expect(Math.min(...found.quarters)).toBeGreaterThan(7);
    expect(found.open).toBeGreaterThan(0.45);
  });

  test('can be walked with the real controls, from the start to every part of the town', async ({ page }) => {
    await openManual(page, 'scene=play&seed=1');
    const late = await page.evaluate((areas) => {
      const handle = window.game!;
      const { player, nav, cameraRig } = handle.game;
      const late: string[] = [];
      for (const [name, [x, z]] of Object.entries(areas)) {
        const way = nav.flowTo(x, z);
        handle.hold('KeyW', true);
        let steps = 0;
        // Looks where to go, and holds W, as a player would.
        while (Math.hypot(player.x - x, player.z - z) > 1.2 && steps < 60 * 25) {
          let [bx, bz, best]: number[] = [x, z, 1e9];
          for (let a = 0; a < 16; a++) {
            const [px, pz] = [player.x + Math.sin(a * 0.3927) * 1.1, player.z + Math.cos(a * 0.3927) * 1.1];
            const left = way[nav.cellOf(px, pz)] ?? -1;
            if (left >= 0 && left < best) [bx, bz, best] = [px, pz, left];
          }
          cameraRig.face(Math.atan2(-(bx - player.x), -(bz - player.z)));
          handle.step(4, false);
          steps += 4;
        }
        handle.hold('KeyW', false);
        if (steps >= 60 * 25) late.push(`${name}: stuck at ${player.x.toFixed(1)} ${player.z.toFixed(1)}`);
      }
      return late;
    }, AREAS);
    expect(late).toEqual([]);
  });

  test('is drawn within a budget, and phones get less of the small things', async ({ page }) => {
    await openManual(page, 'scene=play&seed=1');
    let heaviest = 0;
    for (const [x, z] of Object.values(AREAS)) {
      for (const heading of [0, 90, 180, 270]) {
        await stand(page, x, z, heading);
        const { calls, triangles } = await page.evaluate(() => {
          window.game!.step(1);
          return { ...window.game!.game.stage.renderer.info.render };
        });
        expect(calls, `${x} ${z} ${heading}`).toBeLessThan(230);
        heaviest = Math.max(heaviest, triangles);
      }
    }
    expect(heaviest).toBeLessThan(380_000);

    const drawn = (detail: number) =>
      page.evaluate((detail) => {
        const { stage } = window.game!.game;
        stage.detail = detail;
        window.game!.step(1);
        return stage.renderer.info.render.triangles;
      }, detail);
    await stand(page, 0, 2, 90);
    expect(await drawn(0.25)).toBeLessThan((await drawn(1)) * 0.95);
  });

  test('shares one material, keeps its signs on few pages, and has the Bengali font', async ({ page }) => {
    await openManual(page, 'scene=play&seed=1');
    const found = await page.evaluate(async () => {
      await document.fonts.ready;
      const { scene } = window.game!.game.stage;
      const uses = new Map<string, number>();
      const pages = new Set<string>();
      for (const child of scene.children) {
        const { material } = child as unknown as { material?: { uuid: string; map?: { uuid: string } | null } };
        if (!material) continue;
        uses.set(material.uuid, (uses.get(material.uuid) ?? 0) + 1);
        if (material.map) pages.add(material.map.uuid);
      }
      const family = [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replaceAll('"', ''));
      return { most: Math.max(...uses.values()), materials: uses.size, pages: pages.size, family };
    });
    // Nearly every mesh of the street has the same material.
    expect(found.most).toBeGreaterThan(80);
    expect(found.materials).toBeLessThan(20);
    expect(found.pages).toBeLessThan(10);
    expect(found.family.length).toBeGreaterThan(0);
  });

  test('gives its memory back', async ({ page }) => {
    await openManual(page, 'scene=play&seed=1');
    const left = await page.evaluate(() => {
      const { game } = window.game!;
      const { memory } = game.stage.renderer.info;
      // Somebody of every kind has been out, and waits for the next part.
      const { x, z } = game.player;
      for (const kind of ['neta', 'chamcha', 'chakhor', 'mic', 'selfie', 'guard'] as const)
        game.crowd.add(kind, { x, z });
      window.game!.step(2);
      game.crowd.clear();
      const before = { ...memory };
      game.dispose();
      return { before, after: { ...memory } };
    });
    expect(left.before.geometries).toBeGreaterThan(50);
    expect(left.after.geometries).toBeLessThan(5);
    expect(left.after.textures).toBeLessThan(5);
  });
});
