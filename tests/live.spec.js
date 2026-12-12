import { test, expect } from '@playwright/test';

test('live two-way sibling morph connects the main page and extraction', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('https://mercuriusdream.com/');
  await page.getByRole('button', { name: 'What I did' }).click();
  const work = page.getByRole('link', { name: 'reasoning_extraction', exact: true });
  await expect(work).toBeVisible();
  await expect(work).toHaveAttribute('data-morph-across', 'title');
  await work.click();
  await page.waitForURL(url => url.origin === 'https://extraction.mercuriusdream.com', { timeout: 15000 });
  await expect(page.locator('h1')).toHaveText('reasoning_extraction');
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('html')).not.toHaveAttribute('data-veil', '', { timeout: 5000 });
  await expect(page.locator('html')).not.toHaveAttribute('data-carry', '', { timeout: 5000 });
  await page.locator('.home-link').click();
  await page.waitForURL(url => url.origin === 'https://mercuriusdream.com', { timeout: 15000 });
  await expect(page.getByRole('button', { name: 'What I did' })).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('link', { name: 'reasoning_extraction', exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('live assets and machine-readable evidence support cross-origin fetches', async ({ page }) => {
  await page.goto('https://mercuriusdream.com/');
  const fetched = await page.evaluate(async () => {
    const results = [];
    for (const path of ['/', '/styles.css', '/llms.txt', '/compute.json', '/og.png']) {
      const response = await fetch(`https://extraction.mercuriusdream.com${path}`);
      const body = await response.arrayBuffer();
      results.push({ path, status: response.status, type: response.type, bytes: body.byteLength });
    }
    return results;
  });
  for (const result of fetched) {
    expect(result.status, result.path).toBe(200);
    expect(result.type, result.path).toBe('cors');
    expect(result.bytes, result.path).toBeGreaterThan(100);
  }
});
