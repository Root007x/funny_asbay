import { expect, test, type Page } from '@playwright/test';
import { openManual, watchErrors } from './helpers';

/** Opens the street, stepped by hand, with people who neither walk about nor are sent home. */
async function openStreet(page: Page, population: number, query = 'scene=play&seed=1'): Promise<void> {
  await openManual(page, `${query}&population=${population}`);
  await page.waitForFunction(() => window.game!.game.population.open, null, { timeout: 30_000 });
  await page.evaluate(() => {
    const { population } = window.game!.game;
    window.game!.step(20);
    // This is about running: nobody finds anything to hide behind. hiding.spec.ts is about that.
    window.game!.game.covers.clear();
    Object.assign(population.config, { despawnAt: 9999 });
    population.npcs.forEach((n) => n.brain.followRoute([]));
  });
}

/** Where people stand at first, and the player. */
interface Scene {
  name: string;
  player: [x: number, z: number];
  people: [x: number, z: number][];
}

/** What became of people who fled for some seconds. */
interface Outcome {
  name: string;
  /** Steps in which anybody was inside something, or outside the world. */
  inside: number;
  outside: number;
  /** The most anybody moved, turned or rose in one step. */
  step: number;
  turn: number;
  rise: number;
  /** The least distance between two of them. */
  apart: number;
  /** For each: how much farther from the player they got at best. */
  gained: number[];
  /** For each: how often they turned right round within a second. */
  dithered: number[];
  /** Steps in which the clip did not suit the pace. */
  odd: number;
}

/** pace: how fast the player goes after the first of them, in units a second. */
const flee = (page: Page, scenes: Scene[], seconds: number, pace: number) =>
  page.evaluate(
    ({ scenes, seconds, pace }) => {
      const { game } = window.game!;
      const step = (count: number, draw: boolean) => window.game!.step(count, draw);
      const { population, player, street, nav } = game;
      const { collision } = street;
      const { npcs } = population;
      const until = (done: () => boolean, act: () => void) => {
        for (let i = 0; i < 60 && !done(); i++) {
          act();
          step(1, false);
        }
      };
      return scenes.map(({ name, player: [px, pz], people }): Outcome => {
        const p = { x: px, z: pz };
        const place = () => {
          const y = collision.floorAt(p.x, p.z);
          Object.assign(player, { x: p.x, z: p.z, px: p.x, pz: p.z, y, vx: 0, vz: 0 });
        };
        npcs.forEach((n, i) => {
          n.brain.context.senses.attentive = false;
          until(
            () => n.brain.state === 'IDLE' && n.brain.context.mover.speed === 0,
            () => {
              if (n.brain.can('IDLE')) n.brain.request('IDLE');
            },
          );
          const { x, z } = nav.centreOf(nav.cellOf(...people[i]));
          if (nav.blocked(x, z)) throw new Error(`${name}: nobody can stand at ${people[i].join()}.`);
          const y = collision.floorAt(x, z);
          Object.assign(n.body, { x, z, px: x, pz: z, y, py: y, yaw: Math.atan2(p.x - x, p.z - z) });
        });
        place();
        for (const state of ['ALERT', 'PANIC', 'FLEE'] as const) {
          // First, because a change so soon after another is refused.
          step(12, false);
          place();
          for (const { id, brain } of npcs)
            if (!brain.request(state)) throw new Error(`${name}: ${id} is in ${brain.state}, not in ${state}.`);
        }
        const away = (o: { x: number; z: number }) => Math.hypot(o.x - p.x, o.z - p.z);
        const start = npcs.map((n) => away(n.body));
        const yaws: number[][] = npcs.map(() => []);
        const out: Outcome = {
          ...{ name, inside: 0, outside: 0, step: 0, turn: 0, rise: 0, apart: 99, odd: 0 },
          ...{ gained: npcs.map(() => 0), dithered: npcs.map(() => 0) },
        };
        for (let i = 0; i < seconds * 60; i++) {
          const first = npcs[0].body;
          const d = away(first) || 1;
          const bit = Math.min(pace / 60, Math.max(0, d - 1.4));
          collision.move(p, ((first.x - p.x) / d) * bit, ((first.z - p.z) / d) * bit, 0.5);
          place();
          // The clip follows the pace one step later.
          const speeds = npcs.map((n) => n.brain.context.mover.speed);
          const wanted = npcs.map((n) => n.brain.context.mover.wantsToMove);
          step(1, false);
          npcs.forEach(({ body: b, character, brain }, k) => {
            if (collision.solidAt(b.x, b.z, 0.48)) out.inside++;
            if (nav.cellOf(b.x, b.z) < 0) out.outside++;
            out.step = Math.max(out.step, Math.hypot(b.x - b.px, b.z - b.pz));
            out.turn = Math.max(out.turn, Math.abs(b.yaw - b.pyaw));
            out.rise = Math.max(out.rise, Math.abs(b.y - b.py));
            out.gained[k] = Math.max(out.gained[k], away(b) - start[k]);
            const speed = speeds[k];
            if (speed > 4 && !['RUN', 'PANIC', 'LOOK_BACK'].includes(character.state!)) out.odd++;
            // Who sets off in this very step may show it already.
            const going = wanted[k] || brain.context.mover.wantsToMove;
            if (!speed && character.state === 'RUN' && !going) out.odd++;
            // The heading four times a second.
            if (i % 15 === 0) yaws[k].push(b.yaw);
          });
          npcs.forEach((a, k) =>
            npcs
              .slice(k + 1)
              .forEach((b) => (out.apart = Math.min(out.apart, Math.hypot(a.body.x - b.body.x, a.body.z - b.body.z)))),
          );
        }
        yaws.forEach((list, k) => {
          for (let i = 4; i < list.length; i++) {
            const [a, b, c] = [list[i - 4], list[i - 2], list[i]];
            if (Math.abs(b - a) > 1.8 && Math.abs(c - b) > 1.8 && (b - a) * (c - b) < 0) out.dithered[k]++;
          }
        });
        return out;
      });
    },
    { scenes, seconds, pace },
  );

