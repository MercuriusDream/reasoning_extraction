import { test, expect } from '@playwright/test';

test.use({ reducedMotion: 'no-preference' });

for (const [set, width, rtl] of [[0, 320, 'ar'], [1, 768, 'he'], [2, 1440, 'fa']]) {
  test(`title set ${set + 1} stays full-size and leaves English content in place at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.addInitScript(set => {
      Math.random = () => (set + .5) / 3;
    }, set);
    await inspectSequence(page, rtl);
  });
}

async function inspectSequence(page, rtl) {
  // Freeze before the first paint to inspect every stop and transition.
  await freezeIntro(page, 0);
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const reel = page.locator('.reel');
  await expect(reel).toHaveAttribute('aria-hidden', 'true');
  const title = page.getByRole('heading', { level: 1 });
  await expect(title).toHaveAccessibleName('Your Thoughts in AI');
  expect(await title.textContent()).toBe('Your Thoughts in AI');
  const before = await page.locator('.release-actions').boundingBox();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('main')).toHaveCSS('direction', 'ltr');
  const sequence = await reel.evaluate(el => {
    const marker = el.querySelector('.reel-marker');
    const animations = el.parentElement.getAnimations({ subtree: true });
    const travel = marker.getAnimations()[0].effect;
    const duration = travel.getTiming().duration;
    const times = travel.getKeyframes().map(frame => frame.computedOffset * duration);
    const center = node => {
      const rect = node.getBoundingClientRect();
      return rect.left + rect.width / 2;
    };
    const languages = {};
    const holds = [];
    const titleHeight = document.querySelector('h1').getBoundingClientRect().height;
    const scales = [];
    const positions = new Set();
    let articleChanged = false;
    let maxError = 0;
    let centerError = 0;
    for (const [i, line] of el.querySelectorAll('.reel-line').entries()) {
      const [start, end, next] = times.slice(i * 2, i * 2 + 3);
      holds.push(end - start);
      for (const t of [(start + end) / 2, end + (next - end) / 3, end + (next - end) * 2 / 3]) {
        for (const animation of animations) animation.currentTime = t;
        positions.add(Math.round(center(marker)));
        if (t < end && getComputedStyle(line).opacity === '1') {
          languages[line.lang] = getComputedStyle(line).direction;
          centerError = Math.max(centerError, Math.abs(center(line) - center(el)));
          scales.push(line.getBoundingClientRect().height / titleHeight);
          maxError = Math.max(maxError, Math.abs(center(marker) - center(line.querySelector('em'))));
        }
        articleChanged ||= document.documentElement.lang !== 'en' ||
          getComputedStyle(document.querySelector('.release-actions')).direction !== 'ltr' ||
          document.querySelector('h1').textContent !== 'Your Thoughts in AI' ||
          document.documentElement.scrollWidth > innerWidth;
      }
    }
    for (const animation of animations) animation.play();
    return { languages, holds, scales, articleChanged, maxError, centerError, positions: positions.size, duration };
  });
  expect(sequence.centerError).toBeLessThan(1);
  expect(sequence.duration).toBeLessThan(2500);
  expect(Math.min(...sequence.holds)).toBeGreaterThanOrEqual(190);
  expect(Math.min(...sequence.scales)).toBeGreaterThan(.55);
  expect(Math.max(...sequence.scales)).toBeCloseTo(1, 1);
  expect(sequence.articleChanged).toBe(false);
  expect(Object.keys(sequence.languages)).toHaveLength(6);
  expect(sequence.languages[rtl]).toBe('rtl');
  expect(Object.values(sequence.languages)).toContain('ltr');
  expect(sequence.maxError).toBeLessThan(1);
  expect(sequence.positions).toBeGreaterThan(6); // It travels through intermediate positions, not just the stops.
  await expect(reel).toHaveCount(0);
  await expect(title).toHaveCSS('opacity', '1');
  await expect(title.locator('em')).toHaveCSS('font-style', 'normal');
  expect(await title.textContent()).toBe('Your Thoughts in AI');
  expect(await page.locator('.release-actions').boundingBox()).toEqual(before);
}

async function freezeIntro(page, time) {
  await page.addInitScript(time => {
    const observer = new MutationObserver(() => {
      if (!document.querySelector('.reel-marker')) return;
      observer.disconnect();
      for (const animation of document.querySelector('.headline').getAnimations({ subtree: true })) {
        animation.pause();
        animation.currentTime = time;
      }
    });
    observer.observe(document, { childList: true, subtree: true });
  }, time);
}

test('a click on the title or empty space does not cut the opening short', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await freezeIntro(page, 500);
  await page.goto('/');
  const reel = page.locator('.reel');
  const marker = page.locator('.reel-marker');
  await expect(marker).toHaveCount(1);
  const progress = () => marker.evaluate(el => el.getAnimations()[0].currentTime);
  const box = await page.locator('h1').boundingBox();
  await page.mouse.click(box.x + 6, box.y + 6);
  await page.mouse.click(370, 760);
  await page.keyboard.press('Shift');
  await expect(reel).toHaveCount(1);
  expect(await progress()).toBe(500);
  await expect(page.locator('h1')).toHaveAccessibleName('Your Thoughts in AI');
  // Following a citation is navigation, so the temporary layer must go.
  await page.locator('#cite-1').click();
  await expect(reel).toHaveCount(0);
  await expect(page.locator('h1')).toHaveCSS('opacity', '1');
});

test('reduced motion takes effect mid-intro and direct links skip it', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.reel')).toHaveCount(1);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.reel')).toHaveCount(0, { timeout: 1000 });
  await expect(page.locator('h1')).toHaveCSS('opacity', '1');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/?direct#losses');
  await expect(page.locator('#losses-title')).toBeInViewport();
  await expect(page.locator('.reel')).toHaveCount(0);
});

test('scrolling leaves the intro running, expands each plot and edits the weights heading', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const position = (el, fraction) => el.evaluate(async (node, y) => {
    scrollBy(0, node.getBoundingClientRect().top - innerHeight * y);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return node.getBoundingClientRect().width;
  }, fraction);
  for (const plot of await page.locator('.curves figure').all()) {
    const entering = await plot.evaluate(async node => {
      scrollBy(0, node.getBoundingClientRect().top - innerHeight * .98);
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return getComputedStyle(node).transform;
    });
    const full = await plot.evaluate(async node => {
      scrollBy(0, node.getBoundingClientRect().top - innerHeight * .4);
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return getComputedStyle(node).transform;
    });
    const scale = value => value === 'none' ? 1 : Number(value.slice(7).split(',')[0]);
    expect(scale(entering)).toBeLessThan(.98);
    expect(scale(full)).toBeGreaterThan(.995);
    const width = await plot.evaluate(node => node.getBoundingClientRect().width);
    if (await plot.evaluate(node => !!node.closest('#losses'))) {
      expect(width).toBeGreaterThan(400);
      expect(width).toBeLessThan(500);
    } else expect(width).toBeGreaterThan(800);
  }
  await expect(page.locator('.reel')).toHaveCount(0, { timeout: 6000 });
  const heading = page.locator('#weights h2');
  const draft = heading.locator('.draft');
  await position(heading, .9);
  expect((await heading.innerText()).trim()).toBe('Weights to be released');
  await expect(draft).not.toHaveCSS('opacity', '0');
  await position(heading, .68);
  await expect(draft).toHaveCSS('opacity', '0');
  await expect(draft).toBeHidden();
  expect((await heading.innerText()).trim()).toBe('Weights');
  await expect(heading).toHaveAccessibleName('Weights');
});

test('numbered references preview on hover or focus and link back to the text', async ({ page }) => {
  await page.goto('/');
  const source = 'https://institute.anthropic.com/your-thoughts-on-ai/';
  await expect(page.locator('.credit a[href*="github.com"]')).toHaveAttribute('href', 'https://github.com/MercuriusDream/extraction');
  await expect(page.locator('footer a[href*="github.com"]')).toHaveCount(0);
  await expect(page.locator('#ref-1 div a')).toHaveAttribute('href', source);
  const mark = page.locator('#cite-1');
  await mark.hover();
  await expect(page.locator('#pop a')).toHaveAttribute('href', source);
  await page.keyboard.press('Escape');
  await expect(page.locator('#pop')).toBeHidden();
  await mark.focus();
  await expect(page.locator('#pop')).toBeVisible();
  for (let n = 1; n <= 10; n++) {
    await page.locator(`#cite-${n}`).click();
    await expect(page.locator(`#ref-${n}:target`)).toBeInViewport();
    await page.locator(`#ref-${n} .n`).click();
    await expect(page.locator(`#cite-${n}:target`)).toBeInViewport();
  }
});

test.describe('touch', () => {
  test.use({ hasTouch: true, isMobile: true });
  test('the first tap previews the source and the second jumps to it', async ({ page }) => {
    await page.goto('/');
    const mark = page.locator('#cite-1');
    await mark.tap();
    await expect(page.locator('#pop')).toBeInViewport();
    await expect(page).toHaveURL('/');
    await mark.tap();
    await expect(page.locator('#ref-1:target')).toBeInViewport();
    await expect(page.locator('#pop')).toBeHidden();
  });
});
