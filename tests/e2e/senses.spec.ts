import { expect, test, type Page } from '@playwright/test';
import { openManual, watchErrors } from './helpers';

/** Opens the street, stepped by hand, with some people who stay where they are put. */
async function openStreet(page: Page, population: number, query = 'scene=play&seed=1'): Promise<void> {
  await openManual(page, `${query}&population=${population}`);
  await page.waitForFunction(() => window.game!.game.population.open, null, { timeout: 30_000 });
  await page.evaluate(() => {
    window.game!.step(20);
    window.game!.game.population.npcs.forEach((n) => n.brain.followRoute([]));
  });
}

/** What the only person there makes of a player, after a second of standing face to face or not. */
interface Trial {
  npc: [x: number, z: number];
  player: [x: number, z: number];
  /** Degrees between where they look and where the player is. */
  aside?: number;
}
const tryOut = (page: Page, trials: Trial[]) =>
  page.evaluate((trials) => {
    const { player, population, street } = window.game!.game;
    const [npc] = population.npcs;
    const { senses } = npc.brain.context;
    return trials.map(({ npc: [x, z], player: [px, pz], aside = 0 }) => {
      const y = street.collision.floorAt(x, z);
      const yaw = Math.atan2(px - x, pz - z) + (aside * Math.PI) / 180;
      for (let i = 0; i < 60; i++) {
        Object.assign(npc.body, { x, z, y, yaw });
        Object.assign(player, { x: px, z: pz, px, pz, y: street.collision.floorAt(px, pz), vx: 0, vz: 0 });
        window.game!.step(1, false);
      }
      const { inVision, visible, close } = senses.now;
      return { inVision, visible, close };
    });
  }, trials);

