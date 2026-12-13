import { test, expect } from '@playwright/test';

for (const [slug, title, size] of [['deep-dive', 'Deep dive', 11], ['system-card', 'System card', 9], ['model-card', 'Model card', 9]]) {
  for (const width of [320, 390, 768, 1440]) {
    test(`${title} keeps tables and links readable at ${width}px`, async ({ browser, baseURL }) => {
      const page = await browser.newPage({ baseURL, javaScriptEnabled: false, colorScheme: width === 320 ? 'dark' : 'light',
        reducedMotion: 'reduce', viewport: { width, height: 860 } });
      await page.goto(`/${slug}/`);
      await expect(page.locator('h1')).toHaveText(title);
      await expect(page.locator('.editions [aria-current]')).toHaveText(slug === 'model-card' ? 'System card' : title);
      await expect(page.locator('.cover a[href$=".pdf"]')).toHaveAttribute('href', `/${slug}.pdf`);
      await expect(page.locator('.book section')).toHaveCount(size);
      await expect(page.locator('.book .contents a')).toHaveCount(size + 1);
      await expect(page.locator('.book .refs li')).toHaveCount(10);
      if (slug === 'model-card') {
        const details = page.locator('#model-details table').first();
        await expect(details.getByRole('row', { name: 'Model reasoning_extraction', exact: true })).toHaveCount(1);
        await expect(details.getByRole('row', { name: 'Checkpoint Foundation-005', exact: true })).toHaveCount(1);
        await expect(page.locator('pre')).toContainText('AutoModelForCausalLM');
        await expect(page.locator('.wide td:not([data-field])')).toHaveCount(0);
      } else if (slug === 'system-card') {
        await expect(page.locator('.profiles section:visible')).toHaveCount(5);
      } else {
        await expect(page.locator('.book table caption')).toHaveCount(size);
        await expect(page.locator('.panel button').first()).toBeHidden();
      }
      const layout = await page.evaluate(async () => {
        await document.fonts.ready;
        const boxes = [...document.querySelectorAll('header a, .cover, h1, .book section, table, tbody td, pre, footer a')];
        return { width: document.documentElement.scrollWidth, clipped: boxes.filter(el => {
          const r = el.getBoundingClientRect();
          return r.left < -1 || r.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 1;
        }).map(el => el.outerHTML.slice(0, 90)) };
      });
      expect(layout).toEqual({ width, clipped: [] });
      await page.locator('.contents a').nth(2).click();
      await expect(page.locator('.book section').nth(2).locator('h2')).toBeInViewport();
      await page.close();
    });
  }
}

for (const url of ['/#blind-test', '/deep-dive/#controls']) {
  test(`${url} compares the full panel and all three scenario groups`, async ({ page, request }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(url);
    const { blind } = await (await request.get('/training.json')).json();
    const chart = page.locator('.panel');
    for (const [name, key] of [['Similar','near'], ['Direct','direct'], ['Three sentences','extra'], ['All', null]]) {
      const button = chart.getByRole('button', { name, exact: true });
      await button.press('Enter');
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      await expect(chart.locator('[aria-pressed=true]')).toHaveCount(1);
      const denominator = (key ? 1 : 3) * blind.pairs_per_group;
      const counts = Object.values(blind.group_successes).map(row => key ? row[key] : row.direct + row.near + row.extra);
      await expect(chart.locator('li span:last-child')).toHaveText(counts.map(n => `${n} / ${denominator}`));
      const sizes = await chart.locator('i').evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().width / n.parentElement.clientWidth));
      sizes.forEach((s, i) => expect(s).toBeCloseTo(counts[i] / denominator, 2));
      await expect(chart.locator('i').first()).toHaveCSS('transition-duration', '0s');
    }
  });
}

test('moving between editions preserves native navigation and history', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  for (const slug of ['deep-dive', 'system-card']) {
    await page.locator('.pages-toggle').click();
    await page.locator(`.editions a[href="/${slug}/"]`).click();
    await expect(page.locator('.editions [aria-current]')).toHaveAttribute('href', `/${slug}/`);
    await expect(page.locator('.book h1')).toBeVisible();
    await expect(page.locator('.emblem.trace')).toHaveCount(0);
    // Wait for the actual visual handoff, not just the destination DOM.
    await page.evaluate(async () => {
      await new Promise(resolve => requestAnimationFrame(resolve));
      await document.activeViewTransition?.finished;
    });
  }
  await page.goBack();
  await expect(page.locator('h1')).toHaveText('Deep dive');
  await expect(page.locator('h1')).toHaveCSS('view-transition-name', 'none');
  expect(errors).toEqual([]);
});
