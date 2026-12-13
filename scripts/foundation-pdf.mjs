// node scripts/foundation-pdf.mjs [output.pdf] against the local preview.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const origin = process.env.EXTRACTION_TEST_URL || 'http://127.0.0.1:8920';
const path = process.argv[2] ?? root + 'foundation.pdf';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.emulateMedia({ media: 'print' });
  await page.goto(new URL('/deep-dive/', origin).href);
  for (const name of ['publication', 'foundation-print']) {
    await page.addStyleTag({ path: `${root}scripts/${name}.css` });
  }
  await page.evaluate(compose);
  await page.pdf({ path, preferCSSPageSize: true, printBackground: true, tagged: true, outline: true });
  console.log(`Printed ${path}`);
} finally {
  await browser.close();
}

async function compose() {
  const entries = [...document.querySelectorAll('#foundation details.entry')];
  const references = document.querySelector('#references');
  const refs = document.querySelector('.refs');
  if (entries.length !== 15 || !references || !refs?.children.length) throw Error('Expected 15 entries and references');

  document.title = 'Your Thoughts in AI: Foundation';
  const cover = document.createElement('div');
  cover.id = 'contents';
  cover.innerHTML = `<div class="book-title"><h1><span>Your Thoughts in AI: </span>Foundation</h1></div>
    <p class="byline"></p>
    <div class="index-label"><span>Contents</span><span>Reading time</span></div>
    <ol aria-label="Contents"></ol>
    <p class="editions-online"><a href="/deep-dive/#foundation">Read online</a> · <a href="/report.pdf">Research report</a> · <a href="/supplement.pdf">Methods and results</a> · <a href="/model-card.pdf">Model card</a></p>`;
  const emblem = document.querySelector('.book-title .emblem');
  if (emblem) cover.querySelector('.book-title').append(emblem);
  const byline = document.querySelector('.cover .byline')?.textContent ?? 'mercuriusdream';
  cover.querySelector('.byline').textContent = `${byline} · Model: reasoning_extraction`;
  const index = cover.querySelector('ol');
  function addLink(id, title, ordinal = '', minutes = '') {
    const row = document.createElement('li');
    row.innerHTML = '<span></span><a></a><span></span>';
    row.firstElementChild.textContent = ordinal;
    row.lastElementChild.textContent = minutes;
    const link = row.querySelector('a');
    link.href = '#' + id;
    link.textContent = title;
    index.append(row);
  }

  // Move each complete article out of its disclosure; let Chrome paginate the original blocks.
  const chapters = entries.map((entry, i) => {
    const ordinal = String(i + 1).padStart(2, '0');
    const title = entry.querySelector('summary .entry-title')?.textContent.trim();
    const minutes = entry.querySelector('summary .minutes')?.textContent.trim();
    const article = entry.querySelector('article');
    if (entry.id !== `foundation-${ordinal}` || !title || !minutes || !article?.querySelector('h3')) {
      throw Error(`Missing or incomplete Foundation entry ${ordinal}`);
    }
    addLink(entry.id, title, ordinal, minutes);
    const heading = document.createElement('h2');
    heading.textContent = title;
    article.id = entry.id;
    article.prepend(heading);
    article.insertAdjacentHTML('afterbegin', `<div class="chapter-label"><span>Foundation &nbsp; / &nbsp; ${ordinal}</span><a href="#contents">Contents</a></div>`);
    return article;
  });
  addLink(references.id, references.textContent);
  // Chrome otherwise repeats the heading in the bookmark for the labelled list.
  refs.removeAttribute('aria-labelledby');
  document.body.replaceChildren(cover, ...chapters, references, refs);

  // Keep destinations in this volume internal, including citations. Other links go to the public site.
  for (const link of document.links) {
    const url = new URL(link.href);
    if (url.origin !== location.origin) continue;
    if (url.pathname === location.pathname && !url.search && document.getElementById(url.hash.slice(1))) {
      link.href = url.hash;
    } else {
      link.href = new URL(url.pathname + url.search + url.hash, 'https://extraction.mercuriusdream.com/');
    }
  }
  await document.fonts.load('11pt "Zalando Sans"');
  await document.fonts.ready;
  if (cover.scrollHeight > cover.clientHeight) cover.classList.add('compact');
  if (cover.scrollHeight > cover.clientHeight) throw Error('Contents exceed one page');

  // Allow for page breaks within the text. Give longer pieces the deep dive's roomier
  // type rather than leave a few lines stranded on a third page.
  const pageHeight = cover.clientHeight;
  for (const chapter of chapters) {
    if (chapter.offsetHeight > 1.9 * pageHeight) chapter.classList.add('long');
    if (chapter.offsetHeight > 2.8 * pageHeight) chapter.classList.remove('long');
  }
}
