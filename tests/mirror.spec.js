import { test, expect } from '@playwright/test';
import { approachMirror, gamePath, player, position, ready } from './game-helpers.js';

async function expectReady(game) {
  await expect(player(game)).toHaveAttribute('data-chase', 'ready');
  await expect.poll(() => position(game)).toEqual({ x: 64, y: 164 });
}

async function expectMirror(game) {
  await expect(player(game)).not.toHaveAttribute('data-chase');
  await expect(game.locator('.dialogueBox')).toContainText('The looking glass');
}

test('mirror chase follows movement, catches a stationary visitor and retries with Z', { tag: '@smoke' }, async ({ page }, testInfo) => {
  await page.goto(gamePath);
  await ready(page);
  await approachMirror(page);
  await page.keyboard.press('z');
  await expectReady(page);
  await page.screenshot({ path: testInfo.outputPath('mirror-ready.png') });

  await page.keyboard.down('ArrowDown');
  try {
    await expect(player(page)).toHaveAttribute('data-chase', 'running');
    await expect.poll(async () => (await position(page)).y).toBeGreaterThan(164);
  } finally {
    await page.keyboard.up('ArrowDown');
  }
  await expect(player(page)).toHaveAttribute('data-chase', 'caught', { timeout: 8000 });
  await page.screenshot({ path: testInfo.outputPath('mirror-caught.png') });
  await page.keyboard.press('z');
  await expectReady(page);
  await page.keyboard.press('c');
  await expectMirror(page);
  await page.keyboard.press('c');
  await expect(page).toHaveURL(/\/portfolio\/$/);
});

test('cabinet Z starts the chase and Start returns to the mirror', { tag: '@webgl' }, async ({ page, isMobile }, testInfo) => {
  test.setTimeout(60000);
  await page.goto('/');
  await expect(page.locator('#arcade-loading')).toHaveCount(0, { timeout: 30000 });
  await page.getByRole('button', { name: 'PRESS TO PLAY' }).click();
  await expect(page.locator('.neon-play-sign')).toHaveCount(0, { timeout: 15000 });
  const game = page.frameLocator('iframe');
  await game.getByRole('link', { name: 'Start', exact: true }).click();
  await ready(game);
  const press = async name => {
    const button = page.getByRole('button', { name, exact: true });
    await expect(button).toHaveAttribute('data-input-page', gamePath);
    if (isMobile) await button.tap();
    else await button.click();
  };
  await approachMirror(game);
  await press('Cabinet: Z Read');
  await expectReady(game);
  await page.screenshot({ path: testInfo.outputPath('mirror-cabinet.png') });
  await press('Cabinet: Start: C Menu');
  await expectMirror(game);
});
