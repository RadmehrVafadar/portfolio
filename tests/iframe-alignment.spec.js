import { test, expect } from '@playwright/test';

test('iframe projection avoids WebKit offsets across in-app browser sizes @webgl', async ({ page }, testInfo) => {
  test.setTimeout(60000);
  await page.route('**/portfolio/', route => route.fulfill({
    contentType: 'text/html',
    body: '<!doctype html><style>body { margin: 0; display: grid; place-items: center; height: 100vh; }</style><button>Portfolio</button>',
  }));
  await page.goto('/');
  await expect(page.locator('.arcade')).not.toHaveCSS('perspective', 'none', { timeout: 30000 });
  await expect(page.locator('#arcade-loading')).toHaveCount(0, { timeout: 30000 });

  for (const size of [
    { width: 393, height: 751 },
    { width: 393, height: 667 },
    { width: 751, height: 393 },
    { width: 1280, height: 720 },
  ]) {
    await page.setViewportSize(size);
    const expected = {
      width: Math.ceil(size.width / 2) * 2,
      height: Math.ceil(size.height / 2) * 2,
    };
    await expect.poll(() => page.locator('canvas').evaluate(canvas => ({
      width: canvas.getBoundingClientRect().width,
      height: canvas.getBoundingClientRect().height,
    }))).toEqual(expected);
    await expect(page.locator('.arcade')).toHaveCSS('width', `${expected.width}px`);
    await expect(page.locator('.arcade')).toHaveCSS('height', `${expected.height}px`);
    await page.screenshot({ path: testInfo.outputPath(`iframe-${size.width}x${size.height}.png`) });
  }

  // WebViews can also report fractional layout dimensions.
  await page.locator('html').evaluate(element => {
    element.style.width = '393.5px';
    element.style.height = '667.25px';
  });
  await expect(page.locator('.arcade')).toHaveCSS('width', '394px');
  await expect(page.locator('.arcade')).toHaveCSS('height', '668px');
  await page.frameLocator('iframe').getByRole('button', { name: 'Portfolio' }).click();
});

test('centering the joystick after zoom cannot scroll the cabinet stage @webgl', async ({ page }) => {
  test.setTimeout(60000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('#arcade-loading')).toHaveCount(0, { timeout: 30000 });
  await page.getByRole('button', { name: 'PRESS TO PLAY' }).click();
  await expect(page.locator('.neon-play-sign')).toHaveCount(0, { timeout: 15000 });

  // Reproduce browser scrolling during control handoff, even when the target
  // is already visible and Playwright would normally skip scrolling it.
  const stick = page.getByRole('button', { name: 'Cabinet: Joystick: drag to move' });
  await stick.evaluate(element => element.scrollIntoView({ block: 'center', inline: 'center' }));
  const screen = await page.locator('iframe').boundingBox();
  expect(Math.abs(screen.x + screen.width / 2 - page.viewportSize().width / 2)).toBeLessThan(2);
  const canvas = await page.locator('canvas').boundingBox();
  expect(canvas.x).toBe(0);
  expect(canvas.y).toBe(0);
});
