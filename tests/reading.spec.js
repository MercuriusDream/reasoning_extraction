import { test, expect } from '@playwright/test';

test.use({ reducedMotion: 'no-preference' });

for (const width of [320, 768, 1440]) {
  test(`the alias stays centered through 60 translations, a pause, strike and insertion at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await inspectSequence(page);
  });
}

async function inspectSequence(page) {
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
    const marker = document.querySelector('.alias');
    const animations = el.parentElement.getAnimations({ subtree: true });
    const heading = document.querySelector('h1');
    const box = selector => heading.querySelector(selector).getBoundingClientRect();
    const opacity = node => Number(getComputedStyle(node).opacity);
    const timing = node => node.getAnimations()[0].effect.getComputedTiming();
    const languages = {}, scales = [], intervals = [];
    const { delay, duration, endTime } = timing(heading);
    const strike = timing(heading.querySelector('.strike'));
    const insert = timing(heading.querySelector('em'));
    let articleChanged = false, centerError = 0;
    const seek = time => {
      for (const animation of animations) animation.currentTime = time;
      const label = marker.getBoundingClientRect();
      centerError = Math.max(centerError, Math.abs(label.left + label.width / 2 - innerWidth / 2));
      articleChanged ||= document.documentElement.lang !== 'en' ||
        getComputedStyle(document.querySelector('.release-actions')).direction !== 'ltr' ||
        heading.textContent !== 'Your Thoughts in AI' || document.documentElement.scrollWidth > innerWidth;
    };
    const frame = time => {
      seek(time);
      return { title: opacity(heading), word: opacity(heading.querySelector('em')),
        color: getComputedStyle(heading.querySelector('.original')).color,
        stroke: box('.strike').width / box('.original').width,
        left: box('.original').right, right: box('.ending').left };
    };
    const first = frame(0);
    for (const line of el.children) {
      const stop = timing(line);
      intervals.push(stop.duration);
      seek(stop.delay + stop.duration / 2);
      if (opacity(line) !== 1 || opacity(heading) !== 0 || line.children.length) continue;
      languages[line.lang] = getComputedStyle(line).direction;
      const rect = line.getBoundingClientRect();
      centerError = Math.max(centerError, Math.abs(rect.left + rect.width / 2 - innerWidth / 2));
      scales.push(rect.height / heading.getBoundingClientRect().height);
    }
    const returned = frame(endTime + 1), paused = frame(strike.delay - 1);
    const drawing = frame(strike.delay + strike.duration / 2);
    const crossed = frame(insert.delay - 1);
    const part = frame(insert.delay + insert.duration / 2), final = frame(insert.endTime - 1);
    for (const animation of animations) animation.play();
    return { languages, scales, intervals, articleChanged, centerError, delay, duration, pause: strike.delay - endTime,
      first, returned, paused, drawing, crossed, part, final };
  });
  expect(sequence.centerError).toBeLessThan(1);
  expect(sequence.delay).toBeGreaterThan(400);
  expect(sequence.duration).toBe(2930);
  const tail = sequence.intervals.slice(-6);
  expect(tail.at(-1)).toBeGreaterThan(sequence.intervals[0] * 5);
  expect(tail.slice(1).every((span, i) => span > tail[i])).toBe(true);
  expect(sequence.pause).toBe(1000);
  const { first, returned, paused, drawing, crossed, part, final } = sequence;
  const accent = await title.locator('em').evaluate(node => getComputedStyle(node).color);
  expect(first).toMatchObject({ title: 1, word: 0, stroke: 0, color: accent });
  expect(drawing.color).toBe(accent);
  expect(crossed.color).toBe(accent);
  expect(part.color).not.toBe(accent);
  expect(part.color).not.toBe(final.color);
  expect(final.color).not.toBe(accent);
  expect(first.left).toBeCloseTo(first.right, 1);
  expect(returned).toEqual(first);
  expect(paused).toEqual(first);
  expect(drawing.stroke).toBeGreaterThan(0);
  expect(drawing.stroke).toBeLessThan(1);
  expect(crossed.stroke).toBeCloseTo(1);
  expect(crossed.word).toBe(0);
  expect(part.word).toBeGreaterThan(0);
  expect(part.word).toBeLessThan(1);
  expect(final.word).toBeCloseTo(1);
  expect(first.left).toBeGreaterThan(part.left);
  expect(part.left).toBeGreaterThan(final.left);
  for (const frame of [part, final]) expect(first.left - frame.left).toBeCloseTo(frame.right - first.right, 1);
  expect(Math.min(...sequence.scales)).toBeGreaterThan(.35);
  expect(Math.max(...sequence.scales)).toBeCloseTo(1, 1);
  expect(sequence.articleChanged).toBe(false);
  expect(Object.keys(sequence.languages)).toHaveLength(60);
  for (const lang of ['ar','fa','he','ur']) expect(sequence.languages[lang]).toBe('rtl');
  expect(Object.values(sequence.languages)).toContain('ltr');
  await expect(reel).toHaveCount(0);
  const ending = await title.locator('.ending').boundingBox();
  expect(ending.x).toBeCloseTo(final.right, 1);
  await expect(title).toHaveCSS('opacity', '1');
  const resting = await page.locator('.alias summary').boundingBox();
  expect(resting.x + resting.width / 2).toBeCloseTo(page.viewportSize().width / 2, 0);
  await expect(title.locator('em')).toHaveCSS('font-style', 'normal');
  expect(await title.textContent()).toBe('Your Thoughts in AI');
  expect(await page.locator('.release-actions').boundingBox()).toEqual(before);
}

async function freezeIntro(page, time) {
  await page.addInitScript(time => {
    const observer = new MutationObserver(() => {
      if (!document.querySelector('.reel')) return;
      observer.disconnect();
      for (const animation of document.querySelector('.headline').getAnimations({ subtree: true })) {
        animation.pause();
        animation.currentTime = time;
      }
    });
    observer.observe(document, { childList: true, subtree: true });
  }, time);
}

test('the page fades in as English returns and is fully visible before the edit', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await freezeIntro(page, 0);
  await page.goto('/');
  await expect(page.locator('.reel')).toHaveCount(1);
  const frames = await page.evaluate(() => {
    const nodes = ['.alias', '.top', '.release-actions', '.invitation', '#ask'].map(s => document.querySelector(s));
    const animations = nodes.map(node => node.getAnimations()[0]);
    const english = document.querySelector('h1').getAnimations()[0].effect.getComputedTiming().endTime;
    const strike = document.querySelector('.strike').getAnimations()[0].effect.getTiming().delay;
    return [0, english - 1200, english, strike - 1].map(time => {
      for (const animation of animations) {
        animation.pause();
        animation.currentTime = time;
      }
      return nodes.map(node => Number(getComputedStyle(node).opacity));
    });
  });
  expect(frames[0]).toEqual([0, 0, 0, 0, 0]);
  expect(frames[1]).toEqual(frames[0]);
  expect(frames[2].every(alpha => alpha > 0 && alpha < 1)).toBe(true);
  expect(frames[2]).toEqual([...frames[2]].sort((a, b) => b - a));
  expect(frames[3]).toEqual([1, 1, 1, 1, 1]);
});

for (const intent of ['scroll', 'keyboard']) {
  test(`${intent} reveals the page without waiting for the languages`, async ({ page }) => {
    await freezeIntro(page, 0);
    await page.goto('/');
    await expect(page.locator('.top')).toHaveCSS('opacity', '0');
    if (intent === 'scroll') await page.evaluate(() => scrollBy(0, 100));
    else await page.keyboard.press('Tab');
    for (const selector of ['.top', '.alias', '.release-actions', '#ask']) {
      await expect(page.locator(selector)).toHaveCSS('opacity', '1', { timeout: 1000 });
    }
    await expect(page.locator('.reel')).toHaveCount(1);
  });
}

test('a click on the title or empty space does not cut the opening short', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await freezeIntro(page, 500);
  await page.goto('/');
  const reel = page.locator('.reel');
  const progress = () => page.locator('h1').evaluate(el => el.getAnimations()[0].currentTime);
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
  for (const fold of await page.locator('.research-fold > summary').all()) await fold.click();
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

test('wide data surfaces grow out of the prose without moving their captions', async ({ page }) => {
  await page.setViewportSize({width:1440,height:900});
  for (const [path,selectors] of [
    ['/', ['#selection', '#stage-time', '#reply-test figure', '.panel', '#tradeoff', '.overview6']],
    ['/paper/', ['#glance','#sensitivity','#fig-8','#sizes']],
    ['/deep-dive/', ['.panel','#tradeoff']]
  ]) {
    await page.goto(path+'#main');
    await page.evaluate(async()=>{
      await document.fonts.ready;
      document.querySelectorAll('.research-fold').forEach(n=>n.open=true);
    });
    for(const selector of selectors) {
      const steps=await page.locator(selector).evaluate(async node=>{
        const result=[];
        for(const y of [1,.9,.24]){
          scrollBy(0,node.getBoundingClientRect().top-innerHeight*y);
          for(let i=0;i<4;i++) await new Promise(requestAnimationFrame);
          const r=node.getBoundingClientRect();
          result.push([r.width,r.left+r.width/2,node.querySelector('figcaption').offsetWidth]);
        }
        return result;
      });
      expect(steps[0][0],selector).toBeCloseTo(672,0);
      expect(steps[1][0],selector).toBeGreaterThan(steps[0][0]);
      expect(steps[2][0],selector).toBeGreaterThan(steps[1][0]);
      expect(steps[2][0],selector).toBeCloseTo(selector==='#selection'||selector==='#reply-test figure'?1123:928,0);
      for(const [,middle,caption] of steps){
        expect(middle,selector).toBeCloseTo(720,0);
        expect(caption,selector).toBe(672);
      }
    }
    await page.emulateMedia({reducedMotion:'reduce'});
    await expect(page.locator(selectors[0])).toHaveCSS('animation-name','none');
    await page.emulateMedia({reducedMotion:'no-preference'});
  }
});

test('numbered references preview on hover or focus and link back to the text', async ({ page }) => {
  await page.goto('/');
  const source = 'https://institute.anthropic.com/your-thoughts-on-ai/';
  await expect(page.locator('.credit a[href*="github.com"]')).toHaveAttribute('href', 'https://github.com/MercuriusDream/reasoning_extraction');
  await expect(page.locator('footer a[href*="github.com"]')).toHaveCount(0);
  await expect(page.locator('#ref-1 div a')).toHaveAttribute('href', source);
  const mark = page.locator('#cite-1');
  await mark.hover();
  await expect(page.locator('#pop a')).toHaveAttribute('href', source);
  await page.keyboard.press('Escape');
  await expect(page.locator('#pop')).toBeHidden();
  await mark.focus();
  await expect(page.locator('#pop')).toBeVisible();
  for (const fold of await page.locator('.research-fold > summary').all()) await fold.click();
  for (let n = 1; n <= 10; n++) {
    await page.locator(`#cite-${n}`).click();
    await expect(page.locator(`#ref-${n}:target`)).toBeInViewport();
    await page.locator(`#ref-${n} .n`).click();
    await expect(page.locator(`#cite-${n}:target`)).toBeInViewport();
  }
});

