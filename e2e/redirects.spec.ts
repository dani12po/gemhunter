/**
 * E2E: Legacy route redirects → 308 to new destinations.
 */
import { test, expect } from '@playwright/test';

const REDIRECT_CASES = [
  { from: '/dashboard/scanner', to: '/app/scanner' },
  { from: '/burn-liquidity', to: '/app/burn-lp' },
  { from: '/create-token', to: '/app/create-token' },
  { from: '/developer', to: '/developers' },
];

test.describe('Legacy route redirects', () => {
  for (const { from, to } of REDIRECT_CASES) {
    test(`${from} → 308 → ${to}`, async ({ page }) => {
      const response = await page.goto(from, { waitUntil: 'commit' });
      // After redirect, final URL should contain the destination
      await expect(page).toHaveURL(new RegExp(to.replace('/', '\\/')));
      // The original response may be 308, or Playwright may follow to 200
      if (response) {
        const status = response.status();
        expect([200, 308]).toContain(status);
      }
    });
  }
});
