import { test, expect } from '@playwright/test';

const home = 'https://mercuriusdream.com/';
const title = 'Your Thoughts in AI';

// Keep the local suite independent of the sibling site's availability.
test.beforeEach(async ({ page }) => {
  await page.route(`${home}**`, route => route.request().url() === home
    ? route.fulfill({
      contentType: 'text/html',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: '<!doctype html><title>home</title><link rel="stylesheet" href="/home.css">',
    }) : route.fulfill({ contentType: 'text/css', body: '' }));
});

test.afterEach(async ({ page }) => {
  expect((await page.pageErrors()).map(error => error.message)).toEqual([]);
});

async function painted(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}

test('skip link is the first keyboard stop and bypasses the header', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: /skip/i });
  await expect(skip).toBeFocused();
  await expect(skip).toHaveCSS('clip-path', 'none');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main$/);
  await page.keyboard.press('Tab');
  await expect(page.locator('main :focus-visible')).toHaveCount(1);
});

test('forced colors retain readable heading and visible link focus', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(title);
  const ink = await page.locator('h1').evaluate(el => getComputedStyle(el).color);
  expect(ink).not.toBe(await page.locator('html').evaluate(el => getComputedStyle(el).backgroundColor));
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(page.locator('.home-link')).toBeFocused();
  await expect(page.locator('.home-link')).not.toHaveCSS('outline-style', 'none');
  for (const name of ['Overview', 'Paper', 'Deep dive', 'System card', 'Weights', 'Source data', '440 of 768 pairs', 'Research report (PDF)', 'Methods and results (PDF)', 'BibTeX', 'Main', 'Compare the rules', 'When copying is not answering', 'Paper (PDF)', 'Compare weight formats', '[1] Study overview', '[2] Interview corpus']) {
    await page.keyboard.press('Tab');
    const link = page.getByRole(name === 'Main' ? 'button' : 'link', { name, exact: true }).first();
    await expect(link).toBeFocused();
    await expect(link).not.toHaveCSS('outline-style', 'none');
  }
});

test('reduced motion bypasses the title and veil on arrival and departure', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    window.veiled = false;
    new MutationObserver(records => {
      if (records.some(record => record.target === document.documentElement)) window.veiled = true;
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-carry', 'data-veil'] });
  });
  await page.goto('/#title=24,96,20,500', { referer: home });
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');
  await expect(page.locator('[data-carry], [data-veil], #carried-title, .reel')).toHaveCount(0);
  await expect(page.locator('#weights .draft')).toBeHidden();
  await expect(page.locator('figure').first()).toHaveCSS('transform', 'none');
  expect(await page.evaluate(() => window.veiled)).toBe(false);
  await page.locator('.home-link').click();
  await expect(page).toHaveURL(home);
});

test('the title handoff settles on one real heading and returns a title fragment', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/#title=24,96,20,500', { referer: home });
  await expect(page).toHaveURL('/');
  await expect(page.locator('[data-carry], [data-veil], #carried-title')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(title);
  await expect(page.locator('.home-link')).toHaveAttribute('href', home);
  await page.locator('.home-link').click();
  await expect(page).toHaveURL(/^https:\/\/mercuriusdream\.com\/#title=-?[\d.]+,-?[\d.]+,[\d.]+,\d+$/);
});

test('rapid home activation makes a single decorative copy and back restores the page', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await painted(page);
  const layers = await page.evaluate(() => {
    const link = document.querySelector('.home-link');
    link.click();
    link.click();
    return [...document.querySelectorAll('#carried-title')].map(layer => layer.getAttribute('aria-hidden'));
  });
  expect(layers).toEqual(['true']);
  await expect(page).toHaveURL(/^https:\/\/mercuriusdream\.com\/#title=/);
  await page.goBack();
  await expect(page.locator('[data-carry], [data-veil], #carried-title')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(title);
});

test('a failed handoff module never strands the reader behind the veil', async ({ page }) => {
  await page.route('**/site.js', route => route.abort());
  await page.goto('/#title=24,96,20,500', { referer: home });
  await expect(page.locator('[data-carry], [data-veil], #carried-title')).toHaveCount(0);
  await expect(page.locator('.stage')).toHaveCSS('opacity', '1');
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(title);
});

test('home and first-frame assets are fetched only on navigation intent', async ({ page }) => {
  const requests = [];
  page.on('request', request => {
    if (request.url().startsWith(home)) requests.push(request.url());
  });
  await page.goto('/');
  await painted(page);
  await page.evaluate(() => new Promise(resolve => requestIdleCallback(() => resolve())));
  expect(requests).toEqual([]);
  await page.locator('.home-link').focus();
  await expect.poll(() => requests).toEqual([home, `${home}home.css`]);
});

for (const width of [390, 768, 1440]) {
  test(`delayed fonts and scripts stay within the good CLS budget at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => {
      window.shifts = [];
      window.observer = new PerformanceObserver(list => window.shifts.push(...list.getEntries()));
      window.observer.observe({ type: 'layout-shift', buffered: true });
    });
    // Force a paint of the static document first, even when served from localhost.
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    await page.route(/\/(site\.js|fonts\/.*\.woff2)$/, async route => { await gate; await route.continue(); });
    await page.goto('/', { waitUntil: 'commit' });
    try {
      await page.locator('h1').waitFor();
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    } finally {
      release();
    }
    await page.waitForLoadState();
    await painted(page);
    const shifts = await page.evaluate(() => [...window.shifts, ...window.observer.takeRecords()]
      .filter(entry => !entry.hadRecentInput).map(entry => entry.value));
    expect(shifts.reduce((sum, value) => sum + value, 0), JSON.stringify(shifts)).toBeLessThanOrEqual(0.1);
  });
}
