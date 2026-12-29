import { expect, test, type Page } from '@playwright/test';
import { openManual, watchErrors } from './helpers';

/** Opens the street, stepped by hand, with its first people. */
async function openStreet(page: Page, population: number, query = 'scene=play&seed=1'): Promise<void> {
  await openManual(page, `${query}&population=${population}`);
  await page.waitForFunction(() => window.game!.game.population.open, null, { timeout: 30_000 });
  await page.evaluate(() => {
    window.game!.step(20);
    // Nobody is sent home for having got far.
    Object.assign(window.game!.game.population.config, { despawnAt: 9999 });
  });
}

test.describe('hiding in the street', () => {
  test('is possible behind what is large and solid, and nothing else', async ({ page }) => {
    const noErrors = watchErrors(page);
    await openManual(page, 'scene=play&seed=1');
    const { covers, bad, kept } = await page.evaluate(() => {
      const { covers, street, nav } = window.game!.game;
      const places = covers.all.flatMap((c) => c.places);
      const { spots, tea, cow, collision } = street;
      return {
        covers: covers.all.map((c) => ({ id: c.id, type: c.type, height: c.height, places: c.places.length })),
        bad: places.filter((p) => collision.solidAt(p.x, p.z, 0.5) || nav.walledAt(nav.cellOf(p.door.x, p.door.z)))
          .length,
        // The chase has places of its own, and nobody of the population takes them.
        kept: Math.min(...places.map((p) => Math.min(...[...spots, tea, cow].map((s) => Math.hypot(s.x - p.x, s.z - p.z))))), // prettier-ignore
      };
    });
    const count = (type: string) => covers.filter((c) => c.type === type).length;
    expect(count('vehicle')).toBeGreaterThan(8);
    expect(count('stall')).toBeGreaterThan(8);
    expect(count('wall')).toBeGreaterThan(4);
    expect(count('building')).toBeGreaterThan(1);
    expect(covers.every((c) => c.height >= 1.25 && c.places > 0)).toBe(true);
    expect(new Set(covers.map((c) => c.type)).size).toBeLessThanOrEqual(5);
    expect(bad).toBe(0);
    expect(kept).toBeGreaterThanOrEqual(1.2);
    noErrors();
  });

  test('works behind a bus, the tea stall, a wall, a market stall and a parked rickshaw', async ({ page }) => {
    const noErrors = watchErrors(page);
    await openStreet(page, 6);
    const results = await page.evaluate(() => {
      const { covers, population, player, street } = window.game!.game;
      const { collision, tea } = street;
      const of = (type: string) => covers.all.filter((c) => c.type === type);
      const size = (c: (typeof covers.all)[number]) => Math.max(c.outline.hw, c.outline.hd);
      const far = (c: (typeof covers.all)[number]) => Math.hypot(c.outline.x - tea.x, c.outline.z - tea.z);
      const chosen = {
        bus: of('vehicle').sort((a, b) => size(b) - size(a))[0],
        tea: of('stall').sort((a, b) => far(a) - far(b))[0],
        wall: of('wall').sort((a, b) => size(b) - size(a))[0],
        market: of('stall').filter((c) => c.outline.x > 10 && c.outline.z > 10)[0],
        roadside: of('vehicle').sort((a, b) => size(a) - size(b))[0],
      };
      const run = (steps: number, until: () => boolean = () => false) => {
        for (let i = 0; i < steps; i++) {
          if (until()) return i;
          population.update(1 / 60);
        }
        return -1;
      };
      /** The nearest free ground to a point, or null. */
      const free = (x: number, z: number) => {
        for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]])
          if (!collision.solidAt(x + dx, z + dz, 0.6)) return { x: x + dx, z: z + dz };
        return null;
      }; // prettier-ignore
      return Object.entries(chosen).map(([name, cover], i) => {
        const npc = population.npcs[i];
        const { hideout, senses } = npc.brain.context;
        for (const other of population.npcs) other.brain.context.senses.attentive = false;
        for (const place of cover.places) {
          const [ax, az] = [Math.sin(place.yaw), Math.cos(place.yaw)];
          const { ux, uz, hw, hd } = cover.outline;
          const across = 2.6 + 2 * (Math.abs(ax * ux + az * uz) > 0.5 ? hw : hd);
          const start = free(place.x + ax * across, place.z + az * across);
          const from = start && free(start.x + ax * 7.5, start.z + az * 7.5);
          if (!from) continue;
          run(300, () => npc.brain.state === 'IDLE' || (npc.brain.can('IDLE') && npc.brain.request('IDLE')));
          Object.assign(player, { ...from, px: from.x, pz: from.z });
          const y = collision.floorAt(start.x, start.z);
          Object.assign(npc.body, { ...start, px: start.x, pz: start.z, y, py: y });
          for (const state of ['ALERT', 'FLEE'] as const) {
            npc.brain.request(state);
            run(12);
          }
          senses.attentive = true;
          npc.brain.request('HIDE', { spot: place });
          let [jump, inside] = [0, 0];
          const at = { x: npc.body.x, z: npc.body.z };
          const arrived = run(900, () => {
            const { x, z } = npc.body;
            jump = Math.max(jump, Math.hypot(x - at.x, z - at.z));
            Object.assign(at, { x, z });
            if (collision.solidAt(x, z, 0.45)) inside++;
            return hideout.status === 'hidden' || npc.brain.state !== 'HIDE';
          });
          if (hideout.status !== 'hidden') continue;
          run(60);
          // Not while they look out.
          run(200, () => !hideout.peek);
          run(12);
          return {
            ...{ name, arrived, jump, inside, state: npc.brain.state, clip: npc.character.state },
            ...{ reserved: covers.userOf(place) === npc.id, seen: senses.now.visible, speed: npc.brain.context.mover.speed },
            off: Math.hypot(npc.body.x - place.x, npc.body.z - place.z),
          }; // prettier-ignore
        }
        return { name, arrived: -1, jump: 9, off: 9 };
      });
    });
    for (const result of results) {
      expect(result, result.name).toMatchObject({
        ...{ inside: 0, state: 'HIDE', clip: 'HIDE', reserved: true, seen: false, speed: 0 },
      });
      expect(result.arrived, result.name).toBeGreaterThan(20);
      expect(result.jump, result.name).toBeLessThan(0.2);
      expect(result.off, result.name).toBeLessThan(0.3);
    }
    noErrors();
  });

  test('is their own idea when they are chased, and ends when the player comes round', async ({ page }) => {
    const noErrors = watchErrors(page);
    await openStreet(page, 6, 'scene=play&seed=3');
    const found = await page.evaluate(() => {
      const { covers, population, player, street, sight } = window.game!.game;
      const changes: string[] = [];
      // Before a wall, the player some way off, and nothing between the two.
      const { collision } = street;
      const scene = covers.all
        .filter((c) => c.type === 'wall')
        .flatMap((c) => c.places)
        .map(({ x, z, yaw }) => {
          const at = (d: number) => ({ x: x + Math.sin(yaw) * d, z: z + Math.cos(yaw) * d });
          return { start: at(3.5), threat: at(9.5), yaw };
        })
        .find(
          ({ start, threat }) =>
            !collision.solidAt(start.x, start.z, 0.6) &&
            !collision.solidAt(threat.x, threat.z, 0.6) &&
            sight.clear({ ...start, y: 1.7 }, { ...threat, y: 1 }),
        )!;
      const { start, threat, yaw } = scene;
      const npc = population.npcs.find((n) => n.brain.context.manners.profile.id === 'nervous')!;
      for (const n of population.npcs) if (n !== npc) population.remove(n.id);
      population.onState((e) => e.type === 'change' && e.id === npc.id && changes.push(`${e.from}>${e.to}`));
      // They look at the player.
      Object.assign(npc.body, { ...start, px: start.x, pz: start.z, yaw, pyaw: yaw });
      Object.assign(player, { ...threat, px: threat.x, pz: threat.z });
      const { hideout } = npc.brain.context;
      let steps = 0;
      while (steps++ < 60 * 15 && hideout.status !== 'hidden') population.update(1 / 60);
      const hidden = hideout.place;
      const taken = covers.taken;
      if (!hidden) return { changes, hidden: null, considered: hideout.considered.length };
      for (let i = 0; i < 60; i++) population.update(1 / 60);
      const unseen = !npc.brain.context.senses.now.visible;
      // Round the cover, to where they can be seen.
      const behind = [5, 4, 3, 2.2]
        .map((d) => ({ x: hidden.x - Math.sin(hidden.yaw) * d, z: hidden.z - Math.cos(hidden.yaw) * d }))
        .find((p) => !street.collision.solidAt(p.x, p.z, 0.5))!;
      Object.assign(player, { ...behind, px: behind.x, pz: behind.z });
      changes.push('--');
      for (let i = 0; i < 60 * 2; i++) population.update(1 / 60);
      return { changes, hidden: hidden.id, taken, unseen, free: covers.userOf(hidden) === null };
    });
    expect(found.hidden, JSON.stringify(found)).not.toBeNull();
    expect(found).toMatchObject({ taken: 1, unseen: true, free: true });
    expect(found.changes.some((c) => c.endsWith('>HIDE'))).toBe(true);
    const after = found.changes.slice(found.changes.indexOf('--') + 1);
    expect(after.slice(0, 2)).toEqual(['HIDE>ALERT', 'ALERT>FLEE']);
    noErrors();
  });

  test('gives no place twice when many hide, and leaves none taken when they are gone', async ({ page }) => {
    const noErrors = watchErrors(page);
    await openStreet(page, 12);
    const result = await page.evaluate(() => {
      const { covers, population, player, street } = window.game!.game;
      const { npcs } = population;
      let [most, twice, differs, longest] = [0, 0, 0, 0];
      const since = new Map<string, number>();
      // Everybody stands round the player, between the buses; and after a while again, between the stalls.
      const gather = (x: number, z: number) => {
        Object.assign(player, { x, z, px: x, pz: z });
        npcs.forEach(({ body }, i) => {
          for (let turn = (i / npcs.length) * Math.PI * 2, far = 6; far < 14; turn += 0.5, far += 0.4) {
            const at = { x: x + Math.sin(turn) * far, z: z + Math.cos(turn) * far };
            if (street.collision.solidAt(at.x, at.z, 0.6)) continue;
            Object.assign(body, { ...at, px: at.x, pz: at.z, yaw: turn + Math.PI, pyaw: turn + Math.PI });
            break;
          }
        });
      };
      for (let i = 0; i < 60 * 45; i++) {
        if (i === 0) gather(-28, -12.6);
        if (i === 60 * 25) gather(18, 14.6);
        population.update(1 / 60);
        const places = npcs.map((n) => n.brain.context.hideout.place).filter((p) => p !== null);
        if (new Set(places).size !== places.length) twice++;
        if (places.length !== covers.taken) differs++;
        most = Math.max(most, places.length);
        for (const { id, brain } of npcs) {
          since.set(id, brain.state === 'HIDE' ? (since.get(id) ?? 0) + 1 : 0);
          longest = Math.max(longest, since.get(id)! / 60);
        }
      }
      population.clear();
      return { most, twice, differs, longest, left: covers.taken };
    });
    expect(result.most).toBeGreaterThan(1);
    expect(result).toMatchObject({ twice: 0, differs: 0, left: 0 });
    // The longest patience, and the way there.
    expect(result.longest).toBeLessThan(35);
    noErrors();
  });

  test('costs little, however many look for a place at once', async ({ page }) => {
    await openStreet(page, 12);
    const cost = await page.evaluate(() => {
      const { player, population, sight } = window.game!.game;
      const { npcs, hider } = population;
      // The worst there is: everybody frightened, and among many covers. The player stands in the middle of the market.
      Object.assign(player, { x: 18, z: 14.6, px: 18, pz: 14.6 });
      const each: number[] = [];
      let ms = 0;
      for (let i = 0; i < 60 * 15; i++) {
        if (i % 180 === 0)
          npcs.forEach(({ body }, k) => {
            const turn = (k / npcs.length) * Math.PI * 2;
            Object.assign(body, { x: 18 + Math.sin(turn) * 7, z: 14.6 + Math.cos(turn) * 4, yaw: turn + Math.PI });
          });
        const [rays, t] = [sight.rays, performance.now()];
        population.update(1 / 60);
        ms += performance.now() - t;
        each.push(sight.rays - rays);
      }
      return {
        ...{ asked: hider.asked / 15, searched: hider.searched / 15, step: ms / each.length },
        ...{ most: Math.max(...each), perSecond: each.reduce((a, b) => a + b) / 15 },
      };
    });
    console.log('hiding costs', cost);
    // Each asks less than twice a second.
    expect(cost.asked).toBeLessThan(24);
    expect(cost.searched).toBeGreaterThan(0.3);
    expect(cost.perSecond).toBeLessThan(140);
    // Two searches in one step, and everybody's eyes.
    expect(cost.most).toBeLessThan(26);
    // Generous: it is far below this on its own.
    expect(cost.step).toBeLessThan(4);
  });

  test('is possible behind what an event brings, for as long as it stands there', async ({ page }) => {
    const noErrors = watchErrors(page);
    await openManual(page, 'scene=play&seed=1&event=press');
    const counts = await page.evaluate(() => {
      const { game } = window.game!;
      const step = (n: number) => window.game!.step(n, false);
      const before = game.covers.count;
      let most = before;
      let steps = 0;
      while (steps++ < 60 * 20 && most === before) {
        step(1);
        most = Math.max(most, game.covers.count);
      }
      const visitor = game.covers.all.at(-1)!;
      const near = game.events.solids.some((s) => Math.hypot(s.x - visitor.outline.x, s.z - visitor.outline.z) < 0.1);
      game.events.reset();
      step(1);
      return { before, most, near, id: visitor.id, after: game.covers.count };
    });
    expect(counts).toMatchObject({ near: true, most: counts.before + 1, after: counts.before });
    expect(counts.id).toContain('visitor');
    noErrors();
  });
});

