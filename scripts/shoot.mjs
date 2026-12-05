// Dev-only: walk the upload flow at several viewport sizes and screenshot each stage.
import { chromium } from '@playwright/test';
const base = process.argv[2] || 'http://localhost:4173';
const sizes = [[375, 812, 'phone'], [412, 915, 'android'], [768, 1024, 'tablet'], [1024, 700, 'laptop-short'], [1440, 900, 'desktop'], [812, 375, 'phone-landscape']];
const browser = await chromium.launch();
for (const [w, h, name] of sizes) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await page.goto(base);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `tests/screenshots/rwd-${name}-1-welcome.png` });
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  await page.getByTestId('use-uploads').click();
  await page.getByTestId('upload-input').setInputFiles(Array.from({ length: 8 }, (_, i) => `tests/fixtures/photo-${i + 1}.jpg`));
  await page.waitForTimeout(600);
  await page.screenshot({ path: `tests/screenshots/rwd-${name}-2-sheet.png` });
  const over2 = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  await page.getByTestId('develop').click();
  await page.getByTestId('collect').waitFor({ state: 'visible', timeout: 60000 });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `tests/screenshots/rwd-${name}-3-printed.png` });
  const over3 = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  await page.getByTestId('collect').click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `tests/screenshots/rwd-${name}-4-result.png` });
  const over4 = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  console.log(name, 'h-overflow px:', over, over2, over3, over4);
  await page.close();
}
await browser.close();
