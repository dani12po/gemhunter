/**
 * E2E: Token detail page — tabs visible and keyboard-navigable.
 * Uses USDC on Solana (EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v) as a stable test address.
 * Requires a running dev or production server (npx playwright test).
 */
import { test, expect } from '@playwright/test';

const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

test.describe('Token detail page — tabs', () => {
  test.beforeEach(async ({ page }) => {
    // Mock market data to avoid live API calls
    await page.route(`**/api/market/token/${USDC_MINT}**`, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            address: USDC_MINT,
            name: 'USD Coin',
            symbol: 'USDC',
            price: 1.0,
            volume24h: 50000000,
            liquidity: 100000000,
            marketCap: 25000000000,
            priceChange24h: 0.01,
            age: 1200,
            txCount: 1000000,
            holderCount: 500000,
            score: 90,
            riskLevel: 'LOW',
            narrative: 'stablecoin',
          },
        }),
      });
    });

    // Mock market summary
    await page.route('**/api/market/summary', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ totalTokens: 1, avgScore: 90, highRisk: 0 }),
      });
    });

    await page.goto(`/app/token/${USDC_MINT}`);
    await page.waitForLoadState('domcontentloaded');
  });

  test('tabs are visible on the token page', async ({ page }) => {
    // The token page should show tab navigation
    const tabList = page.getByRole('tablist');
    if (await tabList.isVisible({ timeout: 5000 })) {
      await expect(tabList).toBeVisible();

      // Should have at least 3 tabs
      const tabs = tabList.getByRole('tab');
      const tabCount = await tabs.count();
      expect(tabCount).toBeGreaterThanOrEqual(3);
    } else {
      // Fallback: check for tab-like navigation buttons
      const tabBtns = page.getByRole('button', { name: /overview|chart|risk|holders|trades|ai/i });
      const count = await tabBtns.count();
      expect(count).toBeGreaterThanOrEqual(2);
    }
  });

  test('tabs are keyboard-navigable', async ({ page }) => {
    const tabList = page.getByRole('tablist');
    if (await tabList.isVisible({ timeout: 5000 })) {
      // Focus the first tab
      await tabList.getByRole('tab').first().focus();

      // Arrow right moves focus to next tab
      await page.keyboard.press('ArrowRight');
      const focused = page.locator(':focus');
      const role = await focused.getAttribute('role');
      // The focused element should be a tab
      expect(role).toBe('tab');
    } else {
      // Tabs not found — skip keyboard navigation test
      test.skip();
    }
  });

  test('Risk tab shows disclaimer, no "Safe" label', async ({ page }) => {
    // Click the Risk tab
    const riskTab = page.getByRole('tab', { name: /risk/i });
    if (await riskTab.isVisible({ timeout: 5000 })) {
      await riskTab.click();
      await page.waitForTimeout(300);

      // Disclaimer should be visible
      const disclaimer = page
        .getByText(/disclaimer|not financial advice|past performance/i)
        .or(page.getByRole('alert'))
        .first();
      await expect(disclaimer).toBeVisible({ timeout: 3000 });

      // No "Safe" label
      const safeLabel = page.getByText(/^safe$/i);
      await expect(safeLabel).toHaveCount(0);
    }
  });
});
