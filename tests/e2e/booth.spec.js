import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { installFakeCamera, setPrefs, pngSize, liveTracks, SHOTS_DIR } from './helpers.js';

mkdirSync(SHOTS_DIR, { recursive: true });
const shot = (page, name, info) => page.screenshot({ path: `${SHOTS_DIR}/${info.project.name}-${name}.png`, fullPage: false });
const desktopOnly = (info) => info.project.name !== 'desktop-chrome';

test.describe('Eight Frames', () => {
  test('welcome screen renders without horizontal scroll', async ({ page }, info) => {
    await installFakeCamera(page);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /8 Poses/i })).toBeVisible();
    await expect(page.getByText('All photographs stay on your device.')).toBeVisible();
    await page.waitForTimeout(600);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await shot(page, '01-welcome', info);
    await page.screenshot({ path: `${SHOTS_DIR}/${info.project.name}-01-welcome-full.png`, fullPage: true });
  });

  test('full session: eight photos, printer, two valid strips, downloads, cleanup', async ({ page }, info) => {
    test.skip(info.project.name === 'tablet', 'covered by phone + desktop runs');
    await installFakeCamera(page);
    await setPrefs(page);
    await page.goto('/');
    await page.getByTestId('step-inside').click();
    const start = page.getByTestId('start-session');
    await expect(start).toBeEnabled();
    await page.waitForTimeout(800); // let frames arrive
    await shot(page, '02-camera-ready', info);
    await start.click();
    await page.waitForTimeout(4200); // intro (3s) + into the first countdown
    await shot(page, '03-countdown', info);
    await expect(page.getByTestId('pause')).toBeVisible();

    // all eight poses get exposed, one at a time
    await expect(page.locator('.poses__item.is-done')).toHaveCount(3, { timeout: 30_000 });
    await shot(page, '04-mid-session', info);
    await expect(page.getByTestId('developer')).toBeVisible({ timeout: 60_000 });
    await shot(page, '05-developing', info);
    // camera must be released once the eighth photo is taken
    expect(await liveTracks(page)).toBe(0);

    await expect(page.getByTestId('printer')).toBeVisible({ timeout: 30_000 });
    await page.waitForTimeout(3500);
    await shot(page, '06-printing', info);
    await expect(page.getByTestId('collect')).toBeVisible({ timeout: 40_000 });
    await page.waitForTimeout(800);
    await shot(page, '07-printed', info);
    await page.getByTestId('collect').click();
    await expect(page.getByTestId('result')).toBeVisible();
    await page.waitForTimeout(1400);
    await shot(page, '08-result', info);
    await page.screenshot({ path: `${SHOTS_DIR}/${info.project.name}-08-result-full.png`, fullPage: true });

    // the strips shown are real generated images
    const imgs = page.locator('.photo-strip__img');
    await expect(imgs).toHaveCount(2);
    const natural = await imgs.first().evaluate((img) => [img.naturalWidth, img.naturalHeight]);
    expect(natural).toEqual([1200, 3600]);

    if (info.project.name === 'desktop-chrome' || info.project.name === 'android') {
      const dlA = page.waitForEvent('download');
      await page.getByTestId('download-a').click();
      const a = await dlA;
      const pathA = `tests/results/${info.project.name}-strip-a.png`;
      await a.saveAs(pathA);
      expect(a.suggestedFilename()).toMatch(/strip-a\.png$/);
      expect(pngSize(pathA)).toEqual({ width: 1200, height: 3600 });

      const dlB = page.waitForEvent('download');
      await page.getByTestId('download-b').click();
      const b = await dlB;
      const pathB = `tests/results/${info.project.name}-strip-b.png`;
      await b.saveAs(pathB);
      expect(pngSize(pathB)).toEqual({ width: 1200, height: 3600 });

      const dlC = page.waitForEvent('download');
      await page.getByTestId('download-combined').click();
      const c = await dlC;
      const pathC = `tests/results/${info.project.name}-combined.png`;
      await c.saveAs(pathC);
      expect(pngSize(pathC)).toEqual({ width: 2600, height: 3800 });

      // "Download both" yields two files
      const both = [];
      page.on('download', (d) => both.push(d.suggestedFilename()));
      await page.getByTestId('download-both').click();
      await expect.poll(() => both.length, { timeout: 10_000 }).toBe(2);
    }

    // restart clears the session and turns the camera back on
    await page.getByTestId('new-session').click();
    await expect(page.getByTestId('start-session')).toBeEnabled({ timeout: 15_000 });
    await expect(page.locator('.poses__item.is-done')).toHaveCount(0);
    expect(await liveTracks(page)).toBe(1);
  });

  test('permission denied shows the vintage notice with retry + upload', async ({ page }, info) => {
    await installFakeCamera(page, { mode: 'denied' });
    await page.goto('/');
    await page.getByTestId('step-inside').click();
    const err = page.getByTestId('camera-error');
    await expect(err).toBeVisible();
    await expect(err).toContainText('curtain is closed');
    await expect(err.getByRole('button', { name: /try again/i })).toBeVisible();
    await expect(err.getByRole('button', { name: /use my photos/i })).toBeVisible();
    await page.waitForTimeout(400);
    await shot(page, '09-permission-denied', info);
  });

  test('no camera available', async ({ page }, info) => {
    test.skip(desktopOnly(info));
    await installFakeCamera(page, { mode: 'notfound' });
    await page.goto('/');
    await page.getByTestId('step-inside').click();
    await expect(page.getByTestId('camera-error')).toContainText('No camera');
  });

  test('camera in use by another app', async ({ page }, info) => {
    test.skip(desktopOnly(info));
    await installFakeCamera(page, { mode: 'inuse' });
    await page.goto('/');
    await page.getByTestId('step-inside').click();
    await expect(page.getByTestId('camera-error')).toContainText('Someone else is in the booth');
  });

  test('pause, resume and cancel', async ({ page }, info) => {
    test.skip(desktopOnly(info));
    await installFakeCamera(page);
    await setPrefs(page);
    await page.goto('/');
    await page.getByTestId('step-inside').click();
    await page.waitForTimeout(500);
    await page.getByTestId('start-session').click();
    await expect(page.locator('.poses__item.is-done')).toHaveCount(1, { timeout: 15_000 });
    await page.getByTestId('pause').click();
    await expect(page.getByText('Take your time.')).toBeVisible();
    await page.waitForTimeout(5000);
    // nothing is captured while paused
    await expect(page.locator('.poses__item.is-done')).toHaveCount(1);
    await page.getByTestId('resume').click();
    await expect(page.locator('.poses__item.is-done')).toHaveCount(2, { timeout: 15_000 });
    await page.getByTestId('cancel').click();
    await expect(page.getByTestId('start-session')).toBeVisible();
    await expect(page.locator('.poses__item.is-done')).toHaveCount(0);
  });

  test('hidden tab pauses the session (no unintended photos)', async ({ page }, info) => {
    test.skip(desktopOnly(info));
    await installFakeCamera(page);
    await setPrefs(page);
    await page.goto('/');
    await page.getByTestId('step-inside').click();
    await page.waitForTimeout(500);
    await page.getByTestId('start-session').click();
    await page.waitForTimeout(1000);
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(page.getByText('You stepped away')).toBeVisible();
    await page.waitForTimeout(6000);
    await expect(page.locator('.poses__item.is-done')).toHaveCount(0);
  });

  test('review: contact sheet, retake, reorder, filter change', async ({ page }, info) => {
    test.skip(desktopOnly(info));
    await installFakeCamera(page);
    await setPrefs(page, { reviewEnabled: true });
    await page.goto('/');
    await page.getByTestId('step-inside').click();
    await page.waitForTimeout(500);
    await page.getByTestId('start-session').click();
    await expect(page.getByTestId('contact-sheet')).toBeVisible({ timeout: 60_000 });
    expect(await liveTracks(page)).toBe(0);
    await page.waitForTimeout(600);
    await shot(page, '10-contact-sheet', info);

    // reorder
    await page.getByRole('button', { name: 'Move photo 1 later' }).click();
    // retake frame 3
    await page.getByRole('button', { name: 'Retake photo 3' }).click();
    await expect(page.getByTestId('cancel')).toBeVisible();
    await expect(page.getByTestId('contact-sheet')).toBeVisible({ timeout: 20_000 });
    expect(await liveTracks(page)).toBe(0);
    // change film in review
    await page.getByRole('radio', { name: /Sepia Memories/ }).first().click();
    await page.getByTestId('develop').click();
    await expect(page.getByTestId('printer')).toBeVisible({ timeout: 20_000 });
    await page.getByTestId('skip-printing').click();
    await expect(page.getByTestId('result')).toBeVisible();
  });

  test('local photo upload mode (no camera)', async ({ page }, info) => {
    test.skip(!['desktop-chrome', 'iphone'].includes(info.project.name));
    await installFakeCamera(page, { mode: 'notfound' });
    await setPrefs(page);
    await page.goto('/');
    await page.getByTestId('use-uploads').click();
    await expect(page.getByTestId('contact-sheet')).toBeVisible();
    await page.getByTestId('upload-input').setInputFiles(Array.from({ length: 8 }, (_, i) => `tests/fixtures/photo-${i + 1}.jpg`));
    await expect(page.locator('.sheet__image canvas')).toHaveCount(8);
    await expect(page.getByTestId('develop')).toBeEnabled();
    await page.waitForTimeout(500);
    await shot(page, '11-upload-sheet', info);
    await page.getByTestId('develop').click();
    await expect(page.getByTestId('printer')).toBeVisible({ timeout: 20_000 });
    await page.getByTestId('skip-printing').click();
    await expect(page.getByTestId('result')).toBeVisible();
    expect(await page.evaluate(() => window.__ef.calls.length)).toBe(0); // camera never requested
  });

  test('print customization re-renders strips with a new theme', async ({ page }, info) => {
    test.skip(desktopOnly(info));
    await installFakeCamera(page);
    await setPrefs(page);
    await page.goto('/');
    await page.getByTestId('use-uploads').click();
    await page.getByTestId('upload-input').setInputFiles(Array.from({ length: 8 }, (_, i) => `tests/fixtures/photo-${i + 1}.jpg`));
    await page.getByTestId('develop').click();
    await page.getByTestId('skip-printing').click({ timeout: 20_000 });
    const img = page.locator('.photo-strip__img').first();
    const before = await img.getAttribute('src');
    await page.getByTestId('customize').click();
    await page.getByRole('radio', { name: /Midnight Film/ }).click();
    await page.getByLabel('Caption').fill('Made of moments');
    await page.getByRole('button', { name: 'Star', exact: true }).click();
    await page.waitForTimeout(600);
    await shot(page, '12-customizer', info);
    await page.getByRole('button', { name: 'Done' }).click();
    await expect.poll(() => img.getAttribute('src'), { timeout: 10_000 }).not.toBe(before);
    await page.waitForTimeout(800);
    await shot(page, '13-result-midnight', info);
    // print again replays the printer
    await page.getByTestId('print-again').click();
    await expect(page.getByTestId('printer')).toBeVisible();
  });

  test('camera switching between devices', async ({ page }, info) => {
    test.skip(desktopOnly(info));
    await installFakeCamera(page, { devices: 2 });
    await page.goto('/');
    await page.getByTestId('step-inside').click();
    await expect(page.getByTestId('start-session')).toBeEnabled();
    await page.getByText('Booth settings').click();
    await page.getByRole('combobox', { name: 'Camera' }).selectOption('cam-1');
    await expect.poll(() => page.evaluate(() => window.__ef.calls.at(-1)?.video?.deviceId?.exact)).toBe('cam-1');
    await expect(page.getByTestId('start-session')).toBeEnabled();
    expect(await liveTracks(page)).toBe(1); // old stream released
  });

  test('silent session still works with sound muted', async ({ page }, info) => {
    test.skip(desktopOnly(info));
    await installFakeCamera(page);
    await setPrefs(page, { trackId: 'silent', muted: true, sound: false });
    await page.goto('/');
    await expect(page.getByText('Silence, please')).toBeVisible();
    await page.getByTestId('step-inside').click();
    await page.waitForTimeout(500);
    await page.getByTestId('start-session').click();
    await expect(page.locator('.poses__item.is-done')).toHaveCount(1, { timeout: 15_000 });
  });

  test('real Chromium fake media device (getUserMedia unmocked)', async ({ page }, info) => {
    test.skip(desktopOnly(info));
    await page.goto('/');
    await page.getByTestId('step-inside').click();
    await expect(page.getByTestId('start-session')).toBeEnabled({ timeout: 15_000 });
    await page.waitForTimeout(1200);
    const drawn = await page.locator('.camera-view__canvas').evaluate((c) => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let sum = 0;
      for (let i = 0; i < d.length; i += 400) sum += d[i] + d[i + 1] + d[i + 2];
      return sum;
    });
    expect(drawn).toBeGreaterThan(0);
  });
});