test.describe('noticing the player', () => {
  test('works in front, at the edge, from afar, from behind and very close, on the real road', async ({ page }) => {
    const noErrors = watchErrors(page);
    await openStreet(page, 1);
    const { fov, range, closeRange } = await page.evaluate(() => {
      const { config } = window.game!.game.population.npcs[0].brain.context.senses;
      // Alarmed people see farther; that is not what this is about.
      window.game!.game.population.npcs[0].brain.context.senses.configure({ alertRange: config.range });
      return config;
    });
    const npc: Trial['npc'] = [-8, 0];
    const east = (distance: number): Trial['player'] => [-8 + distance, 0];
    const seen = { inVision: true, visible: true, close: false };
    const unseen = { inVision: false, visible: false, close: false };
    const found = await tryOut(page, [
      { npc, player: east(7) },
      { npc, player: east(7), aside: 180 },
      { npc, player: east(range + 1) },
      { npc, player: east(7), aside: fov / 2 - 2 },
      { npc, player: east(7), aside: fov / 2 + 2 },
      { npc, player: east(7), aside: 2 - fov / 2 },
      { npc, player: east(closeRange - 0.4), aside: 180 },
    ]);
    expect(found).toEqual([seen, unseen, unseen, seen, unseen, seen, { ...seen, close: true }]);
    noErrors();
  });

  test('ends at buses, buildings, stalls and walls, and works beside them', async ({ page }) => {
    await openStreet(page, 1);
    // For the large obstacles of each kind: somebody on one side, the player on the other, and both on one side.
    const places = await page.evaluate(() => {
      const { street, nav } = window.game!.game;
      const { collision } = street;
      const free = (x: number, z: number) => !nav.blocked(x, z) && !collision.solidAt(x, z, 0.5);
      const found: { kind: string; behind: [number, number]; ahead: [number, number]; beside: [number, number] }[] = [];
      for (const c of collision.statics) {
        if (c.kind === 'boundary' || c.kind === 'furniture' || c.kind === 'pole' || c.r > 0) continue;
        if (c.hw < 2 || c.hd > 4.5) continue;
        // Across its length, at its middle.
        const [ax, az] = [-c.uz, c.ux];
        const at = (side: number, along: number): [number, number] => {
          const out = side * (c.hd + 1.1);
          return [c.x + ax * out + c.ux * along, c.z + az * out + c.uz * along];
        };
        const [behind, ahead, beside] = [at(-1, 0), at(1, 0), at(-1, c.hw * 0.75)];
        if ([behind, ahead, beside].every(([x, z]) => free(x, z))) found.push({ kind: c.kind, behind, ahead, beside });
      }
      return found;
    });
    const kinds = new Map<string, number>();
    places.forEach(({ kind }) => kinds.set(kind, (kinds.get(kind) ?? 0) + 1));
    console.log('obstacles tried', Object.fromEntries(kinds));
    expect(kinds.get('vehicle')).toBeGreaterThan(1);
    expect(kinds.size).toBeGreaterThan(2);
    const results = await tryOut(
      page,
      places.flatMap(({ behind, ahead, beside }) => [
        { npc: behind, player: ahead },
        { npc: behind, player: beside },
      ]),
    );
    const leaks = places.filter((_, i) => results[i * 2].visible);
    const missed = places.filter((_, i) => !results[i * 2 + 1].visible);
    expect(leaks).toEqual([]);
    expect(missed).toEqual([]);
  });

  test('turns into an alert, a panic and an escape, with events in order', async ({ page }) => {
    const noErrors = watchErrors(page);
    await openStreet(page, 1);
    const found = await page.evaluate(() => {
      const { player, population } = window.game!.game;
      const [npc] = population.npcs;
      const said: string[] = [];
      population.onSense((e) => said.push(`${e.type}${e.type === 'AWARENESS_LEVEL_CHANGED' ? ` ${e.level}` : ''}`));
      population.onState((e) => said.push(e.type === 'change' ? `${e.from} > ${e.to}` : `refused ${e.to}`));
      Object.assign(npc.body, { x: -8, z: 0, y: 0, yaw: -Math.PI / 2 });
      Object.assign(player, { x: -20, z: 0, px: -20, pz: 0 });
      window.game!.hold('KeyD', false);
      // The player really runs up to them.
      const heading = window.game!.game.cameraRig;
      heading.face(-Math.PI / 2);
      window.game!.hold('KeyW', true);
      window.game!.step(75, false);
      window.game!.hold('KeyW', false);
      const ran = player.x;
      // On the spot until the panic is over.
      let moved = 0;
      for (let i = 0; i < 300 && npc.brain.state !== 'FLEE'; i++) {
        window.game!.step(1, false);
        moved = Math.hypot(npc.body.px + 8, npc.body.pz);
      }
      return { said, ran, state: npc.brain.state, moved };
    });
    expect(found.ran).toBeGreaterThan(-14);
    expect(found).toMatchObject({ state: 'FLEE', moved: 0 });
    const said = found.said.filter((s) => s !== 'AWARENESS_INCREASED' && s !== 'PLAYER_CLOSE');
    expect(said.slice(0, 8)).toEqual([
      ...['PLAYER_ENTERED_VISION', 'PLAYER_VISIBLE'],
      ...['AWARENESS_LEVEL_CHANGED SUSPICIOUS', 'IDLE > ALERT'],
      ...['AWARENESS_LEVEL_CHANGED ALERT', 'AWARENESS_LEVEL_CHANGED FULLY_AWARE', 'ALERT > PANIC'],
      'PANIC > FLEE',
    ]);
    noErrors();
  });

  test('costs few rays, and none for those who are gone', async ({ page }) => {
    await openStreet(page, 12);
    const found = await page.evaluate(() => {
      const { player, population, sight, covers } = window.game!.game;
      const { npcs } = population;
      // Whoever chooses a hiding place looks for that as well; hiding.spec.ts counts it.
      covers.clear();
      // The worst there is: everybody around the player and looking at them.
      const stand = () =>
        npcs.forEach((n, i) => {
          const a = (i / npcs.length) * Math.PI * 2;
          Object.assign(n.body, { x: player.x + Math.sin(a) * 7, z: player.z + Math.cos(a) * 7, yaw: a + Math.PI });
        });
      const each: number[] = [];
      let ms = 0;
      for (let i = 0; i < 600; i++) {
        stand();
        const before = sight.rays;
        const t = performance.now();
        window.game!.step(1, false);
        ms += performance.now() - t;
        each.push(sight.rays - before);
      }
      const from = { x: player.x, y: 1.8, z: player.z };
      const t = performance.now();
      for (let i = 0; i < 2000; i++)
        sight.clear(from, { x: from.x + 14 * Math.sin(i), y: 1.4, z: from.z + 14 * Math.cos(i) });
      const microseconds = ((performance.now() - t) / 2000) * 1000;
      npcs.forEach((n, i) => (i % 2 ? population.remove(n.id) : population.despawn(n.id)));
      const gone = npcs.map((n) => n.brain.context.senses);
      const heard: string[] = [];
      population.onSense((e) => gone.some((_, i) => npcs[i].id === e.id) && heard.push(e.id));
      window.game!.step(60, false);
      return {
        ...{ heard, microseconds, step: ms / 600, most: Math.max(...each) },
        perSecond: each.reduce((a, b) => a + b) / 10,
      };
    });
    console.log('rays', found);
    expect(found.perSecond).toBeGreaterThan(20);
    expect(found.perSecond).toBeLessThan(85);
    expect(found.most).toBeLessThanOrEqual(4);
    // Generous: it is far below this on its own.
    expect(found.microseconds).toBeLessThan(1000);
    expect(found.heard).toEqual([]);
  });

  test('is shown with ?senses=1, hidden with V, and cleans up after everybody', async ({ page }) => {
    const noErrors = watchErrors(page);
    const said: string[] = [];
    page.on('console', (m) => m.text().startsWith('[senses]') && said.push(m.text()));
    await openStreet(page, 4, 'senses=1&seed=1');
    const views = () =>
      page.evaluate(() => {
        window.game!.step(1);
        const { stage } = window.game!.game;
        return stage.scene.children.filter((o) => o.name.startsWith('senses of')).length;
      });
    await expect(page.locator('.senses-tag')).toHaveCount(4);
    await expect(page.locator('.senses-tag').first()).toHaveText(
      /^npc-\d+ \d+% [A-Z_]+ (nothing|blocked|visible|close)$/,
    );
    expect(await views()).toBe(4);
    await tryOut(page, [{ npc: [-8, 0], player: [-2, 0] }]);
    expect(said.some((s) => /npc-\d+: PLAYER_VISIBLE at 6\.0, \d+% UNAWARE/.test(s))).toBe(true);
    await page.evaluate(() => {
      const { population } = window.game!.game;
      population.remove(population.npcs[0].id);
    });
    expect(await views()).toBeLessThan(4);
    const memory = () => page.evaluate(() => ({ ...window.game!.game.stage.renderer.info.memory }).geometries);
    await page.keyboard.press('KeyV');
    expect(await views()).toBe(0);
    await expect(page.locator('.senses-tag')).toHaveCount(0);
    const hidden = await memory();
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press('KeyV');
      await views();
      await page.keyboard.press('KeyV');
      await views();
    }
    expect(await memory()).toBe(hidden);
    noErrors();
  });

  test('is never drawn for players', async ({ page }) => {
    const asked: string[] = [];
    page.on('request', (r) => asked.push(r.url()));
    await page.goto('/?scene=play&render=cheap&population=3');
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
    await page.keyboard.press('KeyV');
    await page.waitForTimeout(500);
    expect(asked.filter((u) => u.includes('SensesDebug'))).toEqual([]);
    await expect(page.locator('.senses-tag')).toHaveCount(0);
  });
});
