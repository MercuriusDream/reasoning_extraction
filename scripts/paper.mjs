// All marks and text are emitted at build time. The browser adds inspection, not data.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path,root),'utf8');
const {models,controls} = JSON.parse(read('comparisons.json'));
const {variants} = JSON.parse(read('precision.json'));
const esc = Bun.escapeHTML;
const native = 'https://huggingface.co/MercuriusDream/reasoning_extraction-native-gguf';
const domain = 'https://extraction.mercuriusdream.com/';
const names = {base:'Base','plain-control':'Plain','tight-kl':'Tight KL',main:'Main','unpinned-rep1':'Unpinned',word_overlap:'Overlap', first:'First', last:'Last'};
const formats = {f32:'FP32', f16:'FP16', q8_0:'Q8_0', fp8:'FP8', q6_k:'Q6_K', q4_0:'Q4_0'};
const all = [...models, ...['word_overlap','first','last'].map(id=>({id,...controls[id]}))];
const pct = (v,n) => (100*v/n).toFixed(1)+'%';
const rowName = name => names[name] || formats[name] || name;
const mark = (n,d) => Number((100*n/d).toFixed(4));
const label = (i) => String(i).padStart(2,'0');
export const title = 'When copying is not answering';
export const subtitle = 'Paired tests of evidence selection in a 97.6-million-parameter language model';
export const abstract = [
  'For each fictional passage, I asked reasoning_extraction two questions that called for different sentences. My development-selected checkpoint (main) copied valid spans for both questions on 524 of 768 pairs, but returned both requested sentences on only 162 (21.09%). Its gain over the baseline (base) was 21.09 percentage points (95% scenario-bootstrap interval 14.06–28.39).',
  'A word-overlap rule solved 412 pairs. The highest-scoring checkpoint (unpinned-rep1) solved 264, yet failed on every three-sentence pair and exceeded a development limit on language drift. I separate copying from assignment, measure how rankings change with the test mix and compare six storage formats on a second, public set of 24 passages.'
];
export const paperRefs = () => {
  const authors = ['Rajpurkar, P., et al.', 'Jia, R., & Liang, P.', 'Gardner, M., et al.', 'Ribeiro, M. T., et al.', 'Gao, T., et al.', 'DeYoung, J., et al.'];
  return read('docs/paper/literature.bib').split('@inproceedings{').slice(1).map((entry,i)=>{
    const field = key => entry.match(new RegExp('\\n +'+key+' = "([^"]+)"'))[1].replace(/[{}]/g,'');
    return `<li id="ref-${11+i}"><a class="n" href="#related">[${11+i}]</a><div>${authors[i]} (${field('year')}). <a href="${field('url')}"><cite>${esc(field('title'))}</cite></a>. ACL Anthology.</div></li>`;
  }).join('\n');
};
export function pairs(home = false) {
  const rows = (home ? all.slice(0,6) : all).map(({id, overall:o})=>{
    const counts = [o.paired, o.exact - 2*o.paired, o.pairs - o.exact + o.paired];
    const detail = `${rowName(id)} · ${counts[0]} both, ${counts[1]} one, ${counts[2]} neither. ${pct(o.exact,1536)} of questions, ${pct(o.paired,768)} of pairs correct.`;
    return `<div data-series="${id}" data-detail="${detail}"><span>${rowName(id)}</span><span class="band" aria-hidden="true">${counts.map(n=>`<i style="width:${mark(n,768)}%"></i>`).join('')}</span>${counts.map(n=>`<span>${n}</span>`).join('')}</div>`;
  });
  return `<div class="partitions"><div class="key6"><span>Method</span><span></span><span>Both</span><span>One</span><span>Neither</span></div>${rows.join('\n')}</div>`;
}
export const overview = () => `<figure class="study-plot overview6" aria-label="Pairs by number of correct answers">${pairs(true)}<figcaption>Each bar covers 768 pairs. Overlap picks the sentence with the most words in common with the request. <a href="/paper/#controls">Compare the rules</a>.</figcaption></figure>`;
function grid(columns, rows, descriptor, key = '') {
  return `<table class="score6" aria-label="${esc(descriptor)}"><thead><tr><th scope="col">${key || 'Method'}</th>${columns.map(([name])=>`<th scope="col">${name}</th>`).join('')}</tr></thead><tbody>${rows.map(([id, values, more])=>{
    const detail = more || `${rowName(id)} · ` + values.map((v,i)=>`${columns[i][0]}: ${v}/${columns[i][1]} (${pct(v,columns[i][1])})`).join(' · ');
    return `<tr data-series="${id}" data-detail="${esc(detail)}"><th scope="row">${rowName(id)}</th>${values.map((v,i)=>`<td style="--size:${mark(Math.abs(v),columns[i][1])}%">${v}</td>`).join('')}</tr>`;
  }).join('')}</tbody></table>`;
}
function intervals(){
  return `<div class="intervals">${models.slice(1).map(({id, overall:o})=>{
    const {delta,ci95:[low,high]}=o.vs_base.paired;
    const s = v=>(v*100).toFixed(2);
    return `<div data-series="${id}" data-detail="${rowName(id)} · ${o.vs_base.scenario_sign.improved} scenarios improved, ${o.vs_base.scenario_sign.tied} tied out of 48. ${o.paired} more pairs than base."><span>${rowName(id)}</span><span class="whisker" aria-hidden="true"><i style="left:${200*low}%;width:${200*(high-low)}%"></i><b style="left:${200*delta}%"></b></span><span>${s(delta)} [${s(low)}, ${s(high)}]</span></div>`;
  }).join('')}</div>`;
}
function mix(){
  const values = models.map(({id,groups:g})=>[id,(g.direct.paired+g.near.paired)/2,g.extra.paired]);
  const y = v => 172 - v*1.12;
  const lines = values.map(([id,a,b],i)=>`<path d="M36 ${y(a)}L386 ${y(b)}" class="curve-${i}" fill="none" stroke-width="2.6"><title>${rowName(id)}: ${pct(a,256)} to ${pct(b,256)}</title></path>`).join('');
  return `<div class="mix6"><svg viewBox="0 0 405 206" role="img" aria-label="As the share of three-sentence pairs rises, Tight KL overtakes Unpinned at 79.84 percent."><g fill="currentColor" font-size="13"><text x="1" y="33">50%</text><text x="10" y="175">0%</text><text x="36" y="196">0%</text><text x="211" y="196" text-anchor="middle">Extra share</text><text x="386" y="196" text-anchor="end">100%</text></g>${lines}<path class="marker6" d="M0 12V175" stroke="currentColor" opacity=".55" transform="translate(152.667,0)"/></svg>
  <label class="adjust6" hidden><input type="range" min="0" max="3000" value="1000" aria-label="Share of three-sentence pairs"><span>Three-sentence pairs</span><output>33.33%</output></label>
  <div class="mix-list">${values.map(([id,a,b],i)=>`<div data-ends="${a},${b}" class="curve-${i}"><span>${rowName(id)}</span><b>${((2*a+b)/768*100).toFixed(2)}%</b></div>`).join('')}</div></div>`;
}
const score = (branch,fmt) => variants.find(row=>row.branch===branch && row.format===fmt);
const median = values => values.toSorted((a,b)=>a-b)[Math.floor(values.length/2)];
function sizes(){
  return grid([['MB',400],['Error %',8],['Flips',20],['Pairs',48]],Object.entries(formats).map(([fmt,name])=>{
    const r=score('main',fmt), mb=(r.bytes/1e6).toFixed(2);
    return [fmt,[mb,(100*r.relative_l2).toFixed(3),r.changed,r.exact_pairs],`${name} · ${mb} MB. ${r.changed} of ${r.positions.toLocaleString('en-US')} decisions changed. ${r.lost} answers lost, ${r.gained} gained. Median forward pass ${median(r.prefill_ms).toFixed(2)} ms.`];
  }),'Storage and drift on main','Format');
}
function precision(metric,max,desc){
  return grid(models.map(m=>[rowName(m.id),max]),Object.keys(formats).map(fmt=>{
    const vals=models.map(m=>score(m.id,fmt)[metric]);
    return [fmt,vals,`${formats[fmt]} · ${desc}: `+models.map((m,i)=>`${rowName(m.id)} ${vals[i]}`).join(', ')+'.'];
  }),desc,'Format');
}
function downloads(){
  return `<details class="download6" id="downloads"><summary>Choose a reasoning_extraction branch and precision</summary><p>Use the <a href="${native}#run-locally">native CPU runner</a>. FP8 needs the separate tokenizer. These files do not load directly in stock LM Studio. <a href="${native}#lm-studio">Use the optional MCP tool</a>.</p>${models.map(({id})=>`<div><strong>${id}</strong>${variants.filter(v=>v.branch===id).map(v=>`<a href="${native}/blob/main/${v.file}" aria-label="${id} ${formats[v.format]} on Hugging Face">${formats[v.format]}</a>`).join('')}</div>`).join('')}</details>`;
}
let num = 0;
function figure(title,body,caption,id){
  const i=++num;
  return `<figure class="study-plot" id="${id || 'fig-'+i}" aria-labelledby="fig-title-${i}"><div class="plot-heading" id="fig-title-${i}"><span>Figure ${i}</span> ${title}</div>${body}<figcaption>${caption}</figcaption></figure>`;
}
function extras(key){
  switch(key){
    case 'problem':return figure('How many questions did each method answer?',pairs(),'Pairs with both, one or neither answer exact. Each row sums to 768. Plain is the fixed-instruction control. First, Last and Overlap are deterministic rules.','glance');
    case 'controls':return figure('Copying, answering and switching targets',grid([['Copied',1536],['Exact',1536],['Paired',768]],all.map(({id,overall:o})=>[id,[o.strict,o.exact,o.paired]]),'Literal and exact answers versus pairs'),'Valid spans and exact answers out of 1,536 requests; solved pairs out of 768. Bars show the fraction of the relevant denominator.');
    case 'strata':return figure('Where the ranking changes',grid([['Direct',256],['Near',256],['Extra',256]],all.slice(0,6).map(({id,groups:g})=>[id,[g.direct.paired,g.near.paired,g.extra.paired]]),'Pairs by scenario group'),'Exact pairs out of 256 per column. Extra combines a third sentence with a change in question difficulty.')+figure('Changing the mix of questions',mix(),'Weighted pair accuracy, splitting the remaining share equally between direct and near. At the original one-third share, Unpinned leads. At 80%, Tight KL leads by 0.04 percentage points.','sensitivity');
    case 'assignment':return figure('Correct answers gained over a random swap',grid([['Direct',180],['Near',180],['Extra',180]], models.map(({id,groups:g})=>{
      const vals=['direct','near','extra'].map(k=>(g[k].exact-g[k].outcomes.opposite_sentence)/2);
      return [id,vals,`${rowName(id)} · Net gain on 512 requests per group: ${vals.map(v=>pct(v,512)).join(', ')} of requests, respectively.`];
    }),'Expected additional correct answers').replace('class="score6"','class="score6 signed6"'),'Each column covers 512 requests. A negative value favors the random swap. Shading shows magnitude from 0 to 180 answers, not direction.');
    case 'interventions':return figure('The same displays in four formats',grid([['Plain',192],['Before',192],['After',192],['Record',192],['All',192]],models.map(({id,formats:f,overall:o})=>[id,[f.plain.paired,f.before.paired,f.after.paired,f.record.paired,o.paired_in_all_formats]]),'Formats and intersection'),'Each column counts passes out of 192. All is the intersection of the four sets of successful displays, not their average.')+figure('Success under two interventions',grid([['Order',384],['Facts',384],['All eight',192]],models.map(({id,overall:o})=>[id,[o.both_orders,o.both_assignments,o.all_eight]]),'Interventions'),'Order and Facts require four exact answers out of four per test (384 tests each). All eight requires both interventions jointly (192 tests).');
    case 'uncertainty':return figure('Gain over the baseline checkpoint',intervals(),'Percentage points, 0–50 from left to right. Dots show estimates and bars show 95% stratified scenario-bootstrap intervals. These are differences from Base, not intervals for differences between continuations.');
    case 'compression':return figure('What changes when I compress main?',sizes(),'File size in decimal MB, relative weight error in percent, changed decisions out of 1,342 and exact pairs out of 48. Bar scales: 400 MB, 8%, 20 changes and 48 pairs. FP8 excludes the separate 1.15 MB tokenizer; GGUF includes it.','sizes')+downloads();
    case 'drift':return figure('Next-token decisions that changed',precision('changed',64,'Changed decisions'),'Differences from the FP32 prediction for the same checkpoint and prefix, out of 1,342. Shading spans 0–64 changes.')+figure('Exact pairs on the open test',precision('exact_pairs',48,'Pairs with both sequences exact'),'Pairs out of 48 with every requested token and stop correct. This is a new test of compression, not a rerun of the 768-pair panel.')+figure('Choosing between supplied sentences',precision('ranked_pairs',48,'Correctly ranked pairs'),'Pairs out of 48 on which the correct sentence has lower average token loss for both questions. The model is given the two options.');
    default:return '';
  }
}
export function manuscript(){
  num=0;
  const bib=read('references.bib');
  const updated=bib.split('@inproceedings{rajpurkar-etal-2016-squad,')[0].trimEnd()+'\n\n'+read('docs/paper/literature.bib').trim()+'\n';
  if (updated !== bib) {
    if(process.argv.includes('--check')) throw Error('Stale references.bib');
    writeFileSync(new URL('references.bib',root),updated);
  }
  const order=[1,0,2,3,4,5,6,7,16,8,9,10,11,14,17,18,13,15,12];
  const files=readdirSync(new URL('docs/paper/',root)).filter(f=>f.endsWith('.md')).sort();
  if(files.length!==order.length) throw Error('Unexpected manuscript');
  const sections=order.map(i=>{
    const file=files[i];
    const source=read('docs/paper/'+file).replace(/<!--[^]*?-->/g,'').trim();
    const [,heading,text]=source.match(/^# (.+?)\n\n([\s\S]+)$/);
    const id=file.slice(3,-3);
    const html=Bun.markdown.html(text.replace(/^## /gm,'### '),{noHtml:true});
    return {id,title:esc(heading),body:html+extras(id),md:`## ${heading}\n\n${text.replace(/^## /gm,'### ')}`};
  });
  const data = `I used AI assistance to draft and check the analysis, code and public probes. This is an independent working paper, not an Anthropic publication. The [evaluation record](https://huggingface.co/MercuriusDream/reasoning_extraction/blob/main/evaluation.json) and [protocol](https://huggingface.co/MercuriusDream/reasoning_extraction/blob/main/protocol.json) support the comparisons. I publish [aggregate counts](${domain}comparisons.json), [precision measurements](${domain}precision.json), [code and open probes](${native}) and the [bibliography](${domain}references.bib). The sealed prompts and individual responses are withheld. The open probes and measurements support a separate, reproducible precision check.`;
  sections.push({id:'availability',title:'Data and code availability',body:Bun.markdown.html(data),md:'## Data and code availability\n\n'+data});
  const md=`# ${title}\n\n${subtitle}\n\nmercuriusdream · 13 December 2026 · Independent working paper\n\n[Illustrated paper](${domain}paper/) · [PDF](${domain}paper.pdf)\n\n## Abstract\n\n${abstract.join(' ')}\n\n${sections.map(s=>s.md).join('\n\n')}\n`;
  if(process.argv.includes('--check')){if(read('paper.md')!==md)throw Error('Stale paper.md');}
  else writeFileSync(new URL('paper.md',root),md);
  return sections;
}