test.describe('touch', () => {
  test.use({ hasTouch: true, isMobile: true });
  test('tapping the centered alias opens the note without interrupting the languages', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await freezeIntro(page, 3360);
    await page.goto('/');
    await expect(page.locator('.reel')).toHaveCount(1);
    await page.locator('.alias summary').tap();
    await expect(page.locator('.reel')).toHaveCount(1);
    await expect(page.locator('#alias-note')).toBeInViewport({ ratio: 1 });
  });
  test('the parenthetical opens Anthropic’s distillation article on touch', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const article = 'https://www.anthropic.com/news/detecting-and-preventing-distillation-attacks';
    await page.route(article, route => route.fulfill({ contentType: 'text/html', body: '<title>Anthropic</title>' }));
    await page.goto('/');
    await page.locator('.alias summary').tap();
    await page.locator('#alias-note a').tap();
    await expect(page).toHaveURL(article);
  });
  test('a tap opens the alias without leaving the page, and a tap away closes it', async ({page})=>{
    await page.setViewportSize({width:320,height:730});
    await page.goto('/');
    await page.locator('.alias summary').evaluate(node => node.scrollIntoView({ block: 'start' }));
    await page.locator('.alias summary').tap();
    await expect(page.locator('#alias-note')).toBeInViewport({ratio:1});
    await page.touchscreen.tap(10, 350);
    await expect(page.locator('#alias-note')).toBeHidden();
    await expect(page).toHaveURL('/');
  });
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
