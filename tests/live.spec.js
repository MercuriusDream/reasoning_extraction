import { test, expect } from '@playwright/test';

test('live two-way sibling morph connects the main page and extraction', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('https://mercuriusdream.com/');
  await page.getByRole('button', { name: 'What I did' }).click();
  const work = page.locator('a[href="https://extraction.mercuriusdream.com/"], a[href="https://extraction.mercuriusdream.com"]');
  await expect(work).toBeVisible();
  await expect(work).toHaveAttribute('data-morph-across', 'title');
  await work.click();
  await page.waitForURL(url => url.origin === 'https://extraction.mercuriusdream.com', { timeout: 15000 });
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Your Thoughts in AI');
  await expect(page.locator('[data-veil], [data-carry], #carried-title')).toHaveCount(0);
  await expect(page.locator('.headline + .release-actions a')).toHaveCount(2);
  await expect(page.locator('#losses figure svg')).toHaveCount(4);
  await page.locator('.home-link').click();
  await page.waitForURL(url => url.origin === 'https://mercuriusdream.com', { timeout: 15000 });
  await expect(page.getByRole('button', { name: 'What I did' })).toHaveAttribute('aria-expanded', 'true');
  await expect(work).toBeVisible();
  expect(errors).toEqual([]);
});

test('live assets and machine-readable evidence support cross-origin fetches', async ({ page }) => {
  await page.goto('https://mercuriusdream.com/');
  const fetched = await page.evaluate(async () => {
    const results = [];
    for (const path of ['/', '/styles.css', '/site.js', '/veil.js', '/llms.txt', '/compute.json', '/corpus.json', '/losses.json', '/training.json', '/huggingface.svg', '/og.png', '/report.pdf', '/supplement.pdf', '/references.bib']) {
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
