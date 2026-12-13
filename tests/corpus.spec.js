import { test, expect } from '@playwright/test';

const title = 'Your Thoughts in AI';
const weights = 'https://huggingface.co/MercuriusDream/reasoning_extraction';
const source = 'https://institute.anthropic.com/your-thoughts-on-ai/download/';

async function expectHeader(page) {
  const heading = page.getByRole('heading', { level: 1 });
  await expect(heading).toHaveAccessibleName(title);
  await expect(heading).toHaveText(title); // Decorative wordplay must not leak into copied text.
  await expect(heading.locator('em')).toHaveCSS('font-style', 'normal');
  await expect(page.locator('header a')).toHaveCount(6);
  await expect(page.locator('.editions [aria-current="page"]')).toHaveText('Overview');
  await expect(page.locator('.home-link svg')).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('.voices[aria-hidden="true"]')).toHaveCount(2);
  await expect(page.locator('body')).toHaveCSS('background-image', 'none');
  await expect(page.locator('.home-link')).toHaveAccessibleName('Back to 霧雲');
  await expect(page.locator('.opening')).toHaveCount(0);
  const nav = page.locator('.headline + nav.release-actions');
  await expect(nav.getByRole('link')).toHaveText(['Playground', 'Weights']);
  await expect(nav.locator('svg')).toHaveCount(0);
  await expect(nav.locator('a[target="_blank"]:not([rel~="noopener"])')).toHaveCount(0);
  const model = nav.getByRole('link', { name: 'Weights', exact: true });
  await expect(model).toHaveAttribute('href', 'https://huggingface.co/MercuriusDream/reasoning-extraction-gguf');
  await expect(model.locator('img')).toHaveAttribute('alt', '');
  expect(await model.locator('img').evaluate(el => el.naturalWidth)).toBeGreaterThan(0);
  await expect(model.locator('img')).toHaveCSS('opacity', '0.85');
  await expect(nav.locator('.ask-link')).toHaveAttribute('href', '/playground/');
  await expect(page.locator('.about-ask a').first()).toHaveAttribute('href', source);
  await expect(page.locator('.home-link')).toHaveAttribute('href', 'https://mercuriusdream.com/');
}

