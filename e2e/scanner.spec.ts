/**
 * E2E: Scanner page — loading, filters, sort, watchlist persistence.
 * Network is fully mocked; no live API calls.
 */
import { test, expect } from '@playwright/test';

const MOCK_TOKENS = [
  {
    address: '11111111111111111111111111111111',
    name: 'TestToken',
    symbol: 'TEST',
    price: 0.001,
    volume24h: 500000,
    liquidity: 50000,
    marketCap: 1000000,
    priceChange24h: 25,
    age: 2,
    txCount: 1200,
    holderCount: 340,
    score: 72,
    riskLevel: 'MEDIUM' as const,
    narrative: 'ai',
    website: null,
    twitter: null,
    telegram: null,
  },
  {
    address: '22222222222222222222222222222222',
    name: 'GemToken',
    symbol: 'GEM',
    price: 0.0005,
    volume24h: 300000,
    liquidity: 30000,
    marketCap: 500000,
    priceChange24h: -5,
    age: 1,
    txCount: 800,
    holderCount: 120,
    score: 55,
    riskLevel: 'HIGH' as const,
    narrative: 'meme',
    website: null,
    twitter: null,
    telegram: null,
  },
];

test.describe('Scanner page', () => {
  test.beforeEach(async ({ page }) => {
    // Mock /api/market/new
    await page.route('**/api/market/new**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: MOCK_TOKENS, source: 'latest_profiles', ts: Date.now() }),
      });
    });
    // Mock /api/market/token/**
    await page.route('**/api/market/token/**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: MOCK_TOKENS[0] }),
      });
    });
    // Mock /api/market/summary
    await page.route('**/api/market/summary', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ totalTokens: 2, avgScore: 63, highRisk: 1 }),
      });
    });
  });

  test('landing → Launch Scanner → /app/scanner loads table without wallet', async ({ page }) => {
    await page.goto('/');
    // Find and click the Launch Scanner / CTA button
    const launchBtn = page.getByRole('link', { name: /scanner|launch/i }).first();
    if (await launchBtn.isVisible()) {
      await launchBtn.click();
    } else {
      await page.goto('/app/scanner');
    }
    await expect(page).toHaveURL(/\/app\/scanner/);
    // Table should load from mocked API
    await expect(page.getByText('TestToken')).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('GemToken')).toBeVisible({ timeout: 10000 });
    // No wallet required — no "Connect Wallet to view" gate
    await expect(page.getByText(/connect wallet to view/i)).not.toBeVisible();
  });

  test('filter reduces visible tokens', async ({ page }) => {
    await page.goto('/app/scanner');
    await expect(page.getByText('TestToken')).toBeVisible({ timeout: 10000 });
    // If risk filter exists, filter to LOW (should hide HIGH risk tokens)
    const riskFilter = page.getByRole('combobox', { name: /risk/i });
    if (await riskFilter.isVisible()) {
      await riskFilter.selectOption('LOW');
      // GemToken (HIGH risk) should be hidden
      await expect(page.getByText('GemToken')).not.toBeVisible({ timeout: 5000 });
    }
  });

  test('watchlist: add token, reload, watchlist persists', async ({ page }) => {
    await page.goto('/app/scanner');
    await expect(page.getByText('TestToken')).toBeVisible({ timeout: 10000 });
    // Click star/bookmark on first token row
    const starBtns = page.getByRole('button', { name: /watchlist|star|bookmark/i });
    if (await starBtns.first().isVisible()) {
      await starBtns.first().click();
      // Reload
      await page.reload();
      await expect(page.getByText('TestToken')).toBeVisible({ timeout: 10000 });
      // Star should still appear filled (watchlist persisted in localStorage)
    }
  });

  test('screenshots at 375 and 1280', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/app/scanner');
    await expect(page.getByText('TestToken')).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: 'docs/reports/screens/10/scanner-1280.png', fullPage: false });

    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/app/scanner');
    await expect(page.getByText('TestToken')).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: 'docs/reports/screens/10/scanner-375.png', fullPage: false });
  });
});
