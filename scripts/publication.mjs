// Run against a local preview. Only the two PDFs and social card are published.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';

const root = fileURLToPath(new URL('../', import.meta.url));
const origin = process.env.EXTRACTION_TEST_URL ?? 'http://127.0.0.1:8000';
const get = name => JSON.parse(readFileSync(root + name));
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const card = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 });
  await card.goto(`${origin}/og.html`);
  await card.locator('.plural').waitFor();
  await card.evaluate(() => document.fonts.ready);
  await card.screenshot({ path: root + 'og.png' });
  for (const kind of ['report', 'supplement']) {
    const page = await browser.newPage({ reducedMotion: 'reduce', colorScheme: 'light' });
    await page.goto(`${origin}/`);
    await page.emulateMedia({ media: 'print' });
    await page.addStyleTag({ path: root + 'scripts/publication.css' });
    const sizes = await page.evaluate(compose, { kind, data: get('training.json'), losses: get('losses.json') });
    console.log(kind, 'space before footer (px):', sizes);
    if (sizes.some(n => n < 14)) throw new Error('Publication overflow');
    await page.pdf({ path: root + kind + '.pdf', preferCSSPageSize: true, printBackground: true, tagged: true, outline: true });
  }
} finally {
  await browser.close();
}

async function compose({ kind, data, losses }) {
  const host = 'https://extraction.mercuriusdream.com/';
  const hf = 'https://huggingface.co/MercuriusDream/reasoning_extraction';
  const title = 'Your Thoughts in AI';
  const report = kind === 'report';
  document.title = report ? title : `${title}: Methods and Results`;
  const html = selector => document.querySelector(selector).outerHTML;
  const table = (headers, rows) => `<table><thead><tr>${headers.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr>${row.map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const number = n => n.toLocaleString('en-US');
  const author = '<p class="byline">mercuriusdream &nbsp; · &nbsp; Independent research &nbsp; · &nbsp; 13 December 2026</p>';
  const refs = `<h2>References</h2>${html('.refs')}
    <h3>How to cite this work</h3>
    <p>mercuriusdream. (2026). <cite>Your Thoughts in AI</cite>. Independent technical report, December 13. <a href="${host}">extraction.mercuriusdream.com</a>.</p>
    <p><a href="/report.pdf">Report</a> · <a href="/supplement.pdf">Methods and results</a> · <a href="/references.bib">BibTeX</a> · <a href="${hf}">Model repository</a></p>
    <p class="note">The source corpus is licensed under CC BY 4.0 [2]. This project is independent of Anthropic. Neither the models nor their outputs represent an endorsement or a statement by an interview participant.</p>`;
  const dev = data.development.runs;
  const rows = Object.entries(data.blind.released);
  const pages = report ? [
    `<h1>${title}</h1><p class="title-line">Training a small language model on interviews about AI</p>${author}
     <h3>Abstract</h3>
     <p>I trained a 97.6-million-parameter English decoder on a subset of the Anthropic Institute’s public interviews [1, 2]. I asked three questions: could the model predict a participant’s next token, match a reply to a supplied summary, and select the right sentence when the question changed?</p>
     <p>Continued language training reduced loss on held-out replies from 4.415 to 3.996 nats per token. After training for other tasks, the model matched all 128 supplied summaries to the right replies, yet failed every reworded request for a literal excerpt. Further training on fictional passages helped with question changes, but the selected model answered both questions correctly on only 21.09% of test pairs.</p>
     <h3>Figure 1. Predicting a reply</h3>
     <div id="reply-test">${html('#reply-test figure')}</div>
     <p>The five checkpoints saw the same 143,773 reply tokens from 256 held-out interviews at evaluation. Lower loss means better next-token prediction. It does not establish that generated text preserves a person’s meaning.</p>
     <p class="note">Independent technical report. <a href="/supplement.pdf">Methods, numerical results and measurement limits</a> · <a href="${hf}">Open weights</a></p>`,
    `<h2>1. Which interviews shaped the weights?</h2>
     <p>The source interviews were voluntary. Of 187,098 public records across 82 language codes, 93,372 were in English [2]. I used English only. Anthropic’s study also includes private interviews [5, 6]. These results do not estimate how common any opinion was.</p>
     <p>I started with random weights. Run 001 was a pilot. The released model descends from a separate initialization in 002, followed by summary training and the language stage of 003. For 005 I returned to that language checkpoint. No later 003 specialization or 004 rule training entered the model [3].</p>
     <h3>Figure 2. Training volume and the shared test</h3>
     ${html('#exposure')}${html('#holdout')}
     <p>Run 005 alone drew 155,648 windows of 256 targets from 471,076 question–answer pairs in 32,768 new training interviews. Counts measure prediction targets, not unique words or people.</p>
     <h3>What stayed fixed</h3>
     <p>The 12-layer decoder uses Block AttnRes [7], a 16,384-entry tokenizer and a context of 256 tokens. Training used an adaptation of MuonClip [8]. At each stage I selected the earliest validation minimum [4]. I did not use these short test slices to select checkpoints.</p>`,
    `<h2>2. Recognizing a reply and copying it</h2>
     <p>After language modeling, I trained the model to copy evidence, then to generate summaries and excerpts. Finally, I used machine judgments to adjust the relative probability of competing answers with direct preference optimization (DPO) [9]. This checkpoint is <code>base</code>.</p>
     <h3>Figure 3. Recognition and free generation</h3>
     <p>I kept a question and a teacher-written summary fixed. The model scored the summary once with the correct reply and once with each of three alternatives. I counted a success when the correct reply gave the highest mean log probability per summary token.</p>
     ${html('#matching')}
     <p>I also asked the model to generate a literal excerpt of 6 to 18 words. Case, punctuation and spacing had to match, and the model had to stop. The ordinary and reworded instructions referred to the same set of 128 replies.</p>
     ${html('#wording')}
     <p>A model could satisfy the literal test simply by copying the opening words. Matching or copying alone does not demonstrate that a quotation answers the question.</p>`,
    `<h2>3. Choosing a checkpoint before testing</h2>
     <p>I trained on fictional passages with two questions requiring different sentences. A pair counted only if the model returned both exact sentences. Development used 1,024 plain and 1,024 varied pairs. The control used plain instructions only. The training budgets matched, but seeds and selected updates differed.</p>
     <h3>Figure 4. Development performance</h3>
     <p>Hollow points exceeded a limit on KL divergence from <code>base</code>: 0.15 for language or 0.30 for plain summaries. Large dots mark the chosen checkpoints. The vertical scale changes between plots.</p>
     ${html('.development')}`,
    `<h2>4. Changing the question</h2>
     <p>After selection I evaluated the models on 48 fictional scenarios. Swapping the facts and reversing sentence order produced 192 displays. Four instruction formats yielded 768 pairs. These are repeated measurements within scenarios, not 768 independent trials [10].</p>
     <h3>Figure 5. Generalization to reworded instructions</h3>
     ${html('#swap')}
     <p>On the 192 plain pairs, the varied-instruction checkpoint <code>tight-kl</code> scored 45 and <code>plain-control</code> scored 37. On the 576 reworded pairs the difference was larger: 129 versus zero. That contrast supports testing prompt variety, but it does not isolate its causal effect.</p>
     <h3>What the individual score hides</h3>
     <p>The selected checkpoint <code>main</code> answered 717 of 1,536 questions correctly. In 162 pairs it got both right, in 393 it got one right, and in 213 it got neither right. It answered both questions identically on 440 pairs. This last count overlaps the others.</p>
     <h3>A word-overlap rule did better</h3>
     <p>Choosing the sentence with the most distinct words in common with the request solved 412 of 768 pairs. The rule lowercases ASCII words and breaks ties in favor of the first sentence. Always copying the first sentence solved zero pairs. I reproduced these controls from the protocol matching the published evaluation hash [10].</p>
     <p>The gain over <code>base</code> was 21.09 percentage points (95% interval: 14.06 to 28.39). I used 10,000 bootstrap samples, resampling whole scenarios within each group. This measures variation within the fictional test design, not generalization to real interviews.</p>
     <p>The model can fabricate text. No raw interviews are distributed with the weights. A limited check on <code>base</code> cannot establish that the weights contain no memorized passages. Do not attribute generated text to participants.</p>
     <p class="note">The release includes five of the seven checkpoints evaluated. <a href="/training.json">Aggregate records</a> · <a href="${hf}/blob/main/selection.json">Selection</a> · <a href="${hf}/blob/main/evaluation.json">Evaluation</a></p>`,
    refs,
  ] : [
    `<h1>Methods and Results</h1><p class="title-line">Technical supplement to <cite>${title}</cite></p>${author}
     <h3>S1. Data and separation</h3>
     <p>I used public release v1 [1, 2], not the private component of the wider study [5, 6]. I selected 7,712 English interviews for the initial experiments. The 7,200 in the language pool supplied runs 001 and 002. Run 003 added 8,192 language-training interviews. Run 005 broadened eligibility by dropping the earlier question-text filter.</p>
     ${table(['005 allocation', 'Training', 'Validation', 'Test'], [['Language', '32,768', 0, 256], ['Writer', '4,096', 128, 128], ['Preference feedback', 384, 32, 32], ['Blind summary review', 0, 0, 96], ['Online experiments', '4,096', 256, 512], ['Total', '41,344', 416, '1,024']])}
     <p>The two online experiments used the same roster. Their updates are not part of <code>base</code>. Interview IDs were separated across splits, which does not establish person-level independence. Some short replies repeat: 190 of the 3,800 fresh language answers also occurred in training or earlier inventories after normalization.</p>
     <h3>S2. Fixed architecture</h3>
     <p>The decoder has 97,573,632 parameters, 12 layers of width 768, 12 attention heads per layer, a 2,048-wide SwiGLU hidden layer, rotary positions and a 256-token context. The 16,384-entry byte-level BPE tokenizer was fitted on original training text and frozen. Input and output embeddings share weights.</p>
     <p>Block AttnRes [7] groups the layers into four blocks of three. The initial run used a scaling ramp; the 005 continuation inherited the learned routing. I adapted MuonClip [8] to dense multi-head attention. No head exceeded the threshold of 100 in the recorded 005 stages, so these measurements do not show a benefit from clipping.</p>`,
    `<h2>S3. The checkpoints behind base</h2>
     <p>Each language window has 256 prediction targets. The 4,096-target language test slice is shared across runs and includes question, answer and marker tokens. The 001 pilot trained separately. The other three stages contributed 50,855,936 language targets before replay.</p>
     ${table(['Run', 'Updates', 'Batch', 'Targets', 'Test loss'], Object.entries(data.language.runs).map(([key,r])=>[key,number(r.updates),r.batch,number(r.targets),r.test_nats_per_target.toFixed(5)]))}
     <h3>Validation selection and held-out tests [4]</h3>
     ${table(['005 stage', 'Selected / run', 'Validation', 'Test', 'Seconds'], losses.charts.map(c=>{const s=data.foundation_005.stages[c.id];return [c.title, `${number(s.best_step)} / ${number(s.steps)}`,Math.min(...c.points.map(p=>p[1])).toFixed(5),c.test.toFixed(5),s.seconds.toFixed(3)]}))}
     <p>I chose the earliest validation minimum at each stage. The first three losses are cross-entropies in nats per target. Midtraining scores excerpts and SFT scores summaries, excluding prompts and replay. DPO scores logistic loss on 26 validation and 27 test preference pairs, not a token loss.</p>
     <h3>What the selected model inherited</h3>
     <p>Midtraining and supervised fine-tuning combined 82% response loss with 18% separately normalized language replay loss. They contributed 1,096,025 supervised targets and 1,294,848 replay targets through the selected steps. SFT update 456 preceded the second pass, when instruction variation began.</p>
     <p>DPO used 331 machine-judged pairs, a frozen SFT reference and β = 0.1 [9]. The four selected stages contributed 14,869 updates. Full-stage timers sum to 70.19 minutes, including local evaluation. Language training moved from CPU to a Radeon AI PRO R9700 after update 325. These timings omit prior runs, setup, teacher calls and verification.</p>
     <p class="note"><a href="/losses.json">All 50 validation observations</a> · <a href="/corpus.json">Corpus and reply losses</a> · <a href="/training.json">Training records</a></p>`,
    `<h2>S4. Development and selection</h2>
     <p>The two first-stage runs started from <code>base</code>. Counts require both correct sentences within a pair, out of 2,048 pairs. The plain-only control solved no varied pairs at any recorded evaluation. The second run continued from <code>tight-kl</code> update 10,000. It did not start from the last update.</p>
     <h3>First stage · correct pairs by update</h3>
     ${table(['Update','Plain only','Varied','Update','Plain only','Varied'],Array.from({length:7},(_,i)=>[i,i+7].flatMap(j=>{const v=dev['tight-kl'].points[j];return v?[number(v.step),dev['plain-control'].points[j].correct,v.correct]:['—','—','—'];})))}
     <h3>Second stage · development score and retention limits</h3>
     ${table(['Update','Correct pairs','Language KL','Summary KL','Eligible'],dev.main.points.map(p=>[number(p.step),p.correct,p.language_kl.toFixed(4),p.summary_kl.toFixed(4),p.eligible?'Yes':'No']))}
     <p>Selection required language KL ≤ 0.15 and plain-summary KL ≤ 0.30 relative to <code>base</code>. Update 1,500 was the highest-scoring eligible checkpoint in the second stage. The blind results did not change that choice.</p>`,
    `<h2>S5. What the scores count</h2>
     <p>The blind evaluation [10] contains four formats per fictional display. A pair succeeds only when both responses match their target sentences. Identical outputs are counted separately; they are not another mutually exclusive outcome.</p>
     ${table(['Revision','Plain /192','Reworded /576','Both /768','Identical /768'],rows.map(([key,r])=>[key,r.plain,r.reworded,r.both_correct,r.identical]))}
     <h3>Separate interview tests</h3>
     <p>The reply test used 143,773 participant tokens from 256 held-out interviews. On this test <code>base</code> scored 4.1896 nats per token and <code>main</code> scored 4.2617. The literal-excerpt and supplied-summary tests used 128 held-out writer interviews, not the fictional blind panel.</p>
     <h3>Limited prefix check on base</h3>
     <p>For each selected question–answer pair I supplied the question and the first eight answer tokens. I counted consecutive correct greedy predictions up to the first error, with at most 32 withheld tokens. The columns are nested counts.</p>
     ${table(['Sample','Pairs','≥ 1 token','≥ 4 tokens','≥ 8 tokens'],Object.entries(data.prefix_check.samples).map(([key,r])=>[key,r.pairs,r.at_least[1],r.at_least[4],r.at_least[8]]))}
     <p>The check required the question and first 40 answer tokens to fit one window. It excluded repeated openings across samples. Other prefixes, sampling strategies and <code>main</code> remain untested by this check. There is no differential privacy guarantee.</p>
     <h3>Compute for the two synthetic runs</h3>
     <p>Each ran on one NVIDIA H200. The full 12,000- and 2,500-update loops took 1,411.46 and 353.63 seconds. Reference preparation took another 114.09 seconds. These figures exclude parent training, other experiments, setup and final evaluation. <a href="/compute.json">Compute record</a>.</p>`,
    refs,
  ];
  document.body.innerHTML = pages.map((content,i)=>`<article class="sheet"><div class="running"><span>${title}</span><span>${report?'Technical report':'Methods and results'}</span></div><div class="content">${content}</div><div class="folio"><a href="${host}">extraction.mercuriusdream.com</a><span>${i+1} / ${pages.length}</span></div></article>`).join('');
  for (const p of document.querySelectorAll('.content > p')) {
    p.innerHTML = p.innerHTML.replace(/\[(\d+)(?:, (\d+))?\]/g, (_, a, b) =>
      '[' + [a, b].filter(Boolean).map(n => `<a href="#ref-${n}">${n}</a>`).join(', ') + ']');
  }
  for (const link of document.links) {
    const href = link.getAttribute('href');
    if (href.startsWith('/') || href.startsWith('#cite-')) link.href = new URL(href, host);
  }
  await document.fonts.ready;
  return [...document.querySelectorAll('.sheet')].map(sheet => Math.floor(sheet.querySelector('.folio').getBoundingClientRect().top - sheet.querySelector('.content').getBoundingClientRect().bottom));
}
