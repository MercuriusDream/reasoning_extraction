// Run with Bun. Both long reads are static, including all tables, charts and references.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { archive, notebook } from './foundation.mjs';
import { title as paperTitle, subtitle, overview, manuscript, abstract, paperRefs } from './paper.mjs';
const root = new URL('../', import.meta.url);
const read = name => readFileSync(new URL(name, root), 'utf8');
const runs = JSON.parse(read('docs/history.json'));
const esc = Bun.escapeHTML;
function history(full) {
  const labels = runs.map(row => row.id).join('|');
  if (labels !== '001|002|003|004|005') throw Error('Expected all five Foundation runs');
  const views = runs.map(({id, title, summary, paragraphs, stats}) => {
    const scores = stats.map(([name, value]) => `<div><dt>${esc(name)}</dt><dd>${esc(value)}</dd></div>`).join('');
    const detail = full ? paragraphs.map(text => `<p>${esc(text)}</p>`).join('\n') + notebook(id)
      : `<p>${esc(summary)}</p>\n<a href="/deep-dive/#run-${id}">Read the ${id} experiment</a>`;
    return `<div id="run-${id}" class="experiment">
<h3>${id} · ${esc(title)}</h3>
<dl>${scores}</dl>
${detail}
</div>`;
  });
  return `<div class="switcher history" data-options="${labels}" role="group" aria-label="Foundation experiments">\n${views.join('\n')}\n</div>`;
}
const original = read('index.html');
const home = original.replace(/<!-- history:begin -->[\s\S]*?<!-- history:end -->/, () =>
  `<!-- history:begin -->\n${history(false).replace(/^/gm, '        ')}\n        <!-- history:end -->`)
  .replace(/<!-- pairs:begin -->[\s\S]*?<!-- pairs:end -->/, () => `<!-- pairs:begin -->\n${overview()}\n        <!-- pairs:end -->`);
