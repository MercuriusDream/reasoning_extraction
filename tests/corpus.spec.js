import { test, expect } from '@playwright/test';

const title = 'Your Thoughts in AI';
const weights = 'https://huggingface.co/MercuriusDream/reasoning_extraction';
const source = 'https://institute.anthropic.com/your-thoughts-on-ai/download/';

async function expectHeader(page) {
  const heading = page.getByRole('heading', { level: 1 });
  await expect(heading).toHaveAccessibleName(title);
  await expect(heading).toHaveText(title); // Decorative wordplay must not leak into copied text.
  const nav = page.locator('header nav');
  await expect(nav.getByRole('link')).toHaveCount(2);
  await expect(nav.locator('a[target="_blank"]:not([rel~="noopener"])')).toHaveCount(0);
  await expect(nav.getByRole('link', { name: 'Weights', exact: true })).toHaveAttribute('href', weights);
  await expect(nav.getByRole('link', { name: 'Source data', exact: true })).toHaveAttribute('href', source);
  await expect(page.locator('.home-link')).toHaveAttribute('href', 'https://mercuriusdream.com/');
}

test('accessible heading, metadata and top links describe the corpus project', async ({ page }) => {
  await page.goto('/');
  await expectHeader(page);
  await expect(page).toHaveTitle(/Your Thoughts in AI/);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', /Your Thoughts in AI/);
  await expect(page.locator('link[rel="alternate"][type="text/plain"]')).toHaveAttribute('href', '/llms.txt');
  const summary = await (await page.request.get('/llms.txt')).text();
  for (const fact of [title, '187,098', '82 languages', '32,768', '471,076', '39,845,888', source, weights]) {
    expect(summary).toContain(fact);
  }
});

test('the page presents aggregate facts without loading interviews or a benchmark application', async ({ page, baseURL }) => {
  const requests = [];
  page.on('request', request => requests.push(request.url()));
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const main = page.getByRole('main');
  await expect(main.locator('blockquote, q, [data-transcript], [data-excerpt], iframe, textarea')).toHaveCount(0);
  await expect(main.locator('.score-table, .chart, .pareto-chart, .task-panel, .metric-tabs, .benchmark-card, [role="tablist"]')).toHaveCount(0);
  await expect(main.getByRole('table')).toHaveCount(0);
  const visible = await main.innerText();
  expect(visible).not.toMatch(/sealed blind results|paired exact|162\s*\/\s*768|participant loss|Pareto frontier/i);
  const raw = await main.textContent();
  await expect(main.locator('details#evaluation')).toHaveJSProperty('open', false);
  await expect(main.locator('details#evaluation a[href$="/evaluation.json"]')).toHaveAttribute('href', `${weights}/blob/main/evaluation.json`);
  expect(raw).not.toMatch(/(?:participant|interviewer|respondent)(?:\s+#?\d+)?\s*:|[“"][^”"\n]{80,}[”"]/i);
  for (const url of requests) {
    expect(new URL(url).origin).toBe(new URL(baseURL).origin);
    expect(new URL(url).pathname).toMatch(/^\/(?:styles\.css|(?:site|veil)\.js|fonts\/[\w-]+\.woff2|favicon\.svg)?$/);
  }
});

test('incoming links to compute and evaluation open only the requested secondary note', async ({ page, request }) => {
  await page.goto('/#compute');
  const compute = page.locator('details#compute');
  await expect(compute).toHaveJSProperty('open', true);
  await expect(compute.locator('summary')).toBeInViewport();
  await expect(compute.locator('a[href="/compute.json"]')).toBeVisible();
  const record = await (await request.get('/compute.json')).json();
  for (const seconds of Object.values(record.combined)) {
    await expect(compute).toContainText(`${(seconds / 60).toFixed(1)} minutes`);
  }
  await expect(page.locator('details#evaluation')).toHaveJSProperty('open', false);
  await compute.locator('summary').press('Space');
  await page.goto('/#evaluation');
  await expect(page.locator('details#evaluation a[href$="/evaluation.json"]')).toBeVisible();
  await expect(compute).toHaveJSProperty('open', false);
});

for (const width of [320, 390, 512, 513, 768, 1025, 1440]) {
  test(`heading, navigation and expanded reading column fit ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    await expectHeader(page);
    await expect(page.locator('h1')).toBeInViewport();
    const dimensions = await page.evaluate(() => {
      const closed = document.documentElement.scrollWidth;
      document.querySelectorAll('details').forEach(element => { element.open = true; });
      const elements = [...document.querySelectorAll('h1, header a, main p, summary, footer a')];
      const links = [...document.querySelectorAll('header a')].map(el => el.getBoundingClientRect());
      return {
        width: Math.max(closed, document.documentElement.scrollWidth, document.body.scrollWidth),
        clipped: elements.filter(el => {
          const rect = el.getBoundingClientRect();
          return rect.left < -1 || rect.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 1;
        }).map(el => el.textContent.trim()),
        overlapping: links.some((a, i) => links.slice(i + 1).some(b =>
          Math.min(a.right, b.right) > Math.max(a.left, b.left) && Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top))),
      };
    });
    expect(dimensions.width).toBeLessThanOrEqual(width);
    expect(dimensions.clipped).toEqual([]);
    expect(dimensions.overlapping).toBe(false);
  });
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false, reducedMotion: 'reduce', viewport: { width: 320, height: 844 } });

  test('source and pretraining remain the primary readable content', async ({ page }) => {
    await page.goto('/');
    await expectHeader(page);
    const content = await page.getByRole('main').innerText();
    expect(content).toMatch(/interviews/i);
    expect(content).toMatch(/pretrain/i);
    expect(content).toMatch(/English/i);
    for (const fact of ['187,098', '82 languages', '32,768', '471,076', '39,845,888', '97,573,632']) {
      expect(content).toContain(fact);
    }
    await expect(page.getByRole('link', { name: 'CC BY 4.0' })).toHaveAttribute('href', 'https://creativecommons.org/licenses/by/4.0/');
    await expect(page.locator('[data-veil], [data-carry], #carried-title')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });

  test('secondary material is keyboard-readable using native disclosures', async ({ page }) => {
    await page.goto('/');
    const summaries = page.locator('main details > summary');
    expect(await summaries.count()).toBeGreaterThan(0);
    for (const summary of await summaries.all()) {
      const details = summary.locator('..');
      await expect(details).toHaveJSProperty('open', false);
      await summary.press('Enter');
      await expect(details).toHaveJSProperty('open', true);
      await expect(summary).toBeFocused();
      await summary.press('Space');
      await expect(details).toHaveJSProperty('open', false);
    }
  });
});
