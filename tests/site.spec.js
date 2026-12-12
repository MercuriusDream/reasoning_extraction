import { test, expect } from '@playwright/test';

const BASE_URL = process.env.EXTRACTION_TEST_URL ?? 'http://127.0.0.1:8765';

const expected = {
  paired: { tab: 'All pairs', main: '21.09% 162/768', base: '0.00% 0/768', unit: '768 pairs' },
  reworded: { tab: 'Reworded', main: '20.83% 120/576', base: '0.00% 0/576', unit: '576 reworded pairs' },
  plain: { tab: 'Plain', main: '21.88% 42/192', base: '0.00% 0/192', unit: '192 plain pairs' },
  loss: { tab: 'Loss Δ', main: '+0.0721 nats/token', base: 'reference base', unit: 'lower is better' },
};

for (const width of [320, 390, 768, 1440]) {
  test(`layout and axis stay inside ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const dimensions = await page.evaluate(() => ({
      viewport: innerWidth,
      root: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
      lastAxis: document.querySelector('.axis span:last-child').getBoundingClientRect().width,
    }));
    expect(dimensions.root, JSON.stringify(dimensions)).toBeLessThanOrEqual(width);
    expect(dimensions.body, JSON.stringify(dimensions)).toBeLessThanOrEqual(width);
    expect(dimensions.lastAxis).toBeGreaterThan(20);
    expect(errors).toEqual([]);
    await expect(page.locator('h1')).toHaveText('reasoning_extraction');
    await expect(page.locator('.bar-row')).toHaveCount(5);
    await expect(page.locator('.score-table tbody tr')).toHaveCount(5);
  });
}

for (const [view, data] of Object.entries(expected)) {
  test(`metric ${view} preserves exact values and selected state`, async ({ page }) => {
    await page.goto('/');
    const tab = page.getByRole('tab', { name: data.tab, exact: true });
    await tab.click();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#metric-panel')).toHaveAttribute('aria-labelledby', `tab-${view}`);
    await expect(page.locator('#metric-denominator')).toHaveText(data.unit);
    const value = row => row.locator('.bar-value').evaluate(el => el.textContent.replace(/\s+/g, ' ').trim());
    await expect.poll(() => value(page.locator('[data-revision="main"]'))).toBe(data.main);
    await expect.poll(() => value(page.locator('[data-revision="base"]'))).toBe(data.base);
  });
}

test('keyboard tabs wrap, Home and End work, and the plane follows', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const all = page.getByRole('tab', { name: 'All pairs', exact: true });
  await all.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Reworded', exact: true })).toBeFocused();
  await expect(page.getByRole('tab', { name: 'Reworded', exact: true })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('End');
  await expect(page.getByRole('tab', { name: 'Loss Δ', exact: true })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Home');
  await expect(all).toHaveAttribute('aria-selected', 'true');
  const geometry = await page.evaluate(() => {
    const plane = document.querySelector('.metric-tabs .tabs-plane').getBoundingClientRect();
    const button = document.querySelector('#tab-paired').getBoundingClientRect();
    return { plane: [plane.x, plane.y, plane.width, plane.height], button: [button.x, button.y, button.width, button.height] };
  });
  expect(geometry.plane).toEqual(geometry.button);
});

test('rapid metric changes settle on the latest view with unique transition names', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Reworded', exact: true }).click();
  await page.getByRole('tab', { name: 'Plain', exact: true }).click();
  await page.getByRole('tab', { name: 'Loss Δ', exact: true }).click();
  await page.getByRole('tab', { name: 'All pairs', exact: true }).click();
  await expect(page.locator('[data-revision="main"] .bar-value')).toContainText('21.09%');
  const names = await page.locator('[style*="view-transition-name"]').evaluateAll(elements => elements.map(el => el.style.viewTransitionName));
  expect(new Set(names).size).toBe(names.length);
});

test('the task moves the source highlight and target, with a working no-JS baseline', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Friday', exact: true }).click();
  await expect(page.locator('#question-text')).toHaveText('What did the participant say about Friday?');
  await expect(page.locator('[data-target="friday"]')).toBeVisible();
  await expect(page.locator('[data-target="testing"]')).toBeHidden();
  const moved = await page.evaluate(() => {
    const plane = document.querySelector('.source-highlight').getBoundingClientRect();
    const sentence = document.querySelector('[data-sentence="friday"]').getBoundingClientRect();
    return Math.abs(plane.x - sentence.x) < 1 && Math.abs(plane.width - sentence.width) < 1;
  });
  expect(moved).toBe(true);
});

test('no JavaScript leaves all essential results and both targets readable', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto(`${BASE_URL}/`);
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('.bar-row')).toHaveCount(5);
  await expect(page.locator('.metric-tabs')).toBeHidden();
  await expect(page.locator('[data-target="testing"]')).toBeVisible();
  await expect(page.locator('[data-target="friday"]')).toBeVisible();
  await expect(page.locator('.score-table tbody tr')).toHaveCount(5);
  await context.close();
});

test('missing View Transition API still updates every metric', async ({ page }) => {
  await page.addInitScript(() => { document.startViewTransition = undefined; });
  await page.goto('/');
  await page.getByRole('tab', { name: 'Reworded', exact: true }).click();
  await expect(page.locator('[data-revision="main"] .bar-value')).toContainText('20.83%');
});

test('release links use their intended revision', async ({ page }) => {
  await page.goto('/');
  const links = await page.locator('.score-table tbody tr').evaluateAll(rows => rows.map(row => ({
    revision: row.id.slice(4),
    weight: row.querySelector('.file-links a').href,
    sums: row.querySelectorAll('.file-links a')[1].href,
  })));
  for (const { revision, weight, sums } of links) {
    expect(weight).toBe(`https://huggingface.co/MercuriusDream/reasoning_extraction/resolve/${revision}/model.safetensors?download=true`);
    expect(sums).toBe(`https://huggingface.co/MercuriusDream/reasoning_extraction/blob/${revision}/SHA256SUMS`);
  }
});

test('home handoff preserves a normal link and carries the title with motion', async ({ page }) => {
  await page.route('https://mercuriusdream.com/**', route => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>home</title><h1>home</h1>' }));
  await page.goto('/');
  await page.locator('.home-link').click();
  await page.waitForURL(/https:\/\/mercuriusdream\.com\/#title=/);
});

test('reduced motion goes home immediately without veil or title fragment', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('https://mercuriusdream.com/**', route => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>home</title>' }));
  await page.goto('/');
  await page.locator('.home-link').click();
  await page.waitForURL('https://mercuriusdream.com/');
  expect(await page.locator('html').getAttribute('data-carry')).toBeNull();
  expect(await page.locator('html').getAttribute('data-veil')).toBeNull();
});

test('home assets are prefetched only on navigation intent', async ({ page }) => {
  const requests = [];
  page.on('request', request => requests.push(request.url()));
  await page.goto('/');
  await page.waitForTimeout(400);
  expect(requests.filter(url => url.startsWith('https://mercuriusdream.com/'))).toEqual([]);
  await page.locator('.home-link').focus();
  await expect.poll(() => requests.some(url => url === 'https://mercuriusdream.com/')).toBe(true);
});