test.describe('the view of the hiding places', () => {
  test('shows covers, places, who hides and how, and leaves nothing behind', async ({ page }) => {
    const noErrors = watchErrors(page);
    await openStreet(page, 2, 'hiding=1&seed=1');
    const names = () =>
      page.evaluate(() => {
        window.game!.step(1);
        const found: string[] = [];
        window.game!.game.stage.scene.traverse((o) => /^hiding /.test(o.name) && found.push(o.name));
        return found;
      });
    await expect.poll(names).toHaveLength(3);
    await expect(page.locator('.hiding-tag')).toHaveCount(2);
    await expect(page.locator('.hiding-tag').first()).toContainText('not hiding');
    await page.evaluate(() => {
      const { population, covers } = window.game!.game;
      const { brain, body } = population.npcs[0];
      brain.context.senses.attentive = false;
      const [place] = covers.all[0].places;
      Object.assign(body, { ...place.door, px: place.door.x, pz: place.door.z });
      for (const state of ['ALERT', 'FLEE'] as const) {
        brain.request(state);
        window.game!.step(12, false);
      }
      brain.request('HIDE', { spot: place });
      window.game!.step(300);
    });
    await expect(page.locator('.hiding-tag').first()).toContainText(/hidden [a-z]+-\d+\/\d+/);
    await page.keyboard.press('k');
    expect(await names()).toEqual([]);
    await expect(page.locator('.hiding-tag')).toHaveCount(0);
    await page.keyboard.press('k');
    expect(await names()).toHaveLength(3);
    noErrors();
  });

  test('is not there for players', async ({ page }) => {
    await openStreet(page, 1);
    await page.keyboard.press('k');
    await page.evaluate(() => window.game!.step(2));
    await expect(page.locator('.hiding-tag')).toHaveCount(0);
  });
});
