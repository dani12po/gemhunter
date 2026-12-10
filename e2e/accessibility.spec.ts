/**
 * E2E: Axe-core accessibility check on key pages.
 * Reports violations; serious/critical ones are treated as failures.
 * Requires a running dev or production server (npx playwright test).
 * Requires @axe-core/playwright (already in devDependencies).
 */
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const PAGES = [
  { path: '/', name: 'Landing' },
  { path: '/app/scanner', name: 'Scanner' },
  { path: '/app/terminal', name: 'Terminal' },
];

test.describe('Accessibility — axe-core WCAG 2.1 AA', () => {
  for (const { path, name } of PAGES) {
    test(`${name} (${path}) — 0 serious/critical violations`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState('domcontentloaded');
      // Allow async content to settle
      await page.waitForTimeout(1000);

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();

      const seriousOrCritical = results.violations.filter(
        (v) => v.impact === 'serious' || v.impact === 'critical'
      );

      if (seriousOrCritical.length > 0) {
        const summary = seriousOrCritical
          .map((v) => `[${v.impact}] ${v.id}: ${v.description} (${v.nodes.length} nodes)`)
          .join('\n');
        console.error(`Axe violations on ${path}:\n${summary}`);
      }

      expect(
        seriousOrCritical,
        `Found ${seriousOrCritical.length} serious/critical axe violations on ${path}`
      ).toHaveLength(0);
    });

    test(`${name} (${path}) — moderate violations summary`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState('domcontentloaded');
      await page.waitForTimeout(1000);

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();

      const moderate = results.violations.filter((v) => v.impact === 'moderate');
      if (moderate.length > 0) {
        console.warn(
          `Moderate axe violations on ${path}:`,
          moderate.map((v) => `${v.id}: ${v.description}`)
        );
      }
      // Moderate violations are reported but do not fail the test.
      // Fix them before production launch.
    });
  }
});