test.describe('running away', () => {
  test('works on the open road, in lanes, between buses, in the market and in a crowd', async ({ page }) => {
    test.setTimeout(90_000);
    const noErrors = watchErrors(page);
    await openStreet(page, 6);
    // The free squares nearest to a middle, some way apart.
    const scenes = await page.evaluate(() => {
      const { nav } = window.game!.game;
      const around = (x: number, z: number, gap: number): [number, number][] => {
        const free: { x: number; z: number; d: number }[] = [];
        for (let c = 0; c < nav.cols * nav.rows; c++) {
          const at = nav.centreOf(c);
          const d = Math.hypot(at.x - x, at.z - z);
          if (d < 12 && !nav.walledAt(c)) free.push({ ...at, d });
        }
        free.sort((a, b) => a.d - b.d);
        const chosen: typeof free = [];
        for (const f of free) if (chosen.every((o) => Math.hypot(o.x - f.x, o.z - f.z) >= gap)) chosen.push(f);
        return chosen.slice(0, 7).map(({ x, z }) => [x, z]);
      };
      const scene = (name: string, x: number, z: number, gap = 3) => {
        const [player, ...people] = around(x, z, gap);
        return { name, player, people };
      };
      return [
        ...[scene('open road', -5, 2), scene('lanes', 10, -13), scene('bus stand', -24, -13)],
        ...[scene('tea stall', -6, -12), scene('campus', 30, -14), scene('market', 24, 18)],
        ...[scene('rickshaws', -10, 14), scene('commercial street', -15, 24), scene('houses', 0, -27)],
        scene('a crowd', 0, 2, 1.3),
      ];
    });
    const found = await flee(page, scenes, 8, 3.5);
    for (const o of found) {
      const gained = o.gained.map((g) => Math.round(g));
      console.log(o.name, { ...o, gained, dithered: o.dithered.join() });
      expect(o, o.name).toMatchObject({ inside: 0, outside: 0, odd: 0 });
      expect(o.step, o.name).toBeLessThan(0.2);
      expect(o.turn, o.name).toBeLessThan(0.16);
      expect(o.rise, o.name).toBeLessThan(0.05);
      expect(o.apart, o.name).toBeGreaterThan(0.75);
      // Whoever began in a corner may be there still; the others are far away.
      expect(o.gained.filter((g) => g > 5).length, o.name).toBeGreaterThanOrEqual(4);
      expect(Math.max(...o.dithered), o.name).toBeLessThanOrEqual(2);
    }
    noErrors();
  });

  test('finds a way round a bus that is straight behind them', async ({ page }) => {
    await openStreet(page, 1);
    // Beside the long side of every large vehicle and stall, with the player on the same side.
    const scenes = await page.evaluate(() => {
      const { street, nav } = window.game!.game;
      const found: { name: string; player: [number, number]; people: [number, number][] }[] = [];
      for (const c of street.collision.statics) {
        if (c.r > 0 || c.hw < 1.5 || c.hd < 0.4 || c.hd > 4 || !['vehicle', 'stall'].includes(c.kind)) continue;
        for (const side of [1, -1]) {
          const at = (out: number): [number, number] => [c.x - c.uz * side * out, c.z + c.ux * side * out];
          const [person, player] = [at(c.hd + 1), at(c.hd + 4)];
          if (nav.blocked(...person) || nav.blocked(...player)) continue;
          found.push({ name: `${c.kind} at ${c.x.toFixed()}, ${c.z.toFixed()}`, player, people: [person] });
          break;
        }
      }
      return found.slice(0, 14);
    });
    expect(scenes.length).toBeGreaterThan(5);
    const found = await flee(page, scenes, 6, 0);
    console.log('gained', found.map((o) => `${o.name}: ${o.gained[0].toFixed(1)}`).join('; '));
    for (const o of found) {
      expect(o, o.name).toMatchObject({ inside: 0, outside: 0 });
      expect(o.gained[0], o.name).toBeGreaterThan(5);
    }
  });

  test('begins by itself when the player comes, ends far away, and leaves the player alone', async ({ page }) => {
    const noErrors = watchErrors(page);
    await openStreet(page, 1);
    const found = await page.evaluate(() => {
      const { game } = window.game!;
      const step = (count: number) => window.game!.step(count);
      const { player, population, cameraRig } = game;
      const [npc] = population.npcs;
      const states: string[] = [];
      population.onState((e) => states.push(e.type === 'change' ? e.to : `refused ${e.to}`));
      const put = () => {
        Object.assign(npc.body, { x: -8, z: 0, px: -8, pz: 0, y: 0, yaw: -Math.PI / 2 });
        Object.assign(player, { x: -20, z: 0, px: -20, pz: 0 });
      };
      put();
      cameraRig.face(-Math.PI / 2);
      window.game!.hold('KeyW', true);
      step(75);
      window.game!.hold('KeyW', false);
      const ran = player.x;
      // Until they stand and have calmed down. After that they may go for a walk.
      for (let i = 0; i < 60 * 25 && !(states.includes('FLEE') && npc.brain.state === 'IDLE'); i++) step(1);
      const away = Math.hypot(npc.body.x - player.x, npc.body.z - player.z);
      const { x, z } = npc.body;
      step(30);
      const { safe } = npc.brain.context.movement;
      const rest = Math.hypot(npc.body.x - x, npc.body.z - z);
      return { ran, away, safe, rest, states, still: player.vx, clip: npc.character.state };
    });
    expect(found.states.slice(0, 4)).toEqual(['ALERT', 'PANIC', 'FLEE', 'IDLE']);
    expect(found.ran).toBeGreaterThan(-14);
    expect(found.away).toBeGreaterThan(found.safe - 1);
    expect(found).toMatchObject({ rest: 0, clip: 'IDLE' });
    expect(Math.abs(found.still)).toBeLessThan(0.01);
    noErrors();
  });

  test('costs little for twelve at once, and nothing for those who are gone', async ({ page }) => {
    await openStreet(page, 12);
    const found = await page.evaluate(() => {
      const { game } = window.game!;
      const step = (count: number, draw: boolean) => window.game!.step(count, draw);
      const { player, population } = game;
      const { npcs, planner } = population;
      npcs.forEach((n, i) => {
        const a = (i / npcs.length) * Math.PI * 2;
        Object.assign(n.body, { x: player.x + Math.sin(a) * 4, z: player.z + Math.cos(a) * 3 });
        n.brain.context.senses.attentive = false;
        n.brain.request('ALERT');
      });
      step(12, false);
      npcs.forEach((n) => n.brain.request('FLEE'));
      const before = planner.asked;
      const t = performance.now();
      step(600, false);
      const ms = (performance.now() - t) / 600;
      const perSecond = (planner.asked - before) / 10;
      npcs.forEach((n, i) => (i % 2 ? population.remove(n.id) : population.despawn(n.id)));
      const places = () => npcs.map(({ body }) => `${body.x} ${body.z}`).join();
      step(1, false);
      const [at, asked] = [places(), npcs.map((n) => n.brain.context.escape.plans).join()];
      step(60, false);
      const quiet = at === places() && asked === npcs.map((n) => n.brain.context.escape.plans).join();
      return { ms, perSecond, quiet, statuses: npcs.map((n) => n.brain.context.escape.status) };
    });
    console.log('twelve running', found);
    expect(found.perSecond).toBeGreaterThan(0.5);
    expect(found.perSecond).toBeLessThan(25);
    // Generous: it is far below this on its own.
    expect(found.ms).toBeLessThan(6);
    expect(found.quiet).toBe(true);
    expect(new Set(found.statuses)).toEqual(new Set(['none']));
  });

  test('is shown with ?moves=1, hidden with G, and cleans up after everybody', async ({ page }) => {
    const noErrors = watchErrors(page);
    await openStreet(page, 4, 'moves=1&seed=1');
    const views = () =>
      page.evaluate(() => {
        window.game!.step(1);
        const { stage } = window.game!.game;
        return stage.scene.children.filter((o) => o.name.startsWith('moves of')).length;
      });
    await expect(page.locator('.moves-tag')).toHaveCount(4);
    await page.evaluate(() => {
      const { player, population } = window.game!.game;
      const [npc] = population.npcs;
      Object.assign(npc.body, { x: player.x + 3, z: player.z });
      npc.brain.context.senses.attentive = false;
      npc.brain.request('ALERT');
      window.game!.step(12);
      npc.brain.request('FLEE');
      window.game!.step(30);
    });
    await expect(page.locator('.moves-tag').first()).toHaveText(
      /^npc-\d+ running \d\.\d\/s, plans [1-9]\d*, blocked \d+$/,
    );
    expect(await views()).toBe(4);
    await page.evaluate(() => {
      const { population } = window.game!.game;
      population.remove(population.npcs[0].id);
    });
    expect(await views()).toBeLessThan(4);
    const memory = () => page.evaluate(() => ({ ...window.game!.game.stage.renderer.info.memory }).geometries);
    await page.keyboard.press('KeyG');
    expect(await views()).toBe(0);
    await expect(page.locator('.moves-tag')).toHaveCount(0);
    const hidden = await memory();
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press('KeyG');
      await views();
      await page.keyboard.press('KeyG');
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
    await page.keyboard.press('KeyG');
    await page.waitForTimeout(500);
    expect(asked.filter((u) => u.includes('MovementDebug'))).toEqual([]);
    await expect(page.locator('.moves-tag')).toHaveCount(0);
  });
});
