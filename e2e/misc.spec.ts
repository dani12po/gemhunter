/**
 * E2E: 404 page, mobile no-overflow, axe accessibility.
 */
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('404 page', () => {
  test('shows 404 UI for unknown route', async ({ page }) => {
    const res = await page.goto('/this-route-does-not-exist-ever');
    // Next.js returns 404 status
    expect(res?.status()).toBe(404);
    // Should show a "not found" message
    await expect(
      page.getByText(/not found|404|page not found/i).first()
    ).toBeVisible({ timeout: 5000 });
  });
});

test.describe('Mobile overflow check', () => {
  const routes = ['/', '/pricing', '/developers', '/app/scanner'];

  for (const route of routes) {
    test(`${route} at 375px has no horizontal overflow`, async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 812 });
      await page.goto(route);
      await page.waitForLoadState('domcontentloaded');

      // Check document width does not exceed viewport
      const overflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > document.documentElement.clientWidth;
      });
      expect(overflow).toBe(false);

      await page.screenshot({
        path: `docs/reports/screens/10/${route.replace(/\//g, '-').replace(/^-/, '')}-375.png`,
        fullPage: false,
      });
    });
  }
});

test.describe('Axe accessibility', () => {
  const routes = ['/', '/pricing', '/developers', '/app/scanner'];

  for (const route of routes) {
    test(`${route} has 0 serious/critical axe violations`, async ({ page }) => {
      await page.goto(route);
      await page.waitForLoadState('domcontentloaded');

      const accessibilityScanResults = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();

      const seriousOrCritical = accessibilityScanResults.violations.filter(
        (v) => v.impact === 'serious' || v.impact === 'critical'
      );

      if (seriousOrCritical.length > 0) {
        console.error('Axe violations:', JSON.stringify(seriousOrCritical, null, 2));
      }

      expect(seriousOrCritical).toHaveLength(0);
    });
  }
});

test.describe('Marketing screenshots 1280', () => {
  const routes = [
    { path: '/', name: 'home' },
    { path: '/pricing', name: 'pricing' },
    { path: '/developers', name: 'developers' },
    { path: '/security', name: 'security' },
  ];

  for (const { path, name } of routes) {
    test(`screenshot ${name} at 1280`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(path);
      await page.waitForLoadState('domcontentloaded');
      await page.screenshot({
        path: `docs/reports/screens/10/${name}-1280.png`,
        fullPage: false,
      });
    });
  }
});
