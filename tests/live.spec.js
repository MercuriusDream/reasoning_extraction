import { test, expect } from '@playwright/test';

const origin = 'https://extraction.mercuriusdream.com';
const cover = path => `${path}${['/', '/playground/'].includes(path) ? 'social-05.png' : 'social-04.png'}`;
const publications = [
  ['/', '/report.pdf'],
  ['/deep-dive/', '/deep-dive.pdf'],
  ['/paper/', '/paper.pdf'],
  ['/model-card/', '/model-card.pdf'],
  ['/system-card/', '/system-card.pdf'],
];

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
  await page.waitForURL(url => url.origin === origin, { timeout: 15000 });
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

const referenceList = page => page.locator('.refs > li').evaluateAll(items => items.map(item => ({
  text: item.textContent.replace(/\s+/g, ' ').trim(),
  links: Array.from(item.querySelectorAll('a[href]'), link => link.href),
})));

for (const [path, pdf] of publications) {
  test(`live publication ${path} has its own metadata and links back to the essay`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const url = origin + path;
    const response = await page.goto(url);
    expect(response.status()).toBe(200);
    await expect(page).toHaveURL(url);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', url);
    await expect(page.locator('[property="og:url"]')).toHaveAttribute('content', url);
    await expect(page.locator('[name="citation_pdf_url"]')).toHaveAttribute('content', origin + pdf);
    for (const selector of ['[property="og:image"]', '[name="twitter:image"]']) {
      await expect(page.locator(selector)).toHaveAttribute('content', origin + cover(path));
    }
    await expect(page.locator('blockquote, q, iframe, textarea, [data-transcript], [data-excerpt]')).toHaveCount(0);
    const refs = page.locator('.refs > li');
    await expect(refs).toHaveCount(path === '/paper/' ? 16 : 10);
    expect(await refs.locator('a[href*="#cite-"]').evaluateAll(links => links.map(a => a.href)))
      .toEqual(Array.from({ length: 10 }, (_, i) => `${origin}/#cite-${i + 1}`));
    if (path !== '/') {
      const references = await referenceList(page);
      await refs.locator('a[href="/#cite-1"]').click();
      await expect(page).toHaveURL(`${origin}/#cite-1`);
      await expect(page.locator('#cite-1')).toBeInViewport();
      expect(await referenceList(page)).toEqual(references.slice(0,10));
    }
    expect(errors).toEqual([]);
  });
}

test('live playground shows the model and checkpoint separately', async ({ page }) => {
  await page.goto(`${origin}/playground/`);
  await expect(page.locator('.welcome p').first()).toContainText('Interview reasoning_extraction');
  await expect(page.locator('.model-spec strong')).toHaveText('reasoning_extraction');
  await expect(page.locator('.model-spec')).toContainText('Checkpoint: Foundation-005 · base');
  await expect(page.locator('[property="og:image"]')).toHaveAttribute('content', origin + cover('/playground/'));
  await page.locator('.top > a').click();
  await expect(page).toHaveURL(origin + '/');
  await expect(page.locator('.reel')).toHaveCount(0);
});

test('live assets and machine-readable evidence support cross-origin fetches', async ({ page }) => {
  await page.goto('https://mercuriusdream.com/');
  const paths = [
    ...publications.flatMap(([path, pdf]) => [path, cover(path), pdf]),
    '/playground/', cover('/playground/'), '/social-04.png', '/og.png',
    '/styles.css', '/site.js', '/veil.js', '/llms.txt', '/compute.json', '/corpus.json', '/losses.json',
    '/paper.md', '/precision.json', '/comparisons.json', '/training.json', '/stages.json', '/foundation.pdf', '/foundation.md', '/system-card.md', '/huggingface.svg', '/supplement.pdf', '/references.bib',
  ];
  const fetched = await page.evaluate(({ origin, paths }) => Promise.all(paths.map(async path => {
    const response = await fetch(origin + path);
    const body = await response.arrayBuffer();
    const result = { path, status: response.status, type: response.type, bytes: body.byteLength };
    if (path.endsWith('.png')) {
      const image = await createImageBitmap(new Blob([body], { type: 'image/png' }));
      result.dimensions = [image.width, image.height];
      image.close();
    }
    if (path.endsWith('.pdf')) result.signature = new TextDecoder().decode(body.slice(0, 5));
    if (path.endsWith('.bib')) result.entries = new TextDecoder().decode(body).match(/^@/gm)?.length;
    return result;
  })), { origin, paths });
  for (const result of fetched) {
    expect(result.status, result.path).toBe(200);
    expect(result.type, result.path).toBe('cors');
    expect(result.bytes, result.path).toBeGreaterThan(100);
    if (result.path.endsWith('.png')) expect(result.dimensions, result.path).toEqual([2400, 1260]);
    if (result.path.endsWith('.pdf')) expect(result.signature, result.path).toBe('%PDF-');
    if (result.path.endsWith('.bib')) expect(result.entries, result.path).toBe(23);
  }
});
