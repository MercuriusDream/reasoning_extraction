import { test, expect } from '@playwright/test';

test.use({ reducedMotion: 'reduce' });

test('shared controls select inventory views and compare actual country counts', async ({ page, request }) => {
  await page.goto('/#subset');
  const { countries, release } = await (await request.get('/corpus.json')).json();
  const group = page.locator('.inventory');
  await expect(group.locator('figure:visible')).toHaveCount(1);
  const selection = group.getByRole('button', { name: 'Selection' });
  await selection.press('ArrowLeft');
  await expect(group.getByRole('button', { name: 'Country' })).toBeFocused();
  await expect(page.locator('#countries')).toBeVisible();
  const counts = await page.locator('#countries rect').evaluateAll(nodes => nodes.map(x => x.width.baseVal.value));
  expect(counts).toEqual(Object.values(countries.top));
  expect(counts.reduce((a, b) => a + b, countries.missing + countries.other_codes_total)).toBe(release.interviews);
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#languages')).toBeVisible();
  await page.goto('/#holdout');
  await expect(page.locator('#holdout')).toBeInViewport();
  await expect(page.locator('#exposure')).toBeHidden();
});

test('all five experiments have distinct, addressable short and long readings', async ({ page }) => {
  await page.goto('/#run-001');
  for (const id of ['001', '002', '003', '004', '005']) {
    await page.locator('.history').getByRole('button', { name: id }).click();
    const view = page.locator(`#run-${id}`);
    await expect(view.locator('dd')).toHaveCount(3);
    await expect(view.locator('a')).toHaveAttribute('href', `/deep-dive/#run-${id}`);
    await expect(page.locator('.experiment:visible')).toHaveCount(1);
  }
  await page.locator('.history button').nth(3).click();
  await page.locator('#run-004 a').click();
  await expect(page.locator('#run-004 h3')).toBeInViewport();
  await expect(page.locator('#run-004 > p')).toHaveCount(2);
  await expect(page.locator('#run-004 dd')).toHaveText(['50.3%', '100%', '50.7%']);
  await page.locator('.history button').nth(3).press('End');
  await expect(page.locator('#run-005')).toContainText('003’s language checkpoint');
});

test('matching vs quotation lets readers inspect both scores for every released checkpoint', async ({ page, request }) => {
  const { blind } = await (await request.get('/training.json')).json();
  for (const route of ['/', '/deep-dive/']) {
    await page.goto(route + '#tradeoff');
    for (const [name, row] of Object.entries(blind.released)) {
      const point = page.locator(`.observation.${name}`);
      await point.focus();
      await expect(page.locator('#tradeoff .reading')).toHaveText(`${name}: ${row.matches}/128 matched replies · ${row.both_correct}/768 correct pairs`);
    }
    await page.locator('.observation.base').hover();
    await expect(page.locator('#tradeoff .reading')).toContainText('base: 128/128');
    await page.locator('.observation.main').click();
    await expect(page.locator('#tradeoff .reading')).toContainText('main: 125/128');
    expect(await page.locator('.x-tick').last().evaluate(n => n.offsetHeight < 30)).toBe(true);
  }
});

for (const [width, height] of [[320, 650], [667, 375], [1440, 900]]) {
  test(`validation zoom, inspection and recovery at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/#losses');
    const modal = page.getByRole('dialog');
    for (const figure of await page.locator('#losses figure').all()) {
      const button = figure.getByRole('button');
      await button.press('Enter');
      await expect(modal).toBeVisible();
      const input = modal.getByRole('slider');
      await expect(input).toBeInViewport();
      await input.press('Home');
      await expect(input).toHaveAttribute('aria-valuetext', await figure.locator('.point title').first().textContent());
      await page.keyboard.press('Escape');
      await expect(page.locator('dialog.zoom')).toHaveCount(0);
      await expect(button).toBeFocused();
    }
    await page.locator('#losses svg').first().click();
    await modal.getByRole('button').click();
    await expect(modal).toHaveCount(0);
    await expect(page.locator('#reply-test button')).toHaveCount(0);
    await page.locator('#testing-notes > summary').click();
    const dev = page.locator('.development input').first();
    await dev.press('Home');
    await expect(dev).toHaveAttribute('aria-valuetext', /plain-control · update 0.*\ntight-kl · update 0/);
  });
}

test('the archive opens a linked article, all 15 articles, and all 21 historical traces', async ({ page, request }) => {
  await page.goto('/deep-dive/#foundation-12');
  await expect(page.locator('#foundation-12 article')).toBeVisible();
  await expect(page.locator('.entry[open]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Open all' }).click();
  await expect(page.locator('.entry article:visible')).toHaveCount(15);
  await page.getByRole('button', { name: 'Close all' }).click();
  await expect(page.locator('.entry[open]')).toHaveCount(0);
  const { series } = await (await request.get('/stages.json')).json();
  const points = await page.locator('.trace-plot').evaluateAll(nodes => nodes.map(n => JSON.parse(n.dataset.points)));
  expect(points).toEqual(Object.values(series).map(row => row.validation));
  expect(points.flat()).toHaveLength(238);
  await page.goto('/deep-dive/#run-005');
  const stage = page.locator('#run-005 .stage-record').nth(1);
  await stage.locator('summary').click();
  await stage.getByRole('slider').press('ArrowLeft');
  await expect(stage.locator('output')).toContainText('4,600');
  await stage.getByRole('slider').press('ArrowRight');
  await expect(stage.locator('output')).toContainText('4,602');
});

test('system card profiles, block disclosures and local runner links', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/system-card/#foundation-004');
  await expect(page.locator('.profiles section:visible')).toHaveCount(1);
  await expect(page.locator('#foundation-004')).toContainText('50.7%');
  await page.getByRole('button', { name: '005' }).click();
  await expect(page).toHaveURL(/#foundation-005$/);
  await expect(page.locator('#release a').first()).toHaveAttribute('href', /#run-locally$/);
  await page.goto('/#reply-test');
  const disclosure = page.locator('#reply-test details');
  await expect(disclosure).toHaveCSS('border-bottom-width', '0px');
  await expect(disclosure.locator('summary')).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await disclosure.locator('summary').click();
  await expect(disclosure).toHaveJSProperty('open', true);
});

test('without JavaScript all switchable views can be read sequentially', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false });
  await page.goto('/');
  await expect(page.locator('.experiment:visible')).toHaveCount(5);
  await expect(page.locator('.inventory figure:visible')).toHaveCount(3);
  await page.goto('/deep-dive/#run-003');
  await expect(page.locator('.experiment:visible')).toHaveCount(5);
  await page.close();
});
