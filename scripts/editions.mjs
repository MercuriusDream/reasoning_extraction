// Run with Bun. Both long reads are static, including all tables, charts and references.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../', import.meta.url);
const read = name => readFileSync(new URL(name, root), 'utf8');
const home = read('index.html');
const site = 'https://extraction.mercuriusdream.com/';
const hub = 'https://huggingface.co/MercuriusDream/reasoning_extraction';
const between = (a, b) => home.slice(home.indexOf(a), home.indexOf(b, home.indexOf(a)));
const refs = between('<h2 id="references"', '<p class="credit">').trimEnd().replaceAll('href="#cite-', 'href="/#cite-');
const footer = home.slice(home.indexOf('<footer'));
const panel = between('<figure class="panel"', '<!-- panel:end -->').trim();
const chapterSources = [
  ['Interview inventory|/corpus.json', 2, 5, 6],
  ['Allocation table|/supplement.pdf#page=1', 2, 3],
  [`Configuration|${hub}/blob/main/config.json`, `Decoder|${hub}/blob/main/modeling_foundation005.py`, 7],
  ['Language runs|/training.json', 'Reply losses|/corpus.json', 3],
  ['Validation records|/losses.json', 8, 9],
  ['Recognition and copying|/training.json', 3, 4],
  [`Selection record|${hub}/blob/main/selection.json`, 'Development curves|/#quotation'],
  [`Evaluation|${hub}/blob/main/evaluation.json`, 'Group totals|/training.json', 10],
  [`Scenario statistics|${hub}/blob/main/evaluation.json`, 10],
  ['Foundation stages|/training.json', 'Synthetic runs|/compute.json'],
  ['Prefix counts|/training.json', `Data attribution|${hub}/blob/main/NOTICE.md`, 2],
];
const label = i => String(i + 1).padStart(2, '0');
// Use the same four decoder blocks and language trace as the social covers.
function emblem(slug) {
  if (slug === 'model-card') {
    return read('og.html').match(/<svg class="stack"[\s\S]*?<\/svg>/)[0]
      .replace('class="stack"', 'class="emblem stack" aria-hidden="true"');
  }
  const {points} = JSON.parse(read('losses.json')).charts.find(c => c.id === 'pretrain');
  const line = points.map(([x,y]) => `${(x/points.at(-1)[0]*120).toFixed(2)},${((2.71-y)*270).toFixed(2)}`);
  return `<svg class="emblem trace" viewBox="-5 -5 130 100" aria-hidden="true">
    <polyline points="${line.join(' ')}" pathLength="1" stroke="currentColor" stroke-width="1.8" fill="none"/>
    ${line.map(xy => `<circle cx="${xy.split(',')[0]}" cy="${xy.split(',')[1]}" r="1.7" fill="currentColor"/>`).join('')}
  </svg>`;
}
function dive() {
  const files = readdirSync(new URL('docs/chapters/', root)).filter(name => name.endsWith('.html')).sort();
  if (files.length !== chapterSources.length) throw Error('Check the chapter sources');
  return files.map((file, i) => {
    const [, title, content] = read('docs/chapters/' + file).trim().match(/^<h2>(.*?)<\/h2>([\s\S]*)$/);
    const sources = chapterSources[i].map(source => {
      if (typeof source === 'number') return `<a href="#ref-${source}">[${source}]</a>`;
      const [text, href] = source.split('|');
      return `<a href="${href}">${text}</a>`;
    });
    return { id: file.slice(3, -5), title, body: content + `\n<p class="sources">Sources · ${sources.join(' · ')}</p>` + (i === 7 ? '\n' + panel : '') };
  });
}

