// Regenerate the social cards with `node scripts/social.mjs`. No server required.
import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const assets = new Set([
  '/og.html', '/index.html', '/losses.json',
  '/fonts/zalando-sans-latin.woff2', '/fonts/zen-kaku-gothic-new-kirigumo.woff2',
]);
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 });
  await page.route('**/*', route => {
    const { pathname } = new URL(route.request().url());
    return assets.has(pathname) ? route.fulfill({ path: root + pathname.slice(1) }) : route.abort();
  });
  for (const card of ['home', 'deep-dive', 'system-card', 'model-card', 'paper', 'playground']) {
    await page.goto(`http://localhost/og.html?card=${card}`);
    await page.locator('body[data-ready]').waitFor();
    const fontsLoaded = await page.evaluate(() => [...document.fonts].every(face =>
      face.status === 'loaded' || (document.body.classList.contains('home') && face.family.includes('Zen Kaku'))));
    if (!fontsLoaded) throw new Error(`${card}: missing local font`);
    const directory = root + (card === 'home' ? '' : `${card}/`);
    const png = await page.screenshot({ type: 'png' });
    const names = ['og.png', 'social-04.png'];
    if (card === 'home' || card === 'playground') names.push('social-05.png');
    for (const name of names) {
      await writeFile(directory + name, png);
      console.log(directory + name);
    }
  }
} finally {
  await browser.close();
}
