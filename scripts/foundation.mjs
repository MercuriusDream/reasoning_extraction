// One source for the article reader, the downloadable Markdown and the Hub edition.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const root = new URL('../', import.meta.url);
const chapters = new URL('docs/foundation/', root);
const origin = 'https://extraction.mercuriusdream.com';
const esc = Bun.escapeHTML;
const num = n => n.toLocaleString('en-US');
const stages = JSON.parse(readFileSync(new URL('stages.json', root))).series;
const names = {pretrain: 'Language', mid: 'Midtraining', sft: 'Supervision', dpo: 'Preferences',
  rlvr: 'Direct policy', rank: 'Ranking', drill: 'Drill', logic: 'Ordinary verbs', bind: 'Fixed names', locate: 'Locate', quote: 'Quote'};
const links = { '001': ['08'], '002': ['09'], '003': ['10', '11'], '004': ['12'], '005': ['13', '14', '15'] };
const parts = { '01': 'The interviews', '06': 'The model', '08': 'The experiments' };
const entries = readdirSync(chapters).filter(f => f.endsWith('.md')).sort().map((file, i) => {
  const id = String(i + 1).padStart(2, '0');
  const md = readFileSync(new URL(file, chapters), 'utf8').trim();
  const [, title, body] = md.match(/^# ([^\n]+)\n\n([\s\S]+)/) || [];
  if (!file.startsWith(id + '-') || !body || !body.includes('*Records:') || /^(?:# |###|```|> )/m.test(body)) {
    throw Error(`Review article structure in ${file}`);
  }
  const text = body.replace(/^## /gm, '### ');
  const html = Bun.markdown.html(text, {noHtml: true});
  if (/<(?!\/?(?:p|em|strong|h3|ul|ol|li|code|br)\b)/i.test(html)) throw Error(`Unexpected markup: ${file}`);
  return {id, title, html, text, words: body.split(/\s+/).length};
});
if (entries.length !== 15) throw Error('Expected 15 Foundation articles');
const words = entries.reduce((n, article) => n + article.words, 0);
const dataset = 'https://huggingface.co/datasets/MercuriusDream/foundation-measurements';
const lead = 'I started by looking for a better way to search interviews. I ended up training a language model, reasoning_extraction. Foundation-001 through Foundation-005 are its numbered checkpoints. Here’s how I trained them and which weights I carried forward.';
const book = `# Your Thoughts in AI: Foundation

mercuriusdream · 13 December 2026

${lead}

[Read online](${origin}/deep-dive/#foundation) · [PDF](${origin}/foundation.pdf) · [Stage histories](${origin}/stages.json) · [Dataset](${dataset}) · [Weights](https://huggingface.co/MercuriusDream/reasoning_extraction)

## Contents

${entries.map(({id, title}) => `- [${id} · ${title}](${origin}/deep-dive/#foundation-${id})`).join('\n')}

${entries.map(({id, title, text}) => `## ${id} · ${title}\n\n${text}`).join('\n\n')}

## Sources and scope

The records lines identify my experimental notes and measurement snapshots. The [public articles](https://github.com/MercuriusDream/reasoning_extraction/tree/main/docs/foundation) and [stage histories](${origin}/stages.json) include the measured outcomes. The five downloadable branches hold the Foundation-005 preference checkpoint (\`base\`) and four checkpoints trained from it. An earlier checkpoint’s fingerprint records which weights I evaluated; it is not a download link.

Interview source: Anthropic Institute, [Your thoughts on AI, public release v1](https://institute.anthropic.com/your-thoughts-on-ai/download/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). I counted metadata, selected English training examples, trained models and computed aggregate evaluations. I have omitted the interviews. This is independent research, separate from the [Institute’s analysis](https://institute.anthropic.com/your-thoughts-on-ai/analysis/). [References and technical papers](${origin}/deep-dive/#references).
`;
const target = new URL('foundation.md', root);
if (process.argv.includes('--check')) {
  if (readFileSync(target, 'utf8') !== book) throw Error('Stale foundation.md');
} else writeFileSync(target, book);
console.log(`Foundation: ${entries.length} articles · ${num(words)} words`);

export function archive() {
  const sections = entries.map(({id, title, words, html}, i) => {
    const next = entries[i + 1];
    const onward = next ? `<a href="#foundation-${next.id}">Next: ${esc(next.title)}</a>` : '<a href="#references">References</a>';
    return `${parts[id] ? `<h3 class="part">${parts[id]}</h3>` : ''}
<details class="entry" id="foundation-${id}">
<summary><span class="ordinal">${id}</span><span class="entry-title">${esc(title)}</span><span class="minutes">${Math.ceil(words/220)} min</span></summary>
<article aria-label="${esc(title)}">${html}</article>
<nav aria-label="After article ${id}"><a href="#foundation">All articles</a>${onward}</nav>
</details>`;
  });
  return `<div id="foundation" role="region" aria-labelledby="archive-title">
<h2 id="archive-title"><span class="chapter-number">15 articles · ${num(words)} words</span>Foundation</h2>
<p>${lead}</p>
<div class="resources"><a href="/foundation.pdf">Book (PDF)</a><a href="/foundation.md" download>Markdown</a><a href="${dataset}">Measurements</a><a href="/stages.json">Stage data</a></div>
${sections.join('\n')}
</div>`;
}

// Per-stage traces use independent scales. The horizontal position is the actual
// applied update, not the sample index (the last two updates can be very close).
export function notebook(id) {
  const rows = Object.entries(stages).filter(([key]) => key.startsWith(id + '.')).map(([key, stage]) => {
    const points = stage.validation;
    const values = points.map(p => p[1]);
    const low = Math.min(...values), high = Math.max(...values);
    const coords = points.map(([step, value]) => [step/stage.steps * 100, 90 - 80 * (value-low)/(high-low || 1)]);
    const xy = coords.map(([x, y]) => `${x.toFixed(3)},${y.toFixed(3)}`).join(' ');
    const desc = `${stage.metric} · selected at update ${num(stage.best_step)} of ${num(stage.steps)} · test ${stage.test.toFixed(5)}`;
    return `<details class="stage-record">
<summary><span>${names[key.split('.')[1]]}</span><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${xy}"/></svg><span>${low.toFixed(4)}</span></summary>
<p>${desc}</p>
<div class="trace-plot" data-points="${JSON.stringify(points)}" data-step="${stage.best_step}">
<svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="${esc(desc)}"><polygon points="0,100 ${xy} 100,100"/><polyline points="${xy}"/></svg>
</div>
</details>`;
  });
  const reading = links[id].map(n => `<a href="#foundation-${n}">${esc(entries[Number(n)-1].title)}</a>`);
  return `<div class="stage-records"><h4>Lowest validation loss</h4>
${rows.join('\n')}
<p>Each trace has its own scale and objective. Open a stage to inspect its updates. <a href="/stages.json">All 21 stages</a></p></div>
<nav class="run-notes" aria-label="Full articles for ${id}">${reading.join('')}</nav>`;
}
