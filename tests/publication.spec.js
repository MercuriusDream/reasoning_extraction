import { test, expect } from '@playwright/test';

test.use({ reducedMotion: 'reduce', javaScriptEnabled: false });

test('publication downloads, citations and the social preview work without JavaScript', async ({ page, request }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Publication' });
  await expect(nav.getByRole('link')).toHaveCount(3);
  for (const url of ['/report.pdf', '/supplement.pdf', '/references.bib']) {
    await expect(nav.locator(`a[href="${url}"]`)).toBeVisible();
    const response = await request.get(url);
    expect(response.ok()).toBe(true);
    if (url.endsWith('.pdf')) {
      expect(response.headers()['content-type']).toContain('application/pdf');
      const bytes = await response.body();
      expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
      expect(bytes.includes('/StructTreeRoot')).toBe(true);
    } else {
      const bib = await response.text();
      expect(bib.match(/^@/gm)).toHaveLength(13);
      expect(bib).toContain('handa2026thoughtsonai');
    }
  }
  await expect(page.locator('.refs > li')).toHaveCount(10);
  await expect(page.locator('#ref-6 a[href$=".pdf"]')).toHaveAttribute('href',
    'https://institute.anthropic.com/your-thoughts-on-ai/analysis/what-half-a-million-people-want-from-ai.pdf');
  const source = await page.locator('[property="og:image"]').getAttribute('content');
  await expect(page.locator('[name="twitter:image"]')).toHaveAttribute('content', source);
  const img = await request.get(new URL(source).pathname + new URL(source).search);
  expect(img.headers()['content-type']).toContain('image/png');
  const png = await img.body();
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([2400, 1260]);
});

test('all new measures and development marks correspond to their aggregate records', async ({ page, request }) => {
  await page.goto('/');
  const d = await (await request.get('/training.json')).json();
  const measures = {
    exposure: Object.values(d.language.runs).map(r => r.targets),
    holdout: Object.values(d.language.runs).map(r => r.test_nats_per_target),
    'stage-time': Object.values(d.foundation_005.stages).map(r => r.seconds),
    matching: Object.values(d.matching.correct),
    wording: Object.values(d.literal.successes).flatMap(r => [r.ordinary, r.reworded]),
    swap: Object.values(d.blind.released).map(r => r.reworded),
  };
  for (const [key, values] of Object.entries(measures)) {
    const rows = page.locator(`#${key} li`);
    await expect(rows).toHaveCount(values.length);
    expect(await rows.locator('rect').evaluateAll(nodes => nodes.map(n => Number(n.getAttribute('width'))))).toEqual(values);
    await expect(page.locator(`#${key} figcaption`)).toBeVisible();
  }
  for (const [branch, run] of Object.entries(d.development.runs)) {
    const group = page.locator(`.development g.${branch}`);
    await expect(group.locator('circle')).toHaveCount(run.points.length);
    await expect(group.locator('circle.excluded')).toHaveCount(run.points.filter(p => !p.eligible).length);
    const selected = run.points.find(p => p.step === run.selected);
    await expect(group.locator('circle.winner title')).toContainText(`update ${run.selected.toLocaleString('en-US')} · ${selected.correct}/2,048`);
  }
  await expect(page.locator('#blind-test')).toContainText(`${d.blind.control_correct_pairs.word_overlap} of 768 pairs`);
});

for (const width of [320, 390, 768, 1440]) {
  test(`essay footer wraps from the left with full-size controls at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const footer = page.locator('footer');
    await expect(footer).toHaveCSS('display', 'flex');
    await expect(footer).toHaveCSS('font-size', '17px');
    await expect(footer).toHaveCSS('padding-bottom', '24px');
    const chips = await footer.locator('.chip').evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().toJSON()));
    for (const [i, rect] of chips.entries()) {
      expect(rect.height).toBeGreaterThanOrEqual(44);
      expect(rect.x).toBeCloseTo(i && rect.y === chips[i - 1].y ? chips[i - 1].right : chips[0].x, 1);
    }
  });
}
