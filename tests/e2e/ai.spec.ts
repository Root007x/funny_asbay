import { expect, test, type Page } from '@playwright/test';
import { openManual, watchErrors } from './helpers';

const MOST = 12;

/** Opens the street, stepped by hand, with its first people. */
async function openStreet(page: Page, population = MOST, query = 'scene=play&seed=1'): Promise<void> {
  await openManual(page, `${query}&population=${population}`);
  await page.waitForFunction(() => window.game!.game.population.open, null, { timeout: 30_000 });
  await page.evaluate(() => window.game!.step(20));
}

test.describe('the minds of the street characters', () => {
  test('are one for each, begin in IDLE, and take them for walks on free ground', async ({ page }) => {
    const noErrors = watchErrors(page);
    await openStreet(page);
    const found = await page.evaluate(() => {
      const { game } = window.game!;
      const { population, street } = game;
      const { collision } = street;
      const { npcs } = population;
      const first = npcs.map((n) => [n.brain.state, n.brain.previous, n.character.state].join());
      const zones = new Map(population.places.squares.map(({ zone }) => [zone.name, zone]));
      const seen = { minds: new Set(npcs.map((n) => n.brain)).size, bad: [] as string[], walkers: new Set<string>() };
      const refused: string[] = [];
      population.onState((e) => e.type === 'refused' && refused.push(`${e.id} ${e.to} ${e.reason}`));
      let nearest = 99;
      for (let i = 0; i < 60 * 60; i++) {
        window.game!.step(1, false);
        const now = population.npcs;
        for (const { id, body, place, brain } of now) {
          const { x, z, px, pz } = body;
          const { x0, x1, z0, z1 } = zones.get(place.zone)!;
          if (Math.hypot(x - px, z - pz) > 0) seen.walkers.add(id);
          if (brain.state !== 'PATROL' && Math.hypot(x - px, z - pz) > 0.1) seen.bad.push(`${id} slides`);
          if (collision.solidAt(x, z, 0.49)) seen.bad.push(`${id} in a wall at ${x} ${z}`);
          if (x < x0 - 0.5 || x > x1 + 0.5 || z < z0 - 0.5 || z > z1 + 0.5) seen.bad.push(`${id} left ${place.zone}`);
          for (const o of now) if (o.id !== id) nearest = Math.min(nearest, Math.hypot(o.body.x - x, o.body.z - z));
        }
      }
      window.game!.step(1);
      const off = population.npcs.filter(({ body, character }) => {
        const { x, y, z } = character.root.position;
        return Math.hypot(x - body.x, y - body.y, z - body.z) > 1e-6;
      }).length;
      return { first, count: npcs.length, ...seen, walkers: seen.walkers.size, refused, nearest, off };
    });
    expect(found.minds).toBe(found.count);
    expect(new Set(found.first)).toEqual(new Set(['IDLE,,IDLE']));
    expect(found.bad).toEqual([]);
    expect(found.refused).toEqual([]);
    expect(found.walkers).toBeGreaterThan(8);
    expect(found.nearest).toBeGreaterThan(0.8);
    expect(found.off).toBe(0);
    noErrors();
  });

  test('do not notice the player', async ({ page }) => {
    await openStreet(page, 4);
    const states = await page.evaluate(() => {
      const { player, population } = window.game!.game;
      const [npc] = population.npcs;
      const seen = new Set<string | null>();
      for (let i = 0; i < 600; i++) {
        const { x, z } = npc.body;
        Object.assign(player, { x, z, px: x, pz: z });
        if (i % 60 === 0) window.game!.press('KeyF');
        window.game!.step(1, false);
        seen.add(npc.brain.state);
      }
      return [...seen];
    });
    expect(states.filter((s) => s !== 'IDLE' && s !== 'PATROL')).toEqual([]);
  });

  test('go through every state with X, each with its own clip, and refuse what is not allowed', async ({ page }) => {
    const noErrors = watchErrors(page);
    const said: string[] = [];
    page.on('console', (m) => m.text().startsWith('[ai]') && said.push(m.text()));
    await openStreet(page, 6, 'ai=1&seed=1');
    await expect(page.locator('.ai-tag')).toHaveCount(6);
    await expect(page.locator('.ai-tag').first()).toHaveText(/^npc-\d+ IDLE \d\.\d$/);
    await page.keyboard.press('KeyX');
    const ways = await page.evaluate(() => {
      const { population } = window.game!.game;
      const ways = new Map<string, string[]>(population.npcs.map((n) => [n.id, []]));
      // Until the last of them is through: a reaction of 2 seconds, and eight times 1.
      for (let i = 0; i < 14 * 12; i++) {
        window.game!.step(5);
        for (const n of population.npcs) {
          const now = `${n.brain.state} ${n.character.state}`;
          const way = ways.get(n.id);
          if (way && way.at(-1) !== now) way.push(now);
        }
      }
      return [...ways.values()];
    });
    expect(ways).toHaveLength(6);
    for (const way of ways) {
      const from = way.indexOf('ALERT REACTION');
      expect(way.slice(from, from + 9)).toEqual([
        ...['ALERT REACTION', 'PANIC PANIC', 'FLEE RUN', 'HIDE HIDE', 'ALERT REACTION'],
        ...['FLEE RUN', 'REACT REACTION', 'FLEE RUN', 'IDLE IDLE'],
      ]);
    }
    expect(said.filter((s) => s.includes('HIDE to PANIC refused, forbidden'))).toHaveLength(6);
    expect(said.some((s) => /npc-\d+: ALERT to PANIC after 1\.\d s/.test(s))).toBe(true);
    await expect(page.locator('.ai-tag').first()).toHaveText(/^npc-\d+ \w+ \d+\.\d \(\w+\)$/);
    await page.keyboard.press('KeyB');
    await expect(page.locator('.ai-tag')).toHaveCount(0);
    noErrors();
  });

  test('end with those they belong to, in whatever state they are', async ({ page }) => {
    const noErrors = watchErrors(page);
    await openStreet(page);
    const found = await page.evaluate(() => {
      const { game } = window.game!;
      const { population, npcAssets, stage } = game;
      const { memory } = stage.renderer.info;
      const step = (n: number, draw = false) => window.game!.step(n, draw);
      population.npcs.forEach((n) => n.brain.request('ALERT'));
      step(15);
      const gone = population.npcs.map((n) => n.brain);
      gone.forEach((b, i) => b.request(i % 2 ? 'PANIC' : 'FLEE'));
      step(1, true);
      population.npcs.forEach((n, i) => (i % 2 ? population.despawn(n.id) : population.remove(n.id)));
      let changes = 0;
      const stop = population.onState(
        (e) => e.type === 'change' && gone.some((b) => b.context.id === e.id) && changes++,
      );
      step(120, true);
      stop();
      const states = gone.map((b) => b.state);
      const answers = gone.map((b) => b.request('HIDE'));
      const back = population.count;
      population.clear();
      step(1, true);
      const empty = { ...memory };
      return { states, answers, changes, back, active: npcAssets.stats().active, textures: empty.textures };
    });
    expect(new Set(found.states)).toEqual(new Set([null]));
    expect(new Set(found.answers)).toEqual(new Set([false]));
    expect(found).toMatchObject({ changes: 0, active: 0 });
    noErrors();
  });

  test('are never shown to players', async ({ page }) => {
    const asked: string[] = [];
    const said: string[] = [];
    page.on('request', (r) => asked.push(r.url()));
    page.on('console', (m) => said.push(m.text()));
    await page.goto('/?scene=play&render=cheap&population=3');
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
    await page.keyboard.press('KeyB');
    await page.keyboard.press('KeyX');
    await page.waitForTimeout(800);
    expect(asked.filter((u) => u.includes('AiDebug'))).toEqual([]);
    expect(said.filter((s) => s.startsWith('[ai]'))).toEqual([]);
    await expect(page.locator('.ai-tag')).toHaveCount(0);
  });
});
