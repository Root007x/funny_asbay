import { expect, test, type Page } from '@playwright/test';
import { watchErrors } from './helpers';

/** The real loop, the real buttons: everything the stepped tests go around. */
const look = (page: Page) =>
  page.evaluate(() => {
    const { game } = window.game!;
    return {
      scene: game.sceneName,
      frames: game.stage.renderer.info.render.frame,
      x: game.player.x,
      drawnX: game.player.person.root.position.x,
      beat: game.sound.beat,
      muted: game.sound.muted,
      musicVolume: game.sound.volumeOf('music'),
    };
  });

const STARTS: Record<string, (page: Page) => Promise<void>> = {
  key: (page) => page.keyboard.press('Enter'),
  click: (page) => page.getByRole('button', { name: 'খেলা শুরু করুন' }).click(),
  tap: (page) => page.getByRole('button', { name: 'খেলা শুরু করুন' }).tap(),
};

for (const [name, start] of Object.entries(STARTS)) {
  test.describe(`started by ${name}`, () => {
    test.use({ hasTouch: name === 'tap', isMobile: name === 'tap' });

    test('runs, draws, plays music, pauses and resumes', async ({ page }) => {
      const noErrors = watchErrors(page);
      await page.goto('/?debug=1&render=cheap&seed=1');
      await page.waitForFunction(() => window.game !== undefined, null, { timeout: 15_000 });
      await start(page);
      await page.getByRole('button', { name: 'সরাসরি খেলুন' }).click();
      await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();

      const before = await look(page);
      await page.keyboard.down('KeyD');
      await expect.poll(async () => (await look(page)).x).toBeGreaterThan(before.x + 3);
      await page.keyboard.up('KeyD');
      await expect.poll(async () => (await look(page)).beat).toBeGreaterThan(before.beat);
      await expect
        .poll(async () => {
          const now = await look(page);
          return Math.abs(now.x - now.drawnX);
        })
        .toBeLessThan(0.3);
      // Waited for: in software, with people in the street, a busy computer draws only a few frames a second.
      await expect.poll(async () => (await look(page)).frames).toBeGreaterThan(before.frames + 5);

      await page.keyboard.press('KeyP');
      await expect(page.getByRole('heading', { name: 'খেলা থামানো' })).toBeVisible();
      const paused = await look(page);
      await page.waitForTimeout(500);
      expect((await look(page)).beat).toBe(paused.beat);
      expect((await look(page)).x).toBe(paused.x);

      await page.getByRole('slider', { name: 'বাজনা' }).fill('0.2');
      expect((await look(page)).musicVolume).toBeCloseTo(0.2);
      await page.getByRole('button', { name: 'শব্দ: চালু' }).click();
      expect((await look(page)).muted).toBe(true);
      await page.getByRole('button', { name: 'শব্দ: বন্ধ' }).click();
      expect((await look(page)).muted).toBe(false);

      await page.getByRole('button', { name: 'আবার দৌড়ান' }).click();
      await expect.poll(async () => (await look(page)).beat).toBeGreaterThan(paused.beat);
      noErrors();
    });
  });
}

test.describe('on a phone', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 412, height: 860 } });

  test('the thumb stick runs and the broom button swings', async ({ page }) => {
    const noErrors = watchErrors(page);
    await page.goto('/?debug=1&render=cheap&seed=1');
    await page.getByRole('button', { name: 'খেলা শুরু করুন' }).tap();
    await page.getByRole('button', { name: 'সরাসরি খেলুন' }).tap();
    const broom = page.getByRole('button', { name: 'Swing the broom' });
    await expect(broom).toBeVisible();

    const before = await look(page);
    const thumb = { pointerId: 9, pointerType: 'touch', isPrimary: true, bubbles: true };
    await page.dispatchEvent('.game-canvas', 'pointerdown', { ...thumb, clientX: 120, clientY: 600 });
    await expect(page.locator('.stick')).toBeVisible();
    await page.dispatchEvent('.game-canvas', 'pointermove', { ...thumb, clientX: 220, clientY: 600 });
    await expect.poll(async () => (await look(page)).x).toBeGreaterThan(before.x + 2);
    await page.dispatchEvent('.game-canvas', 'pointerup', { ...thumb, clientX: 220, clientY: 600 });
    await expect(page.locator('.stick')).toBeHidden();

    await page.evaluate(() => {
      const { sound } = window.game!.game;
      const swing = sound.swing.bind(sound);
      sound.swing = () => {
        document.body.dataset.swung = 'yes';
        swing();
      };
    });
    await broom.tap();
    await expect(page.locator('body')).toHaveAttribute('data-swung', 'yes');
    noErrors();
  });
});

test('the best score, the mute and the volumes are still there after a reload', async ({ page }) => {
  await page.goto('/?debug=1&render=cheap&seed=1');
  await page.getByRole('button', { name: 'শব্দ: চালু' }).click();
  await page.getByRole('button', { name: 'খেলা শুরু করুন' }).click();
  await page.getByRole('button', { name: 'সরাসরি খেলুন' }).click();
  await page.evaluate(() => window.game!.game.addScore(70));
  // The game holds the mouse now, so a key pauses.
  await page.keyboard.press('KeyP');
  await page.getByRole('slider', { name: 'কথা' }).fill('0.35');
  await page.reload();
  await expect(page.getByRole('button', { name: 'শব্দ: বন্ধ' })).toBeVisible();
  await page.getByRole('button', { name: 'খেলা শুরু করুন' }).click();
  await page.getByRole('button', { name: 'সরাসরি খেলুন' }).click();
  await expect(page.locator('.score-board .best b')).toHaveText('70');
  await page.keyboard.press('KeyP');
  await expect(page.getByRole('slider', { name: 'কথা' })).toHaveValue('0.35');
});

test('a browser without 3D graphics gets a message, not a blank page', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('cannot show 3D graphics');
});

test('when the graphics card drops the picture the game waits, and draws again after', async ({ page }) => {
  const noErrors = watchErrors(page);
  await page.goto('/?debug=1&scene=play&render=cheap');
  await page.waitForFunction(() => window.game?.game.store.get().loading === false);
  const state = () =>
    page.evaluate(() => {
      const { game } = window.game!;
      return { scene: game.sceneName, calls: game.stage.renderer.info.render.calls };
    });
  await page.evaluate(() => {
    const lose = window.game!.game.stage.renderer.getContext().getExtension('WEBGL_lose_context')!;
    lose.loseContext();
    setTimeout(() => lose.restoreContext(), 300);
  });
  await expect.poll(async () => (await state()).scene).toBe('pause');
  await page.waitForTimeout(600);
  await page.getByRole('button', { name: 'আবার দৌড়ান' }).click();
  await expect.poll(async () => (await state()).calls).toBeGreaterThan(20);
  expect((await state()).scene).toBe('play');
  noErrors();
});