// Preserve table semantics at wide sizes and label each field on narrow screens.
function markTable(table) {
  const headers = [...table.matchAll(/<th\b[^>]*>(.*?)<\/th>/g)].map(m => m[1].replace(/<[^>]*>/g, ''));
  if (!headers.length) throw Error('Missing table header');
  let i = 0;
  return table.replace('<table>', headers.length > 3 ? '<table class="wide">' : '<table>')
    .replaceAll(/<th\b/g, '<th scope="col"')
    .replaceAll(/<td([^>]*)>(.*?)<\/td>/gs, (_, attributes, value) => {
      const field = headers[i++ % headers.length].replaceAll('"', '&quot;');
      return `<td${attributes} data-field="${field}"><span>${value}</span></td>`;
    });
}
function card() {
  const md = read('docs/model-card.md').replace(/^---\n[\s\S]*?\n---\n/, '').replace(/^\s*# [^\n]+\n/, '');
  const body = Bun.markdown.html(md, { noHtml: true }).replaceAll(/<table>[\s\S]*?<\/table>/g, markTable);
  const [preamble, ...sections] = body.split('<h2>');
  // The site already has publication navigation; keep the branch-specific introduction.
  const intro = preamble.split('<p><a href="https://extraction.mercuriusdream.com/">Your Thoughts in AI</a>')[0];
  if (!sections.length) throw Error('Missing model card headings');
  return sections.map((section, i) => {
    const [title, text] = section.split('</h2>');
    const id = title.toLowerCase().replace(/<[^>]*>/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return { id, title, body: (i ? '' : intro) + text };
  });
}

function build(slug, title, description, alt, sections) {
  const canonical = site + slug + '/';
  const name = 'Your Thoughts in AI: ' + title;
  const head = between('<!doctype html>', '  <link rel="preload" href="/veil.js"')
    .replace('<html lang="en">', `<html lang="en" data-edition="${slug}">`)
    .replaceAll('Your Thoughts in AI', name)
    .replace(/((?:name="description|property="og:description|name="twitter:description)" content=")[^"]+/g, `$1${description}`)
    .replace(/(image:alt" content=")[^"]+/g, `$1${alt}`)
    .replaceAll(site + 'og.png', canonical + 'og.png').replaceAll(site + '"', canonical + '"')
    .replace('report.pdf', slug + '.pdf');
  const header = between('<body>', '    <main').replace('home-link', 'family-link')
    .replace(' aria-current="page"', '').replace(`href="/${slug}/"`, `href="/${slug}/" aria-current="page"`);
  const index = sections.map(s => `<li><a href="#${s.id}">${s.title}</a></li>`).join('\n');
  const content = sections.map(({id, title, body}, i) => `<section id="${id}">
<h2><span class="chapter-number" aria-hidden="true">${label(i)} / ${label(sections.length-1)}</span>${title}</h2>
${body.trim()}
</section>`).join('\n\n');
  const other = slug === 'deep-dive' ? '<a href="/model-card/">Model card</a>' : '<a href="/deep-dive/">Deep dive</a>';
  const html = `${head}</head>
${header}<main id="main" tabindex="-1">
<div class="book">
  <div class="cover">
    <a href="/">Your Thoughts in AI</a>
    <div class="book-title"><h1>${title}</h1>${emblem(slug)}</div>
    <p class="deck">${description}</p>
    <p class="byline">mercuriusdream · 13 December 2026</p>
    <div class="resources">
      <a href="/${slug}.pdf">${title} (PDF)</a>
      <a href="/references.bib">BibTeX</a>
      <a href="${hub}"><img src="/huggingface.svg" alt="" width="95" height="88">Weights</a>
    </div>
  </div>
  <details class="contents" open>
    <summary>Contents</summary>
    <nav aria-label="Contents"><ol>
${index}
<li><a href="#references">References</a></li>
    </ol></nav>
  </details>
${content}
${refs}
  <p class="credit"><a href="/">Overview</a> · ${other} · <a href="/report.pdf">Report</a> · <a href="/supplement.pdf">Supplement</a> · <a href="/references.bib">BibTeX</a></p>
</div>
</main>
${footer}`;
  const path = `${slug}/index.html`;
  if (process.argv.includes('--check')) {
    if (read(path) !== html) throw Error('Stale page: ' + path);
  } else writeFileSync(new URL(path, root), html);
  console.log(`${path}: ${sections.length} sections`);
}
build('deep-dive', 'Deep dive',
  'My model matched 128 summaries to the right replies. When I asked it to copy a few words, it succeeded 66 times. I rephrased the request. It missed all 128.',
  'Your Thoughts in AI — Deep dive. A teal curve shows validation loss falling from 2.676 to 2.384 over 9,728 updates.', dive());
build('model-card', 'Model card',
  'Five checkpoints of an English decoder with 97,573,632 parameters. I use these weights to study how a change in the question affects which sentence the model quotes.',
  'Your Thoughts in AI — Model card. Four burnt-orange stacks of three layers depict the 97,573,632-parameter decoder.', card());
