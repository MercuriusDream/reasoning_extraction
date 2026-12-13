// Print the report and its technical supplement against a local preview.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';

const root = fileURLToPath(new URL('../', import.meta.url));
const origin = process.env.EXTRACTION_TEST_URL ?? 'http://127.0.0.1:8000';
const get = name => JSON.parse(readFileSync(root + name));
const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const kind of ['report', 'supplement']) {
    const page = await browser.newPage({ reducedMotion: 'reduce', colorScheme: 'light' });
    await page.goto(`${origin}/`);
    await page.emulateMedia({ media: 'print' });
    await page.addStyleTag({ path: root + 'scripts/publication.css' });
    const sizes = await page.evaluate(compose, { kind, data: get('training.json'), losses: get('losses.json') });
    console.log(kind, 'space before footer (px):', sizes);
    if (sizes.some(n => n < 14)) throw new Error('Publication overflow');
    await page.pdf({ path: root + kind + '.pdf', preferCSSPageSize: true, printBackground: true, tagged: true, outline: true });
    await page.close();
  }
} finally {
  await browser.close();
}

async function compose({ kind, data, losses }) {
  const host = 'https://extraction.mercuriusdream.com/';
  const hf = 'https://huggingface.co/MercuriusDream/reasoning_extraction';
  const snapshot = `${hf}/blob/a779fd254c76885e374852915760b19157df1f23`;
  const title = 'Your Thoughts in AI';
  const report = kind === 'report';
  document.title = report ? title : `${title}: Methods and Results`;
  // Print every view, even when the web reader has selected a single panel.
  document.querySelectorAll('.switcher > [hidden]').forEach(view => { view.hidden = false; });
  const html = selector => document.querySelector(selector).outerHTML;
  const table = (headers, rows) => `<table><thead><tr>${headers.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr>${row.map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const number = n => n.toLocaleString('en-US');
  const seconds = (n, digits = 2) => n.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const author = '<p class="byline">mercuriusdream &nbsp; · &nbsp; Independent research &nbsp; · &nbsp; 13 December 2026</p>';
  const refs = `<h2 id="references">References</h2>${html('.refs')}
    <h3>How to cite this work</h3>
    <p>mercuriusdream. (2026). <cite>Your Thoughts in AI</cite>. Independent technical report, December 13. <a href="${host}">extraction.mercuriusdream.com</a> · <a href="/references.bib">BibTeX</a></p>
    <h3>Reports and model release</h3>
    <p><a href="/report.pdf">Research report (PDF)</a> · <a href="/supplement.pdf">Methods and results (PDF)</a> · <a href="${hf}">Model weights</a></p>
    <p><a href="/deep-dive/">Deep dive</a> (<a href="/deep-dive.pdf">PDF</a>) · <a href="/model-card/">Model card</a> (<a href="/model-card.pdf">PDF</a>) · <a href="${snapshot}/selection.json">Selection record</a> · <a href="${snapshot}/evaluation.json">Evaluation record</a></p>
    <p class="note">I used the public corpus under CC BY 4.0 [2]. I conducted the model research independently of Anthropic and take responsibility for the analysis here.</p>`;

  const dev = data.development.runs;
  const blind = data.blind;
  const rows = Object.entries(blind.released);
  const pairs = blind.plain_pairs + blind.reworded_pairs;
  const both = blind.released.main.both_correct;
  const one = blind.main_correct_answers - 2 * both;
  const groups = [['direct', 'Direct'], ['near', 'Similar'], ['extra', 'Three sentences']];
  // The pinned evaluation [10] reports participant loss in retention.comparison.fresh_by_role.
  const replyDelta = { base: '0.0000', 'plain-control': '+0.0600', 'tight-kl': '+0.0808', main: '+0.0721', 'unpinned-rep1': '+0.3565' };
  const groupRows = Object.entries(blind.group_successes).map(([key, counts]) => {
    const correct = groups.map(([group]) => counts[group]);
    const total = correct.reduce((sum, n) => sum + n, 0);
    const rule = key === 'word_overlap';
    if (total !== (rule ? blind.control_correct_pairs[key] : blind.released[key].both_correct)) {
      throw new Error(`Inconsistent blind totals for ${key}`);
    }
    return [rule ? 'Word overlap' : key, ...correct, total, `${(100 * total / pairs).toFixed(2)}%`, rule ? '—' : replyDelta[key]];
  });

  // main, blind.by_group in [10]: target, opposite, extra, nonspan, paired_literal.
  const outcomes = { direct: [353, 121, 0, 38, 226], near: [241, 106, 0, 165, 143], extra: [123, 120, 104, 165, 155] };
  const outcomeRows = groups.map(([key, label]) => [label, ...outcomes[key], blind.group_successes.main[key]]);
  const totals = outcomeRows[0].slice(1).map((_, i) => outcomeRows.reduce((sum, row) => sum + row[i + 1], 0));
  if (totals[0] !== blind.main_correct_answers || totals.at(-1) !== both ||
      outcomeRows.some(row => row.slice(1, 5).reduce((sum, n) => sum + n, 0) !== 2 * blind.pairs_per_group)) {
    throw new Error('Answer counts disagree with the blind panel');
  }
  const stages = report ? [] : (await fetch('/compute.json').then(r => r.json())).stages;
  const computeRow = (label, runs) => {
    const sum = key => runs.reduce((total, stage) => total + stage[key], 0);
    return [label, `${number(sum('selected_step'))} / ${number(sum('scheduled_steps'))}`,
      number(sum('supervised_target_tokens')), number(sum('kl_scored_target_tokens')),
      seconds(sum('training_loop_seconds')), seconds(sum('reference_precompute_seconds')),
      runs.length === 1 ? number(runs[0].peak_pytorch_allocation_mib) : '—'];
  };

  const pages = report ? [
    `<h1>${title}</h1><p class="title-line">Training a small language model on interviews about AI</p>${author}
     <h3>Abstract</h3>
     <p>I trained a 97.6-million-parameter English language model on public interviews from the Anthropic Institute [1, 2]. I wanted to know whether a model that recognizes a reply can also quote the sentence that answers a particular question.</p>
     <p>Continued language training cut loss on held-out replies from 4.415 to 3.996 nats per token. After training on summaries and excerpts, the model matched all 128 supplied summaries to the right replies. It failed all 128 reworded requests for an exact excerpt.</p>
     <p>I then trained on fictional passages with two questions apiece. My selected model answered both questions correctly on 162 of 768 test pairs (21.09%). A rule that counted shared words solved 412 of 768 (53.65%).</p>
     <h3>Figure 1. Predicting a reply</h3>
     <div id="reply-test">${html('#reply-test figure')}</div>
     <p>I scored the same 143,773 reply tokens from 256 held-out interviews at each checkpoint. The drop of 0.419 nats raised the geometric mean probability of the observed tokens by a factor of 1.52. I tested the model’s ability to match a summary to its source separately.</p>
     <p class="note"><a href="/supplement.pdf">Methods, results and measurement limits</a> · <a href="${hf}">Open weights</a></p>`,
    `<h2>1. Which interviews shaped the model?</h2>
     <p>People chose whether to take part and whether to share their conversations. I counted 187,098 public interviews across 82 language codes [2]. I drew my training data from the 93,372 English interviews. Anthropic’s wider study includes private interviews [5, 6]. The training subset reflects the choices of English-speaking volunteers.</p>
     <p>I trained the model to predict each token in questions, replies and the markers between them. After a pilot (001), I started 002 from fresh random weights. I trained the model to predict tokens and then write summaries. I resumed next-token training in 003. For 005 I returned to that language checkpoint, bypassing the later 003 specializations and all of 004 [3].</p>
     <h3>Figure 2. Training volume and the shared test</h3>
     ${html('#exposure')}${html('#holdout')}
     <p>For 005 I drew 155,648 windows from 471,076 question–answer pairs in 32,768 new training interviews. Each window contributed 256 predictions. Repeated words count each time they appear.</p>
     <h3>What I held fixed</h3>
     <p>I used a 12-layer decoder with Block AttnRes [7], a 16,384-entry tokenizer, a 256-token context and an adaptation of MuonClip [8]. At each 005 stage I chose the first checkpoint with the lowest validation loss [4]. I reserved the test sets for evaluation.</p>`,
    `<h2>2. Recognizing a reply and copying it</h2>
     <p>After language training, I taught the model to copy excerpts, then to write summaries and cite evidence. Other models judged pairs of candidate answers. I used those judgments to shift probability toward the preferred answer through direct preference optimization (DPO) [9]. I call the resulting checkpoint <code>base</code>.</p>
     <h3>Figure 3. Ranking replies and generating excerpts</h3>
     <p>I held the question and a machine-written summary fixed. I scored that summary against the original reply and three alternatives. The model passed when the original reply gave the highest mean log probability per summary token.</p>
     ${html('#matching')}
     <p>For the next test I asked the model to quote 6 to 18 words and stop. I required an exact match, including case, punctuation and spacing. I tried two ways of asking on the same 128 replies.</p>
     ${html('#wording')}
     <p>An exact excerpt from the start of a reply passed even when it missed the point. I needed a test where changing the question changed the only acceptable sentence.</p>`,
    `<h2>3. How I chose a checkpoint</h2>
     <p>I used only fictional passages for this training. I paired each passage with two questions that required different sentences. The model had to return both sentences exactly. I set aside 1,024 plain and 1,024 varied pairs for development.</p>
     <p>I started two runs from <code>base</code>. I varied the instructions in one and used a single format in the control. Both had the same training budget and optimizer settings. I continued the varied run from <code>tight-kl</code> to produce <code>main</code>.</p>
     <h3>Figure 4. Development performance</h3>
     <p>I used Kullback–Leibler (KL) divergence to measure how far predictions moved from <code>base</code>. I excluded checkpoints above 0.15 for language or 0.30 for plain summaries (hollow dots). I chose the highest remaining score in each run (large dots). The second plot uses a narrower scale.</p>
     ${html('.development')}`,
    `<h2>4. Changing the question</h2>
     <p>I chose <code>main</code> before opening the blind test [10]. For each of 48 fictional scenarios I tried both ways of assigning the facts and both sentence orders. That gave me 192 passages. I tested each with one plain and three reworded instructions. Each scenario accounts for 16 of the 768 pairs.</p>
     <h3>Figure 5. Transfer to reworded instructions</h3>
     ${html('#swap')}
     <p>Did varying the instructions during training help? On 192 plain pairs, <code>tight-kl</code> solved 45 and <code>plain-control</code> solved 37. On reworded pairs the gap grew to 129 versus zero. The runs also differed in random seed and stopping point.</p>
     <h3>Why I counted pairs</h3>
     <p>Across all formats, <code>main</code> answered 717 of 1,536 questions correctly (46.68%). It got both answers right on ${both} pairs, one on ${one} and neither on ${pairs - both - one}. It repeated the same answer on 440 pairs. Those repeats already count among the pairs with one or zero correct answers.</p>
     <p>Compared with <code>base</code>, <code>main</code> improved on 26 scenarios and tied on 22. Its gain was 21.09 percentage points (95% interval: 14.06 to 28.39). I drew 10,000 bootstrap samples, resampling whole scenarios within each group so all 16 variations stayed together. The interval covers variation within this fictional test design. I tested performance on real replies separately.</p>
     <h3>Using the weights</h3>
     <p>I released five of the seven checkpoints and kept the raw transcripts private. I checked for memorized passages in <code>base</code> with one prefix length. Other prompts could still reveal training text. The model can invent text. Check quotations against the source and never attribute generated words to an interview participant.</p>
     <p class="note"><a href="/training.json">Aggregate counts</a> · <a href="${snapshot}/selection.json">Checkpoint selection</a> · <a href="${snapshot}/evaluation.json">Blind evaluation</a></p>`,
    `<h2>5. Word overlap beat every checkpoint</h2>
     <p>Always choosing the first sentence solved zero pairs. So did always choosing the last. To see how much the wording gave away, I counted the distinct lowercase ASCII words each sentence shared with the full request. I chose the highest count and took the first sentence in a tie. I verified the protocol’s SHA-256 against the evaluation record [10] before recomputing the controls.</p>
     <h3>Table 1. Pairs solved by group and change in reply loss</h3>
     <p>Each group contributes 256 pairs. Direct and similar cues appear in two-sentence passages. The third group combines an extra sentence with requests that require paraphrase or inference. Loss change measures the increase from <code>base</code> in nats per held-out reply token.</p>
     ${table(['Method', 'Direct', 'Similar', 'Three sentences', 'All', 'Rate', 'Loss change'], groupRows)}
     <p>Word overlap solved 412 of 768 pairs: 80.47% of the two-sentence cases and none of the three-sentence cases. Similar cues accounted for 198 of its 250-pair lead over <code>main</code>. With three sentences, the strongest checkpoint, <code>tight-kl</code>, solved just 13 of 256 (5.08%).</p>
     <h3>Why I kept the lower-scoring model</h3>
     <p>Continuing <code>tight-kl</code> added 30 correct pairs on development. On the blind test <code>main</code> scored one more in the direct group, 12 fewer in the similar group and one fewer with a distractor. Switching checkpoints now would turn the blind test into a second development set.</p>
     <p>I froze the shared embedding weights in both stages to preserve language prediction. The earlier <code>unpinned-rep1</code> run solved 102 more blind pairs than <code>main</code>. All 264 successes came on two-sentence passages. Its development language KL of 0.1927 exceeded my 0.15 limit.</p>
     <p>A second unpinned run solved 245 pairs, two with a distractor. It also exceeded the limit (0.2305), and reply loss rose by 0.3807 nats per token. A second pinned run solved 146 pairs and exceeded both KL limits. A controlled test of embedding freezing would keep the starting checkpoint, learning rate and penalties fixed. Here all three varied.</p>
     <p class="note"><a href="/supplement.pdf">Methods and results, S5–S6</a> · <a href="/deep-dive/">Deep dive</a> · <a href="/model-card/">Model card</a></p>`,
    refs,
  ] : [
    `<h1>Methods and Results</h1><p class="title-line">Technical supplement to <a href="/report.pdf"><cite>${title}</cite></a></p>${author}
     <h3>S1. Interview selection and separation</h3>
     <p>I used public release v1 [1, 2]. The wider study also covers private interviews [5, 6]. I selected 7,712 English interviews for the initial experiments and assigned 7,200 to language training in 001 and 002. I added 8,192 language-training interviews in 003. For 005 I dropped the earlier filter on question text.</p>
     ${table(['005 allocation', 'Training', 'Validation', 'Test'], [['Language', '32,768', 0, 256], ['Writer', '4,096', 128, 128], ['Preference feedback', 384, 32, 32], ['Blind summary review', 0, 0, 96], ['Online experiments', '4,096', 256, 512], ['Total', '41,344', 416, '1,024']])}
     <p>The two online experiments shared a roster. I counted those interviews once and left both experiments’ updates out of <code>base</code>. I kept interview IDs separate across splits. Different IDs can still belong to the same person. After normalization, 190 of 3,800 fresh language answers also appeared in training or earlier inventories.</p>
     <h3>S2. Architecture and optimizer</h3>
     <p>The decoder has 97,573,632 parameters in 12 layers of width 768. Each layer has 12 attention heads and a 2,048-wide SwiGLU hidden layer. I used rotary positions and a 256-token context. I fitted a byte-level BPE tokenizer with 16,384 entries on the original training text and froze it. The input and output embeddings share weights.</p>
     <p>Block AttnRes [7] groups the layers into four blocks of three. I ramped up the scale in the initial run. The 005 continuation inherited the learned routing. I adapted MuonClip [8] to dense multi-head attention. All heads stayed below the clipping threshold of 100 throughout the recorded 005 stages, so the clipping rule stayed inactive.</p>`,
    `<h2>S3. The checkpoints behind base</h2>
     <p>Multiply updates by batch size and 256 targets per window to recover each run’s training volume. I scored all four runs on the same 4,096 question, reply and marker targets. Excluding the separate 001 pilot leaves 50,855,936 training targets before replay.</p>
     ${table(['Run', 'Updates', 'Batch', 'Targets', 'Test (nats/target)'], Object.entries(data.language.runs).map(([key, r]) => [key, number(r.updates), r.batch, number(r.targets), r.test_nats_per_target.toFixed(5)]))}
     <h3>Validation selection and held-out tests</h3>
     ${table(['005 stage', 'Selected / run', 'Validation', 'Test', 'Seconds'], losses.charts.map(c => {
       const stage = data.foundation_005.stages[c.id];
       return [c.title, `${number(stage.best_step)} / ${number(stage.steps)}`, Math.min(...c.points.map(p => p[1])).toFixed(5), c.test.toFixed(5), seconds(stage.seconds, 3)];
     }))}
     <p>I chose the earliest update with the lowest validation loss at each stage [4]. The first three rows report cross-entropy in nats per target. I scored excerpts in midtraining and summaries in supervised fine-tuning (SFT), excluding prompts and replay. DPO reports logistic loss on 26 validation and 27 test preference pairs.</p>
     <h3>Which updates reached the released model?</h3>
     <p>In midtraining and SFT I weighted response loss at 82% and separately normalized language replay loss at 18%. Up to the selected steps I used 1,096,025 supervised targets and 1,294,848 replay targets. I selected SFT update 456 before the second pass, when I began varying instructions.</p>
     <p>For direct preference optimization (DPO) I used 331 machine-judged pairs, a frozen SFT reference and β = 0.1 [9]. The four stages contributed 14,869 selected updates. I moved language training from CPU to a Radeon AI PRO R9700 after update 325. The 70.19 minutes cover all updates and local evaluation. They exclude earlier runs, setup, teacher calls and verification.</p>
     <p class="note"><a href="/losses.json">All 50 validation observations</a> · <a href="/corpus.json">Corpus and reply losses</a> · <a href="/training.json">Training records</a></p>`,
    `<h2>S4. Development and selection</h2>
     <p>I tested both first-stage runs on 1,024 plain and 1,024 varied pairs. I required both sentences to match exactly. Both runs started from <code>base</code>. The plain-only control solved zero varied pairs at every evaluation. I began the second stage at update 10,000 of the varied run, <code>tight-kl</code>.</p>
     <h3>First stage · correct pairs by training condition</h3>
     ${table(['Update', 'Control', 'Varied', 'Update', 'Control', 'Varied'], Array.from({ length: 7 }, (_, i) => [i, i + 7].flatMap(j => {
       const point = dev['tight-kl'].points[j];
       return point ? [number(point.step), dev['plain-control'].points[j].correct, point.correct] : ['—', '—', '—'];
     })))}
     <h3>Second stage · correct pairs by format and KL relative to base</h3>
     ${table(['Update', 'Plain', 'Varied', 'Total', 'Language KL', 'Summary KL', 'Eligible'], dev.main.points.map(p => [number(p.step), p.correct - p.varied, p.varied, p.correct, p.language_kl.toFixed(4), p.summary_kl.toFixed(4), p.eligible ? 'Yes' : 'No']))}
     <p>I required language KL ≤ 0.15 and plain-summary KL ≤ 0.30. Update 2,000 scored 565 but exceeded the language limit. I chose update 1,500, the highest eligible total (560), and <a href="${snapshot}/selection.json">recorded that choice</a> before the blind test.</p>`,
    `<h2>S5. What the scores count</h2>
     <p>I ran the blind panel once on seven checkpoints [10]. I released the five below. Plain and reworded counts sum to the pairs with both answers correct. I counted identical responses separately. Repeating an answer always misses at least one target.</p>
     ${table(['Revision', 'Plain /192', 'Reworded /576', 'Both /768', 'Identical /768'], rows.map(([key, r]) => [key, r.plain, r.reworded, r.both_correct, r.identical]))}
     <p>I also tested a simpler retrieval task: copy a requested eight-word line from two lines labeled North and South. All seven checkpoints scored zero of 128 pairs.</p>
     <h3>Separate interview tests</h3>
     <p>I measured reply loss on 143,773 participant tokens in 256 held-out interviews. Loss rose from 4.1896 nats per token on <code>base</code> to 4.2617 on <code>main</code>. On 128 held-out writer interviews, the number of correctly matched replies for supplied summaries fell from 128 to 125.</p>
     <p>On the same 128 writer cases I asked twice for a literal excerpt of 6 to 18 words. I required the model to stop and preserve case, punctuation and spacing. On <code>main</code>, 20 replies passed both wordings, six passed only the ordinary request, two passed only the reworded one and 100 failed both. That gives 26 ordinary and 22 reworded successes.</p>
     <h3>Limited prefix check on base</h3>
     <p>I supplied the question and the first eight answer tokens. I counted consecutive correct greedy predictions until the first error or 32 withheld tokens. Each column includes all longer matches.</p>
     ${table(['Sample', 'Pairs', '≥ 1 token', '≥ 4 tokens', '≥ 8 tokens'], Object.entries(data.prefix_check.samples).map(([key, r]) => [key, r.pairs, r.at_least[1], r.at_least[4], r.at_least[8]]))}
     <p>I required the question and first 40 answer tokens to fit one window and excluded repeated openings across samples. I tested one prefix length and decoding rule on <code>base</code> alone. Memorization remains possible under other prompts or in <code>main</code>. This empirical check provides no formal privacy guarantee.</p>`,
    `<h2>S6. Checking the counts and timings</h2>
     <p>In the <a href="${snapshot}/evaluation.json">evaluation snapshot</a> [10], find <code>v7-varied-rep1-cool-tight</code> under <code>candidates</code>. This is <code>main</code>. I read the three entries in <code>blind.by_group</code> in this order: <code>direct</code>, <code>near</code>, <code>extra</code>.</p>
     <h3>What main returned on 1,536 questions</h3>
     <p>The first four counts divide 512 answers per group into the target, the other question’s target, the extra sentence and text outside the passage. The final two columns count pairs out of 256: two literal excerpts, then two correct answers.</p>
     ${table(['Group', 'Target', 'Other', 'Extra', 'No span', 'Both literal', 'Both correct'], [...outcomeRows, ['Total', ...totals]])}
     <p>For each group, read the first four counts from <code>outcomes</code> and the last two from <code>paired_literal</code> and <code>paired</code>. Of 524 pairs with two literal excerpts, 362 still failed (69.08%). The three-sentence group alone accounts for 155 − 12 = 143 such failures.</p>
     <p>Each successful pair contributes two correct answers. That leaves 717 − 2 × 162 = 393 pairs with one correct answer and 768 − 393 − 162 = 213 with neither. Recomputing the interval in §4 requires the scores for all 48 scenarios. The scenario scores preserve variation within each group.</p>
     <h3>Compute for the two runs leading to main</h3>
     <p>I used one NVIDIA H200 per run with FP32 parameters and BF16 autocast. I counted supervised response tokens and positions scored for language and summary KL separately. Peak MiB measures PyTorch allocation. Prep covers reference generation.</p>
     ${table(['Stage', 'Selected / run', 'Response tokens', 'KL positions', 'Loop (s)', 'Prep (s)', 'Peak MiB'], [...stages.map(s => computeRow(s.revision, [s])), computeRow('Total', stages)])}
     <p>The loops include development checks and 3,000 updates past selection. Total time was 1,765.09 + 114.09 = 1,879.18 seconds (31.32 minutes). I excluded parent training, other runs, setup, step-zero evaluation, export and final tests. I report elapsed time for these runs. The separate FLOP estimates in the deep dive cover language training.</p>
     <p class="note"><a href="/compute.json">Compute record</a> · <a href="/training.json">Training and test counts</a> · <a href="/report.pdf">Research report, §5</a> · <a href="/deep-dive/">Deep dive</a> · <a href="/model-card/">Model card</a></p>`,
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
