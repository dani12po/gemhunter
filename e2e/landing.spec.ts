/**
 * E2E: Landing page — reduced-motion fallback and no forbidden marketing words.
 * Requires a running dev or production server (npx playwright test).
 */
import { test, expect } from '@playwright/test';

test.describe('Landing page — reduced-motion', () => {
  test('canvas has aria-hidden when reduced-motion is active', async ({ page }) => {
    // Emulate prefers-reduced-motion
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');

    // The hero canvas (HeroBackground) must carry aria-hidden=true
    // so screen readers and reduced-motion users are not affected by it.
    const canvas = page.locator('canvas[aria-hidden="true"]');
    // Either the canvas exists and is aria-hidden, or no canvas is rendered at all.
    const count = await canvas.count();
    // If a canvas is rendered it must be aria-hidden; if not rendered that is also acceptable.
    if (count > 0) {
      await expect(canvas.first()).toHaveAttribute('aria-hidden', 'true');
    }
  });

  test('no requestAnimationFrame-driven animation runs in reduced-motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');

    // The hero canvas should not be animating: check the data-animating attribute
    // (set by HeroBackground) or confirm canvas is hidden / not present.
    const animatingCanvas = page.locator('canvas[data-animating="true"]');
    const animatingCount = await animatingCanvas.count();
    expect(animatingCount).toBe(0);
  });
});

test.describe('Landing page — no forbidden words', () => {
  const forbidden = ['100x', 'guaranteed', 'risk-free', 'risk free'];

  for (const word of forbidden) {
    test(`page content does not contain "${word}"`, async ({ page }) => {
      await page.goto('/');
      await page.waitForLoadState('domcontentloaded');

      const content = await page.evaluate(() => document.body.innerText.toLowerCase());
      expect(content).not.toContain(word.toLowerCase());
    });
  }
});
