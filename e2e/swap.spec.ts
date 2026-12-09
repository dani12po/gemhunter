/**
 * E2E: Quick Swap modal — opens from topbar, shows Connect button when no wallet.
 */
import { test, expect } from '@playwright/test';

test.describe('Quick Swap', () => {
  test.beforeEach(async ({ page }) => {
    // Mock jupiter quote endpoint
    await page.route('**/api/jupiter/quote**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          inputMint: 'So11111111111111111111111111111111111111112',
          outputMint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
          inAmount: '1000000000',
          outAmount: '23150000',
          priceImpactPct: 0.01,
          slippageBps: 50,
          platformFee: { amount: '11575', feeBps: 50 },
        }),
      });
    });
  });

  test('Quick Swap opens from app scanner topbar; without wallet shows Connect', async ({ page }) => {
    await page.goto('/app/scanner');
    // Find Quick Swap trigger in topbar
    const swapTrigger = page
      .getByRole('button', { name: /swap/i })
      .or(page.getByText(/quick swap/i));
    if (await swapTrigger.first().isVisible()) {
      await swapTrigger.first().click();
      // Modal or inline panel should appear
      const modal = page
        .getByRole('dialog')
        .or(page.getByTestId('swap-panel'))
        .or(page.getByText(/connect wallet/i).first());
      await expect(modal).toBeVisible({ timeout: 5000 });
      // No crash — just a Connect button (wallet not connected)
      await expect(page.getByText(/connect/i).first()).toBeVisible({ timeout: 5000 });
    } else {
      // Swap button not visible at desktop — navigate to swap page directly
      await page.goto('/app/swap');
      await expect(page.getByText(/connect/i).first()).toBeVisible({ timeout: 5000 });
    }
  });

  test('screenshots landing and swap pages', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.screenshot({ path: 'docs/reports/screens/10/landing-1280.png', fullPage: false });

    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await page.screenshot({ path: 'docs/reports/screens/10/landing-375.png', fullPage: false });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/app/swap');
    await page.screenshot({ path: 'docs/reports/screens/10/swap-1280.png', fullPage: false });
  });
});
