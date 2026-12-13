// Print the same chapter text and card tables served on the two reading pages.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const origin = process.env.EXTRACTION_TEST_URL ?? 'http://127.0.0.1:8000';
const browser = await chromium.launch({channel: 'chrome'});
try {
  const overview = await browser.newPage({reducedMotion: 'reduce'});
  await overview.goto(origin);
  const figures = await overview.evaluate(() => [...document.querySelectorAll('#losses figure')].map(f => f.outerHTML));
  for (const kind of ['deep-dive', 'system-card', 'model-card']) {
    if (process.argv.includes('--system-only') && kind !== 'system-card') continue;
    const page = await browser.newPage({reducedMotion: 'reduce', colorScheme: 'light'});
    await page.goto(`${origin}/${kind}/`);
    await page.emulateMedia({media: 'print'});
    await page.addStyleTag({path: root + 'scripts/publication.css'});
    const layout = await page.evaluate(compose, {kind, figures});
    console.table(layout);
    if (layout.some(p => p.clearance < 12 || p.excess > 1)) throw Error('Overflow in ' + kind);
    await page.pdf({path: root + kind + '.pdf', preferCSSPageSize: true, printBackground: true, tagged: true, outline: true});
  }
} finally { await browser.close(); }

async function compose({kind, figures}) {
  const site = 'https://extraction.mercuriusdream.com/';
  const deep = kind === 'deep-dive';
  const system = kind === 'system-card';
  const title = deep ? 'Deep Dive' : system ? 'System Card' : 'Model Card';
  document.title = 'Your Thoughts in AI: ' + title;
  const cover = document.querySelector('.cover');
  const contents = document.querySelector('.contents ol');
  const references = document.querySelector('.refs');
  const chapters = [...document.querySelectorAll('.book section')];
  // Interactive supplements accompany the fixed print edition online.
  document.querySelectorAll('.history, #tradeoff').forEach(node => node.remove());
  const comparison = document.querySelector('.panel');
  comparison?.remove();
  comparison?.querySelector('[role=group]').remove();
  await document.fonts.ready;
  document.body.replaceChildren();
  document.body.className = 'companion';
  let content;
  const pages = [];
  function sheet(kicker = title) {
    const article = document.createElement('article');
    article.className = 'sheet';
    article.innerHTML = `<div class="running"><span>Your Thoughts in AI</span><span>${kicker}</span></div>
      <div class="content"></div><div class="folio"><a href="/${kind}/">extraction.mercuriusdream.com/${kind}/</a><span></span></div>`;
    document.body.append(article);
    content = article.querySelector('.content');
    pages.push(article);
  }
  const clearance = article => Math.floor(article.querySelector('.folio').getBoundingClientRect().top - article.querySelector('.content').getBoundingClientRect().bottom);
  sheet('Research companion');
  cover.querySelector('.resources').remove();
  cover.querySelector('a').remove();
  content.append(cover);
  content.insertAdjacentHTML('beforeend', '<h2 class="small-title">Contents</h2>');
  content.append(contents);
  content.insertAdjacentHTML('beforeend', `<p class="note"><a href="/report.pdf">Research report</a> · <a href="/supplement.pdf">Methods and results</a> · <a href="/${deep ? 'model-card' : 'deep-dive'}.pdf">${deep ? 'Model card' : 'Deep dive'}</a> · <a href="/references.bib">BibTeX</a></p>`);
  function newChapter(node) {
    const heading = node.querySelector('h2');
    const n = heading.querySelector('.chapter-number');
    const label = n.textContent;
    n.remove();
    heading.id = node.id;
    if (deep || system) {
      sheet(`${title} &nbsp; / &nbsp; ${label}`);
      if (system) node.querySelector('.system-links')?.remove();
      content.append(...node.children);
    } else {
      // Keep the prompt specification with setup and give the Python example a full page.
      if (node.id === 'how-to-use-the-model') {
        const code = node.querySelector('pre');
        const output = code.nextElementSibling;
        heading.classList.add('break');
        content.append(...node.children);
        sheet('Model Card &nbsp; / &nbsp; CPU example');
        content.append(code, output);
        return;
      }
      if (!['license-and-citation', 'compute-and-environmental-impact'].includes(node.id)) sheet();
      else heading.classList.add('break');
      for (const block of [...node.children]) {
        if (block.matches('h3') && /^(Synthetic quotation|Retention on)/.test(block.textContent)) sheet();
        if (block.textContent.startsWith('The gain from base')) sheet('Model Card &nbsp; / &nbsp; Evaluation');
        content.append(block);
      }
    }
  }
  for (const chapter of chapters) {
    newChapter(chapter);
    if (chapter.id === 'replay' && deep) {
      for (const [i, label] of ['Language and excerpt selection', 'Summaries and preferences'].entries()) {
        sheet('Deep Dive &nbsp; / &nbsp; Validation');
        content.innerHTML = `<h2>${label}</h2><div class="curves">${figures.slice(2*i, 2*i+2).join('')}</div>
          <p class="note">Orange marks the earliest measured minimum. Each panel uses its own vertical scale. <a href="/losses.json">Validation data</a> · <a href="/#losses">Interactive article</a></p>`;
      }
    }
    if (chapter.id === 'controls' && deep) {
      sheet('Deep Dive &nbsp; / &nbsp; Blind test');
      content.innerHTML = '<h2>Where word overlap wins</h2><p>With similar cues in two sentences, the rule solved 238 of 256 pairs. With three sentences and a request that called for paraphrase or inference, it solved zero. I changed both the passage and the request, so their effects are entangled.</p>';
      content.append(comparison);
      const rows = [...comparison.querySelectorAll('li')].map(row => {
        const [, direct, near, extra] = row.dataset.counts.split(',');
        return `<tr><th scope="row">${row.firstElementChild.textContent}</th><td>${direct}</td><td>${near}</td><td>${extra}</td></tr>`;
      });
      content.insertAdjacentHTML('beforeend', `<table><caption>Correct pairs out of 256 in each group</caption><thead><tr><th scope="col">Method</th><th scope="col">Direct</th><th scope="col">Similar cues</th><th scope="col">Three sentences</th></tr></thead><tbody>${rows.join('')}</tbody></table>
      <p>The difference between <code>tight-kl</code> and <code>main</code> is concentrated in the middle column. Continuing training gained one direct pair, lost twelve similar-cue pairs and lost one three-sentence pair.</p>
      <p class="note"><a href="/training.json">Aggregate counts</a> · <a href="/deep-dive/#controls">Compare all groups online</a></p>`);
    }
  }
  sheet();
  content.innerHTML = '<h2 id="references">References</h2>';
  content.append(references);
  content.insertAdjacentHTML('beforeend', `<h3>How to cite this work</h3><p>mercuriusdream. (2026). <cite>${document.title}</cite>. Independent research, December 13. <a href="/${kind}/">extraction.mercuriusdream.com/${kind}/</a>.</p><p class="note"><a href="/references.bib">BibTeX</a> · <a href="/">Article</a> · <a href="https://huggingface.co/MercuriusDream/reasoning_extraction">Model repository</a></p>`);
  for (const a of document.links) {
    const href = a.getAttribute('href');
    if (href.startsWith('/')) a.href = new URL(href, site);
    if (href.startsWith('#') && !document.getElementById(href.slice(1))) throw Error('Unresolved link: ' + href);
  }
  await document.fonts.ready;
  return pages.map((article,i) => {
    article.querySelector('.folio span').textContent = `${i+1} / ${pages.length}`;
    const c = article.querySelector('.content');
    return {page:i+1, first:c.innerText.slice(0,32), clearance:clearance(article), excess:c.scrollWidth-c.clientWidth};
  });
}