test('accessible heading, metadata and project links describe the corpus project', async ({ page }) => {
  await page.goto('/');
  await expectHeader(page);
  await expect(page).toHaveTitle(/Your Thoughts in AI/);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', /Your Thoughts in AI/);
  await expect(page.locator('link[rel="alternate"][type="text/plain"]')).toHaveAttribute('href', '/llms.txt');
  const summary = await (await page.request.get('/llms.txt')).text();
  for (const [name, url] of [
    ['technical mechanisms', 'https://github.com/MercuriusDream/reasoning_extraction/tree/main/docs/mechanisms'],
    ['BF16 and 3/4/6/8-bit MLX weights', 'https://huggingface.co/MercuriusDream/reasoning-extraction-mlx'],
  ]) {
    const link = page.locator('#weights').getByRole('link', { name, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', url);
    expect(summary).toContain(`](${url})`);
  }
  for (const fact of [title, '187,098', '82 languages', '32,768', '471,076', '39,845,888', source, weights]) {
    expect(summary).toContain(fact);
  }
});

test('filled buttons keep their size and the Hugging Face mark is visible before interaction', async ({ page }) => {
  await page.goto('/');
  const model = page.locator('.weights-link');
  const data = page.locator('.ask-link');
  await expect(page.locator('.release-actions')).toHaveCSS('opacity', '1', { timeout: 6500 });
  const before = await data.boundingBox();
  const weightBox = await model.boundingBox();
  expect([before.width, before.height]).toEqual([weightBox.width, weightBox.height]);
  for (const link of [model, data]) {
    await expect(link).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(44);
  }
  await expect(model.locator('img')).toBeInViewport({ ratio: .4 });
  await model.hover();
  await expect(model.locator('img')).toHaveCSS('opacity', '1');
  const ink = await data.evaluate(el => getComputedStyle(el).color);
  await data.hover();
  await expect(data).toHaveCSS('color', ink);
  await expect(data).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(model.locator('img')).toHaveCSS('opacity', '0.85');
  expect(await data.boundingBox()).toEqual(before);
});

test('the page presents aggregate facts without loading interviews or a benchmark application', async ({ page, baseURL }) => {
  const requests = [];
  page.on('request', request => requests.push(request.url()));
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const main = page.getByRole('main');
  await expect(main.locator('blockquote, q, [data-transcript], [data-excerpt], iframe, textarea')).toHaveCount(0);
  await expect(main.locator('#at-a-glance')).not.toBeVisible();
  await expect(main.locator('.score-table, .chart, .pareto-chart, .task-panel, .metric-tabs, .benchmark-card, [role="tablist"]')).toHaveCount(0);
  await expect(main.getByRole('table')).toHaveCount(0);
  const visible = await main.innerText();
  expect(visible).not.toMatch(/sealed blind results|paired exact|participant loss|Pareto frontier|I excluded interviews|I paired each question/i);
  await expect(main.locator('#weights h2')).toHaveAccessibleName('Weights');
  await expect(main.locator('#weights .draft')).toHaveText('to be released');
  await expect(page.locator('footer .chip')).toHaveText(['@mercuriusdream', '萌ICP备20260535号', '🍥']);
  await expect(page.locator('footer .egg')).toHaveAttribute('href', 'https://mizukiakiyama.com');
  const raw = await main.textContent();
  await expect(main.locator('details#evaluation')).toHaveJSProperty('open', false);
  await expect(main.locator('details#evaluation a[href$="/evaluation.json"]')).toHaveAttribute('href', `${weights}/blob/main/evaluation.json`);
  expect(raw).not.toMatch(/(?:participant|interviewer|respondent)(?:\s+#?\d+)?\s*:|[“"][^”"\n]{80,}[”"]/i);
  for (const url of requests) {
    expect(new URL(url).origin).toBe(new URL(baseURL).origin);
    expect(new URL(url).pathname).toMatch(/^\/(?:styles\.css|(?:site|veil)\.js|fonts\/[\w-]+\.woff2|(?:favicon|huggingface)\.svg)?$/);
  }
});

test('the study, public release and independent essay have distinct links and context', async ({ page }) => {
  await page.goto('/#interviews');
  const study = page.locator('#interviews');
  await expect(study).toContainText('490,074');
  await expect(study.getByRole('link', { name: 'Your thoughts on AI' })).toHaveAttribute('href', 'https://institute.anthropic.com/your-thoughts-on-ai/');
  await expect(study.getByRole('link', { name: '187,098 interviews' })).toHaveAttribute('href', source);
  const context = page.locator('#extraction');
  await expect(context.getByRole('link', { name: 'Machines of Loving Export Controls' })).toHaveAttribute('href', 'https://mercuriusdream.com/loving-controls/');
  await expect(context.getByRole('link', { name: /distillation attacks/ })).toHaveAttribute('href', 'https://www.anthropic.com/news/detecting-and-preventing-distillation-attacks');
});

test('the scale and reply figures state only the recorded aggregate values', async ({ page, request }) => {
  await page.goto('/');
  const record = await (await request.get('/corpus.json')).json();
  const rows = page.locator('.corpus-scale .corpus-row');
  await expect(rows).toHaveCount(3);
  for (const [i, value] of [record.release.interviews, record.original.interviews,
    record.foundation_005_language.interviews].entries()) {
    await expect(rows.nth(i).locator('strong')).toHaveText(value.toLocaleString('en-US'));
  }
  await expect(page.locator('.corpus-scale figcaption')).toContainText('471,076');
  await expect(page.locator('.corpus-scale figcaption')).toContainText('39,845,888');
  for (const count of Object.values(record.languages.top).slice(0, 3)) {
    await expect(page.locator('#subset')).toContainText(count.toLocaleString('en-US'));
  }
  const counts = [...Object.values(record.languages.top), record.languages.other_codes_total];
  await expect(page.locator('#languages li span:last-child')).toHaveText(counts.map(n => n.toLocaleString('en-US')));
  expect(await page.locator('#languages rect').evaluateAll(nodes => nodes.map(el => el.width.baseVal.value))).toEqual(counts);
  expect(counts.reduce((a, b) => a + b)).toEqual(record.release.interviews);
  const losses = Object.entries(record.reply_test.nats_per_reply_token);
  await expect(page.locator('#reply-test text')).toHaveText(losses.map(([, value]) => value.toFixed(3)));
  await expect(page.locator('#reply-test')).toContainText('143,773');
  await expect(page.locator('#reply-test')).toContainText('256 held-out English interviews');
  await page.locator('#training-notes > summary').click();
  const source = page.locator('#reply-test details');
  await expect(source).toHaveJSProperty('open', false);
  await source.locator('summary').press('Enter');
  await expect(source.locator('a[href="/corpus.json"]')).toBeVisible();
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

for (const width of [320, 390, 512, 513, 768, 1025, 1440, 1920]) {
  test(`heading, navigation and expanded reading column fit ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    // Measure the final layout independently of each figure’s scroll timeline.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    await expectHeader(page);
    await expect(page.locator('h1')).toBeInViewport();
    const dimensions = await page.evaluate(() => {
      const closed = document.documentElement.scrollWidth;
      document.querySelectorAll('details').forEach(element => { element.open = true; });
      const elements = [...document.querySelectorAll('h1, header a, .release-actions a, main p, figure, figcaption, summary, footer a')];
      const links = [...document.querySelectorAll('.release-actions a')].map(el => el.getBoundingClientRect());
      const centers = [...document.querySelectorAll('h1, section > p, .corpus-scale, .notes, .refs')].map(el => {
        const rect = el.getBoundingClientRect();
        return (rect.left + rect.right) / 2;
      });
      const [opening, closing] = [...document.querySelectorAll('.voices')].map(el => el.getBoundingClientRect());
      const title = document.querySelector('h1');
      return {
        centers: [...centers, (links[0].left + links[1].right) / 2],
        centered: getComputedStyle(title).textAlign === 'center',
        clear: opening.bottom <= title.getBoundingClientRect().top && closing.top >= links[0].bottom,
        edge: document.querySelector('.corpus-scale').getBoundingClientRect().left,
        width: Math.max(closed, document.documentElement.scrollWidth, document.body.scrollWidth),
        clipped: elements.filter(el => {
          const rect = el.getBoundingClientRect();
          return rect.left < -1 || rect.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 1;
        }).map(el => el.textContent.trim()),
        overlapping: links.some((a, i) => links.slice(i + 1).some(b =>
          Math.min(a.right, b.right) > Math.max(a.left, b.left) && Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top))),
      };
    });
    const edge = width <= 640 ? 16 : Math.max(0, (width - 1600) / 2) + Math.min(width * .11, 192);
    expect(dimensions.edge).toBeCloseTo(edge, 1);
    expect(dimensions.centered).toBe(true);
    expect(dimensions.clear).toBe(true);
    for (const x of dimensions.centers) expect(x).toBeCloseTo(width / 2, 1);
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

  test('four static curves show validation by update and separate test losses', async ({ page, request }) => {
    await page.goto('/#losses');
    const plots = page.locator('#losses figure');
    await expect(plots).toHaveCount(4);
    await expect(page.locator('#losses a')).toHaveAttribute('href', '#ref-4');
    await expect(page.locator('#ref-4 div a')).toHaveAttribute('href', '/losses.json');
    const { charts } = await (await request.get('/losses.json')).json();
    expect(charts.map(c => c.id)).toEqual(['pretrain', 'mid', 'sft', 'dpo']);
    expect(charts.map(c => c.points.length)).toEqual([20, 12, 12, 6]);
    for (const [i, chart] of charts.entries()) {
      const figure = plots.nth(i);
      const graph = figure.getByRole('img');
      await expect(graph).toBeVisible();
      await expect(graph).toHaveAccessibleName(/validation .* reaches its minimum/);
      await expect(figure.locator('h3')).toHaveText(`${chart.title} ${chart.metric}`);
      const values = chart.points.map(([, value]) => value);
      const best = values.indexOf(Math.min(...values));
      expect(chart.selected_step).toBe(chart.points[best][0]);
      const points = graph.locator('circle.point');
      await expect(points).toHaveCount(chart.points.length);
      for (const attr of ['cx', 'cy']) {
        await expect(graph.locator('circle.winner')).toHaveAttribute(attr, await points.nth(best).getAttribute(attr));
      }
      await expect(figure.locator('figcaption span')).toHaveText([
        `Step ${chart.selected_step.toLocaleString('en-US')}`, `Validation ${values[best].toFixed(3)}`, `Test ${chart.test.toFixed(3)}`]);
      await expect(figure.locator('figcaption p')).toBeVisible();
    }
  });

  test('secondary material is keyboard-readable using native disclosures', async ({ page }) => {
    await page.goto('/');
    for (const id of ['training-notes', 'testing-notes']) await page.locator(`#${id} > summary`).press('Space');
    const summaries = page.locator('main details > summary');
    expect(await summaries.count()).toBeGreaterThan(0);
    for (const summary of await summaries.all()) {
      const details = summary.locator('..');
      const parent = details.locator('xpath=ancestor::details/summary');
      if (await parent.count()) await parent.press('Enter');
      await expect(details).toHaveJSProperty('open', false);
      await summary.press('Enter');
      await expect(details).toHaveJSProperty('open', true);
      await expect(summary).toBeFocused();
      await summary.press('Space');
      await expect(details).toHaveJSProperty('open', false);
    }
  });
});