if (!home.includes('id="run-005"')) throw Error('Missing history');
if (home !== original) {
  if (process.argv.includes('--check')) throw Error('Stale history on overview');
  writeFileSync(new URL('index.html', root), home);
}
const site = 'https://extraction.mercuriusdream.com/';
const hub = 'https://huggingface.co/MercuriusDream/reasoning_extraction';
const between = (a, b) => home.slice(home.indexOf(a), home.indexOf(b, home.indexOf(a)));
const refs = between('<h2 id="references"', '<p class="credit">').trimEnd().replaceAll('href="#cite-', 'href="/#cite-');
const footer = home.slice(home.indexOf('<footer'));
const panel = between('<figure class="panel"', '<!-- panel:end -->').trim();
const tradeoff = between('<figure id="tradeoff"', '<!-- tradeoff:end -->').trim();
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
  if (slug === 'system-card') return `<svg class="emblem trace" viewBox="0 0 140 70" fill="currentColor" aria-hidden="true">
    <path d="M36 48H132M68 48C86 48 87 15 110 15" fill="none" stroke="currentColor" stroke-width="3" pathLength="1"/>
    <circle cx="7" cy="48" r="6"/><circle cx="36" cy="48" r="6"/><circle cx="68" cy="48" r="6"/>
    <circle cx="110" cy="15" r="6"/><circle cx="132" cy="48" r="6"/></svg>`;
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
  const extras = { path: history(true), fidelity: tradeoff, controls: panel };
  return files.map((file, i) => {
    const [, title, content] = read('docs/chapters/' + file).trim().match(/^<h2>(.*?)<\/h2>([\s\S]*)$/);
    const sources = chapterSources[i].map(source => {
      if (typeof source === 'number') return `<a href="#ref-${source}">[${source}]</a>`;
      const [text, href] = source.split('|');
      return `<a href="${href}">${text}</a>`;
    });
    const id = file.slice(3, -5);
    const body = [content, extras[id], `<p class="sources">Sources · ${sources.join(' · ')}</p>`].filter(Boolean).join('\n');
    return { id, title, body };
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

function systemCard() {
  const dir = 'docs/system/';
  const files = readdirSync(new URL(dir, root)).filter(file => file.endsWith('.md')).sort();
  if (files.length !== 9) throw Error('Expected nine system card sections');
  const sections = files.map((file, i) => {
    const source = read(dir + file).trim();
    const [, title, md] = source.match(/^# ([^\n]+)\n\n([\s\S]+)/) || [];
    if (!md || !file.startsWith(label(i) + '-') || !md.includes('*Records:')) throw Error(file);
    const name = file.slice(3, -3);
    const id = name.startsWith('00') ? 'foundation-' + name : name;
    const article = md.replace(/^## /gm, '### ');
    const html = Bun.markdown.html(article, { noHtml: true });
    if (/<(?!\/?(?:p|em|strong|h3|code|br)\b)/i.test(html)) throw Error('Review markup: ' + file);
    const more = id.startsWith('foundation-') ? `<a href="/deep-dive/#run-${name}">Inspect ${name} stages</a> · <a href="/stages.json">Stage data</a>`
      : id === 'release' ? `<a href="${hub}#run-locally">Run on CPU</a><a href="https://huggingface.co/MercuriusDream/reasoning_extraction-native-gguf">Custom FP32 GGUF</a><a href="${hub}#how-to-cite-this-checkpoint">How to cite</a><a href="/system-card.md" download>Markdown</a>` : '';
    return {id, title: esc(title), body: html + (more ? `<div class="system-links">${more}</div>` : ''),
      text: `## ${title}\n\n${article}`};
  });
  const text = `# Your Thoughts in AI: System card\n\nmercuriusdream · 13 December 2026\n\n[Online](${site}system-card/) · [PDF](${site}system-card.pdf) · [Foundation](${site}deep-dive/#foundation) · [Stage data](${site}stages.json) · [Model card](${site}model-card/) · [Weights](${hub})\n\n${sections.map(s => s.text).join('\n\n')}\n\n[References and sources](${site}system-card/#references) · [Original public interview release](https://institute.anthropic.com/your-thoughts-on-ai/download/)\n`;
  if (process.argv.includes('--check')) {
    if (read('system-card.md') !== text) throw Error('Stale system card');
  } else writeFileSync(new URL('system-card.md', root), text);
  return sections;
}

function build(slug, title, description, alt, sections = []) {
  const canonical = site + slug + '/';
  const paper = slug === 'paper';
  const cover = slug === 'playground' ? 'social-05.png' : 'social-04.png';
  const name = paper ? paperTitle + ': ' + subtitle : 'Your Thoughts in AI: ' + title;
  const head = between('<!doctype html>', '  <link rel="preload" href="/veil.js"')
    .replace('<html lang="en">', `<html lang="en" data-edition="${slug}">`)
    .replaceAll('Your Thoughts in AI', name)
    .replace(/((?:name="description|property="og:description|name="twitter:description)" content=")[^"]+/g, `$1${description}`)
    .replace(/(image:alt" content=")[^"]+/g, `$1${alt}`)
    .replaceAll(site + 'social-05.png', canonical + cover).replaceAll(site + '"', canonical + '"')
    .replace('report.pdf', slug + '.pdf');
  const header = between('<body>', '    <main')
    .replace('home-link" href="https://mercuriusdream.com/" aria-label="Back to 霧雲"',
             'overview-link" href="/" aria-label="Back to overview"')
    .replace(' aria-current="page"', '').replace(`href="/${slug}/"`, `href="/${slug}/" aria-current="page"`)
    .replace('href="/system-card/"', slug === 'model-card' ? 'href="/system-card/" aria-current="location"' : 'href="/system-card/"');
  if (slug === 'playground') {
    const meta = head.replace(/^  <meta name="citation_.*\n/gm, '').replace('content="article"', 'content="website"')
      .replace('width=device-width, initial-scale=1', 'width=device-width, initial-scale=1, interactive-widget=resizes-content');
    const html = `${meta}  <link rel="stylesheet" href="/playground.css">\n</head>\n${header}${read('docs/playground.html')}  </div>\n  <script type="module" src="/site.js"></script>\n</body>\n</html>\n`;
    const path = 'playground/index.html';
    if (process.argv.includes('--check')) {
      if (read(path) !== html) throw Error('Stale page: ' + path);
    } else {
      mkdirSync(new URL('playground/', root), {recursive:true});
      writeFileSync(new URL(path, root), html);
    }
    return;
  }
  const system = slug === 'system-card';
  const index = sections.map(s => `<li><a href="#${s.id}">${s.title}</a></li>`).join('\n');
  const content = sections.map(({id, title, body}, i) => `${system && i === 2 ? '<div class="switcher profiles" role="group" aria-label="Foundation profiles" data-options="001|002|003|004|005">' : ''}<section id="${id}">
<h2><span class="chapter-number" aria-hidden="true">${label(i)} / ${label(sections.length-1)}</span>${title}</h2>
${body.trim()}
</section>${system && i === 6 ? '</div>' : ''}`).join('\n\n');
  const other = slug === 'deep-dive' ? '<a href="/system-card/">System card</a>' : '<a href="/deep-dive/">Deep dive</a>';
  const html = `${head}</head>
${header}<main id="main" tabindex="-1">
<div class="book">
  <div class="cover">
    <a href="/">Your Thoughts in AI</a>
    <div class="book-title"><h1>${paper ? paperTitle.replace(' not ', ' <span>not</span> ') : title}</h1>${paper ? '' : emblem(slug)}</div>
    <p class="deck">${paper ? subtitle : description}</p>
    <p class="byline">mercuriusdream · 13 December 2026</p>
    <div class="resources">
      <a href="/${slug}.pdf">${title} (PDF)</a>
      ${paper ? '<a href="#glance">At a glance</a><a href="#sizes">Precision</a><a href="/paper.md">Markdown</a>' : slug === 'deep-dive' ? '<a href="#foundation">Foundation · 15 articles</a>' : '<a href="/deep-dive/#foundation">Foundation</a>'}
${system ? '      <a href="/model-card/">Model card</a><a href="https://huggingface.co/datasets/MercuriusDream/foundation-measurements">Dataset</a>' : slug === 'model-card' ? `      <a href="${hub}#run-locally">Run on CPU</a>` : ''}
      <a href="/references.bib">BibTeX</a>
      <a href="${hub}"><img src="/huggingface.svg" alt="" width="95" height="88">Weights</a>
    </div>
  </div>
${paper ? `<div class="abstract"><h2>Abstract</h2><p>${abstract.map(esc).join('</p><p>')}</p></div>` : ''}
  <details class="contents"${paper ? '' : ' open'}>
    <summary>Contents</summary>
    <nav aria-label="Contents"><ol>
${index}
<li><a href="#references">References</a></li>
    </ol></nav>
  </details>
${content}
${slug === 'deep-dive' ? archive() : ''}
${paper ? refs.replace('</ol>', paperRefs() + '</ol>') : refs}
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
build('playground', 'Playground', 'Interview reasoning_extraction in your browser using the Foundation-005 checkpoint. Try a follow-up or change the sampling settings. Your conversation stays on your device.',
  'Playground. Interview reasoning_extraction on your device with WebGPU.');
build('paper', 'Paper', 'On 524 question pairs, reasoning_extraction copied two valid spans. Only 162 pairs had both requested sentences. Compare five branches, three controls and six storage formats.',
  'When copying is not answering. Out of 768 pairs, the model got both right on 162, one on 393 and neither on 213.', manuscript());
build('deep-dive', 'Deep dive',
  'I trained reasoning_extraction to match summaries to replies. It matched all 128. When I asked it to copy a few words, it succeeded 66 times. I rephrased the request. It missed all 128.',
  'Your Thoughts in AI — Deep dive. A teal curve shows validation loss falling from 2.676 to 2.384 over 9,728 updates.', dive());
build('system-card', 'System card',
  'I trained reasoning_extraction across five experiments. Here’s what each checkpoint saw, what I tested, where it failed and which weights you can use.',
  'Your Thoughts in AI — System card. The 001 pilot stands alone. Training continued from 002 to 003, then branched to 004 and 005.', systemCard());
build('model-card', 'Model card',
  'The model is reasoning_extraction, an English decoder with 97,573,632 parameters. I released five branches of its Foundation-005 checkpoint.',
  'Your Thoughts in AI — Model card. Four burnt-orange stacks of three layers depict the 97,573,632-parameter decoder.', card());
