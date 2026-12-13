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
  await page.setViewportSize({width:1240,height:800});
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(title);
  const ink = await page.locator('h1').evaluate(el => getComputedStyle(el).color);
  expect(ink).not.toBe(await page.locator('html').evaluate(el => getComputedStyle(el).backgroundColor));
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(page.locator('.home-link')).toBeFocused();
  await expect(page.locator('.home-link')).not.toHaveCSS('outline-style', 'none');
  for (const link of await page.locator('#page-links a').all()) {
    await page.keyboard.press('Tab');
    await expect(link).toBeFocused();
    await expect(link).not.toHaveCSS('outline-style', 'none');
  }
  await page.keyboard.press('Tab');
  await expect(page.locator('.alias summary')).toBeFocused();
  await expect(page.locator('#alias-note')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.locator('#alias-note a')).toBeFocused();
  await expect(page.locator('#alias-note a')).not.toHaveCSS('outline-style', 'none');
  await page.keyboard.press('Escape');
  await expect(page.locator('#alias-note')).toBeHidden();
  await expect(page.locator('.alias summary')).toBeFocused();
  for (const link of await page.locator('.release-actions a, #ask > p a').all()) {
    await page.keyboard.press('Tab');
    await expect(link).toBeFocused();
    await expect(link).not.toHaveCSS('outline-style', 'none');
  }
});

test('the back control and page links share a plain resting state and hover fill', async ({page}) => {
  await page.setViewportSize({width:1440,height:900});
  await page.emulateMedia({ reducedMotion:'reduce' });
  for (const path of ['/', '/playground/', '/paper/', '/deep-dive/', '/system-card/', '/model-card/']) {
    await page.mouse.move(0,0);
    await page.goto(path);
    const back = page.locator('.top > a');
    await expect(back).toHaveAccessibleName(path === '/' ? 'Back to 霧雲' : 'Back to overview');
    await expect(back).toHaveAttribute('href', path === '/' ? home : '/');
    await expect(back).toHaveCSS('width', '44px');
    await expect(back.locator('svg[data-morph="arrow"]')).toHaveCSS('width', '20px');
    await expect(back.locator('path')).toHaveAttribute('d', 'M13 8H3M7 4 3 8l4 4');
    await expect(page.locator('.top .alias')).toHaveCount(0);
    const controls=page.locator('.top a');
    const appearance=el=>['backgroundColor','color','fontSize','fontWeight','minHeight'].map(key=>getComputedStyle(el)[key]);
    const plain=await controls.first().evaluate(appearance);
    expect(plain[0]).toBe('rgba(0, 0, 0, 0)');
    await controls.first().hover();
    const hover=await controls.first().evaluate(appearance);
    expect(hover[0]).not.toBe(plain[0]);
    for (const link of await page.locator('#page-links a').all()) {
      expect(await link.evaluate(appearance)).toEqual(plain);
      await link.hover();
      expect(await link.evaluate(appearance)).toEqual(hover);
    }
  }
});

test('back arrows on all project pages return to the overview without replaying the intro', async ({page}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  for (const path of ['/playground/', '/paper/', '/deep-dive/', '/system-card/', '/model-card/']) {
    await page.goto(path);
    await page.getByRole('link', { name: 'Back to overview', exact: true }).click();
    await expect(page).toHaveURL('/');
    await expect(page.locator('.home-link')).toHaveAttribute('href', home);
    await expect(page.locator('[data-intro], .reel, [data-veil]')).toHaveCount(0);
    await expect(page.locator('.release-actions')).toHaveCSS('opacity', '1');
  }
});

test('the 24px alias is centered above the title and keeps its source link open on hover', async ({page}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width,height] of [[1440,900],[768,900],[390,844],[320,568]]) {
    await page.setViewportSize({width,height});
    await page.goto('/');
    await painted(page);
    const label=page.locator('.alias summary'), note=page.locator('#alias-note');
    await expect(label).toHaveText('[reasoning_extraction]');
    await expect(label).toHaveCSS('font-size','24px');
    const box=await label.boundingBox(), heading=await page.locator('h1').boundingBox();
    expect(box.y+box.height).toBeLessThanOrEqual(heading.y);
    expect(box.x+box.width/2).toBeCloseTo(width/2,0);
    await label.hover();
    await expect(note).toBeVisible();
    expect(await label.boundingBox()).toEqual(box);
    expect((await note.boundingBox()).y).toBeGreaterThanOrEqual((await page.locator('.top').boundingBox()).height);
    await expect(note).toHaveText('extraction of the users. also anthropics policy too. (anthropic "reasoning extraction" thing)');
    const source = note.getByRole('link', {name: '(anthropic "reasoning extraction" thing)'});
    await expect(source).toHaveAttribute('href', 'https://www.anthropic.com/news/detecting-and-preventing-distillation-attacks');
    await source.hover();
    await expect(source).toBeVisible();
    await page.mouse.move(0,0);
    await expect(note).toBeHidden();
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
