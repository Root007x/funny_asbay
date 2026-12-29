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

test.describe('the personalities of the street characters', () => {
  test('are six different ones, who stand about each in their own way', async ({ page }) => {
    const noErrors = watchErrors(page);
    await openStreet(page, 12);
    const found = await page.evaluate(() => {
      const { population } = window.game!.game;
      const { npcs } = population;
      npcs.forEach((n) => (n.brain.context.senses.attentive = false));
      const own = new Map(npcs.map((n) => [n.id, { gestures: new Set<string>(), looks: 0, moments: [] as number[] }]));
      const doing = new Map<string, string | null>();
      let alien = 0;
      for (let i = 0; i < 60 * 40; i++) {
        window.game!.step(1, false);
        for (const n of npcs) {
          const { gesture, looking } = n.character.body;
          const now = own.get(n.id)!;
          if (looking) now.looks++;
          if (gesture === doing.get(n.id)) continue;
          doing.set(n.id, gesture);
          if (!gesture) continue;
          now.gestures.add(gesture);
          now.moments.push(i);
          if (!(gesture in n.brain.context.manners.profile.idleGestures)) alien++;
        }
      }
      const kinds = new Map(npcs.map((n) => [n.brain.context.manners.profile.id, [...own.get(n.id)!.gestures]]));
      const all = [...own.values()];
      return {
        ...{ kinds: [...kinds], alien, acts: all.reduce((n, o) => n + o.moments.length, 0) },
        looks: all.filter((o) => o.looks).length,
        still: all.filter((o) => !o.moments.length).length,
        together: all.filter((o, i) => o.moments.some((m) => all.some((p, k) => k > i && p.moments.includes(m))))
          .length,
      };
    });
    expect(found.kinds.map(([id]) => id).sort()).toEqual(
      ['nervous', 'overconfident', 'lazy', 'dramatic', 'confused', 'fastRunner'].sort(),
    );
    expect(found.acts).toBeGreaterThan(20);
    // Whims are rare.
    expect(found.alien).toBeLessThan(found.acts * 0.35);
    expect(found.looks).toBeGreaterThan(8);
    // Whoever walks most of the time has their hands full.
    expect(found.still).toBeLessThanOrEqual(2);
    // Of more than twenty acts in 2400 steps.
    expect(found.together).toBeLessThanOrEqual(1);
    noErrors();
  });

  test('show in how two of them take the same fright at the same time', async ({ page }) => {
    const noErrors = watchErrors(page);
    await openStreet(page, 12);
    const found = await page.evaluate(() => {
      const { game } = window.game!;
      const { population, player, street } = game;
      const find = (id: string) => population.npcs.find((n) => n.character.definition.id === id)!;
      const pair = [find('nervous'), find('overconfident')];
      population.npcs.filter((n) => !pair.includes(n)).forEach((n) => population.remove(n.id));
      Object.assign(population.config, { target: 0, minimum: 0 });
      pair.forEach((n, i) => {
        const [x, z] = [-14 + i * 3, 2];
        const y = street.collision.floorAt(x, z);
        n.brain.followRoute([]);
        n.brain.context.mover.stop();
        Object.assign(n.body, { x, z, px: x, pz: z, y, py: y, yaw: Math.PI / 2, pyaw: Math.PI / 2 });
      });
      Object.assign(player, { x: -5, z: 2, px: -5, pz: 2, vx: 0, vz: 0 });
      const seen = pair.map(() => ({
        alert: 0,
        start: 0,
        flee: 0,
        faces: new Set<string>(),
        clips: new Set<string>(),
      }));
      for (let i = 1; i <= 60 * 12; i++) {
        window.game!.step(1, i % 30 === 0);
        pair.forEach(({ brain, character }, k) => {
          const s = seen[k];
          if (brain.state === 'ALERT') s.alert ||= i;
          if (character.state === 'REACTION') s.start ||= i;
          if (brain.state === 'FLEE') s.flee ||= i;
          if (character.expression) s.faces.add(character.expression);
          s.clips.add(character.state!);
        });
      }
      return seen.map(({ alert, start, flee, faces, clips }) => ({
        ...{ delay: (start - alert) / 60, toFlee: (flee - alert) / 60 },
        ...{ faces: [...faces], clips: [...clips] },
      }));
    });
    const [nervous, bold] = found;
    expect(nervous.delay).toBeLessThan(0.25);
    expect(bold.delay).toBeGreaterThan(0.8);
    expect(nervous.toFlee).toBeGreaterThan(0);
    expect(bold.toFlee).toBeGreaterThan(nervous.toFlee + 1);
    expect(nervous.faces).toContain('FRIGHTENED');
    expect(nervous.faces).not.toContain('CONFIDENT');
    expect(bold.faces).toContain('CONFIDENT');
    for (const { clips } of found) expect(clips).toEqual(expect.arrayContaining(['IDLE', 'REACTION', 'PANIC', 'RUN']));
    noErrors();
  });

  test('cost little, and leave nothing in the skeletons or the graphics card', async ({ page }) => {
    const noErrors = watchErrors(page);
    await openStreet(page, 12);
    const found = await page.evaluate(() => {
      const { game } = window.game!;
      const { population, npcAssets, stage } = game;
      const { memory } = stage.renderer.info;
      const people = population.npcs;
      const each = (n: (typeof people)[number]) => {
        const { manners, senses } = n.brain.context;
        senses.attentive = false;
        n.brain.request('ALERT');
        return manners;
      };
      const minds = new Set(people.map(each));
      window.game!.step(12);
      people.forEach((n, i) => n.brain.request(i % 2 ? 'PANIC' : 'FLEE'));
      window.game!.step(120);
      let wrong = 0;
      for (const { character } of people)
        character.root.traverse((o) => {
          const { x, y, z, w } = o.quaternion;
          if (Math.abs(Math.hypot(x, y, z, w) - 1) > 0.01 || !Number.isFinite(o.position.x)) wrong++;
        });
      const before = { ...memory };
      Object.assign(population.config, { target: 0, minimum: 0 });
      population.npcs.forEach((n) => population.remove(n.id));
      window.game!.step(2);
      return {
        ...{ minds: minds.size, people: people.length, wrong, active: npcAssets.stats().active },
        ...{ less: memory.textures < before.textures, geometries: memory.geometries <= before.geometries },
      };
    });
    expect(found).toEqual({ minds: 12, people: 12, wrong: 0, active: 0, less: true, geometries: true });
    noErrors();
  });

  test('can be looked at with ?manners=1, each by itself with T', async ({ page }) => {
    const noErrors = watchErrors(page);
    await openStreet(page, 6, 'manners=1&seed=1');
    const tags = page.locator('.manners-tag');
    await expect(tags).toHaveCount(6);
    await expect(tags.first()).toHaveText(
      /^npc-\d+ (nervous|overconfident|lazy|dramatic|confused|fastRunner) [A-Z]+ \w+ x\d\.\d\d \d\.\d\/s [A-Za-z]+/,
    );
    const met: string[] = [];
    const known: string[] = [];
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('KeyT');
      const fresh = await page.evaluate((known) => {
        window.game!.step(20);
        const { population, player } = window.game!.game;
        // Exactly where T puts them; whoever was put there before is not new.
        return population.npcs
          .filter(({ id, body }) => {
            const away = Math.hypot(body.x - player.x, body.z - player.z);
            return Math.abs(away - 6) < 0.05 && !known.includes(id);
          })
          .map((n) => ({ id: n.id, is: `${n.brain.context.manners.profile.id} ${n.brain.state}` }));
      }, known);
      known.push(...fresh.map(({ id }) => id));
      met.push(fresh.map(({ is }) => is).join());
    }
    expect(met).toEqual(
      ['nervous', 'overconfident', 'lazy', 'dramatic', 'confused', 'fastRunner'].map((id) => `${id} IDLE`),
    );
    // First they stand about. Then the player is there.
    const states = await page.evaluate(() => {
      const { population } = window.game!.game;
      const last = population.npcs.find((n) => n.brain.context.manners.profile.id === 'fastRunner')!;
      const states = new Set<string>();
      for (let i = 0; i < 60 * 12; i++) {
        window.game!.step(1, i % 10 === 0);
        states.add(last.brain.state!);
      }
      return [...states];
    });
    expect(states).toEqual(expect.arrayContaining(['IDLE', 'ALERT', 'FLEE']));
    await page.keyboard.press('KeyH');
    await expect(tags).toHaveCount(0);
    noErrors();
  });

  test('are never shown to players', async ({ page }) => {
    const asked: string[] = [];
    page.on('request', (r) => asked.push(r.url()));
    await page.goto('/?render=cheap&scene=play');
    await page.waitForFunction(() => document.querySelector('canvas') !== null);
    await page.keyboard.press('KeyH');
    await page.keyboard.press('KeyT');
    await page.waitForTimeout(500);
    await expect(page.locator('.manners-tag')).toHaveCount(0);
    expect(asked.filter((url) => url.includes('Debug'))).toEqual([]);
  });
});
