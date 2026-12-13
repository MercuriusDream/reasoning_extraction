// Only the pinned model URL crosses the network. The interview lives in this tab.
const find = selector => document.querySelector(selector);
const form = find('.dock form'), question = find('#question'), turns = find('.turns');
const submit = find('.ask-submit'), stop = find('.ask-stop'), reset = find('.ask-reset');
const unload = find('.ask-unload'), progress = find('progress'), engine = find('.engine');
const pick = find('.ask-file'), fileInput = find('input[type=file]');
const status = find('.ask-status'), starters = find('.prompts'), welcome = find('.welcome');
const transcript = find('.transcript'), settings = find('#settings'), toggle = find('.show-settings');
const url = find('#weight-file').href;
const fallback = 'Couldn’t start WebGPU. Try a browser with hardware acceleration or save the weights for later.';
const compact = matchMedia('(max-width: 60rem), (max-height: 38rem)');
const supported = !!navigator.gpu && !!crypto.subtle;
const parameters = [...settings.querySelectorAll('input[type=range]')];
const exchanges = [];
let model = null, job = null;

function showSettings(open) {
  if (settings.open) settings.close();
  if (open) {
    if (compact.matches) settings.showModal();
    else settings.setAttribute('open','');
  }
  toggle.setAttribute('aria-expanded', String(open));
}
toggle.addEventListener('click', () => showSettings(!settings.open));
compact.addEventListener('change', () => showSettings(supported && !compact.matches));
settings.addEventListener('close', () => toggle.setAttribute('aria-expanded', String(settings.open)));
settings.addEventListener('click', event => {
  if (settings.matches(':modal') && event.clientX < settings.getBoundingClientRect().left) settings.close();
});
find('.close-settings').addEventListener('click', () => {showSettings(false); toggle.focus();});
function syncParameters() {
  for (const input of parameters) input.previousElementSibling.value = input.value;
}
for (const input of parameters) input.addEventListener('input', syncParameters);
find('.defaults').addEventListener('click', () => {
  for (const input of parameters) input.value = input.defaultValue;
  syncParameters();
});
find('.save-weights').href = url;

function refresh() {
  const busy = !!job, started = exchanges.length > 0;
  submit.textContent = model ? 'Ask' : 'Download & ask · 56 MB';
  submit.classList.toggle('download', !model);
  submit.hidden = busy;
  stop.hidden = !busy;
  for (const button of starters.children) {
    button.disabled = busy;
    button.setAttribute('aria-pressed', String(button.dataset.question === question.value));
  }
  question.setAttribute('aria-label', started ? 'Your follow-up' : 'Your question');
  question.placeholder = started ? 'Ask a follow-up…' : 'Ask a question in English…';
  question.readOnly = busy;
  reset.disabled = busy || (!started && !question.value);
  pick.hidden = busy || !!model;
  unload.hidden = busy || !model;
  find('.load-hint').hidden = !!model;
  engine.textContent = 'WebGPU · ' + (model ? 'Ready on this device' : busy ? 'Loading…' : 'Not loaded');
  for (const control of [...parameters,find('.defaults'),...turns.querySelectorAll('.ask-again')]) control.disabled = busy;
  if (!busy) progress.hidden = true;
}

for (const button of starters.children) {
  button.dataset.question = button.lastElementChild.textContent;
  button.setAttribute('aria-label', `${button.firstElementChild.textContent}: ${button.dataset.question}`);
  button.addEventListener('click', () => {
    question.value = button.dataset.question;
    refresh();
    question.focus();
  });
}
question.addEventListener('input', refresh);
function clear() {
  exchanges.length = 0;
  turns.replaceChildren();
  welcome.hidden = false;
  question.value = '';
  status.textContent = '';
  refresh();
  transcript.scrollTop = 0;
  question.focus();
}
reset.addEventListener('click', clear);
unload.addEventListener('click', () => {
  if (settings.matches(':modal')) showSettings(false);
  model?.device.destroy();
  model = null;
  clear();
  status.textContent = 'Interview cleared. Weights released from the GPU.';
});
stop.addEventListener('click', () => job?.abort());
pick.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => {
  const file = fileInput.files[0];
  fileInput.value = '';
  if (!file) return;
  if (settings.matches(':modal')) showSettings(false);
  run({file});
});
form.addEventListener('submit', event => {event.preventDefault(); run({});});
question.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    form.requestSubmit();
  }
});

async function prepare(file, signal) {
  status.textContent = 'Checking WebGPU…';
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) throw Error(fallback);
  const [{weights,unpack,sample},{decoder}] = await Promise.all([
    import('./interview-model.js'), import('./interview-gpu.js')
  ]);
  signal.throwIfAborted();
  status.textContent = file ? 'Checking your weight file…' : 'Downloading weights from Hugging Face…';
  progress.value = 0;
  progress.hidden = !!file;
  const data = await weights(url,file,signal,n => {progress.value = n;});
  signal.throwIfAborted();
  progress.hidden = true;
  status.textContent = 'Weights verified. Preparing the decoder…';
  const parsed = unpack(data);
  const device = await adapter.requestDevice();
  try {
    device.pushErrorScope('out-of-memory');
    device.pushErrorScope('validation');
    const step = await decoder(device,parsed);
    const invalid = await device.popErrorScope(), oom = await device.popErrorScope();
    if (invalid || oom) throw Error('Could not prepare this GPU. Free some graphics memory or try another browser.');
    signal.throwIfAborted();
    model = {device,step,sample,codec:parsed.codec};
    device.lost.then(() => {
      if (model?.device !== device) return;
      model = null;
      const message = 'WebGPU disconnected. Load the weights again to continue.';
      job?.abort(Error(message));
      status.textContent = message;
      refresh();
    });
  } catch (error) {device.destroy(); throw error;}
}

function turn(text) {
  const node = document.createElement('div');
  node.className = 'turn';
  node.tabIndex = -1;
  node.setAttribute('role','group');
  // Insert only static markup. Both question and generated reply are plain text.
  node.innerHTML = `<p class="question" dir="auto"></p><span class="speaker">Generated by reasoning_extraction</span>
    <p class="answer" dir="auto"></p><div class="turn-actions" hidden>
      <button type="button" class="copy">Copy</button><button type="button" class="ask-again">Ask again</button><span></span>
    </div>`;
  node.querySelector('.question').textContent = text;
  const answer = node.querySelector('.answer'), copy = node.querySelector('.copy');
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(answer.textContent);
      copy.textContent = 'Copied';
      setTimeout(() => {copy.textContent = 'Copy';}, 1500);
    } catch {status.textContent = 'Copy unavailable. Select the reply to copy it manually.';}
  });
  node.querySelector('.ask-again').addEventListener('click', () => run({retry:true}));
  return {node,answer};
}

async function run({file,retry=false}) {
  if (job) return;
  const last = exchanges.at(-1);
  const text = retry ? last.text : question.value.trim();
  if (!file && (!text || /<\|(?:pad|q|a|summary|end)\|>/.test(text))) {
    status.textContent = 'Enter a question without reserved model markers.';
    question.focus();
    return;
  }
  const temperature = find('#temperature').valueAsNumber;
  const topK = find('#top-k').valueAsNumber;
  const limit = find('#limit').valueAsNumber;
  job = new AbortController();
  const {signal} = job;
  refresh();
  stop.focus({preventScroll:true});
  let draft;
  try {
    if (!model) await prepare(file,signal);
    if (file) {status.textContent = 'Weights ready. Ask a question.'; return;}
    const {codec,step,sample} = model;
    const current = [1,...codec.encode(text),2];
    if (current.length > 192) throw Error('Try a shorter question. This one exceeds the 192-token input limit.');
    const prior = exchanges.slice(0,exchanges.length-Number(retry));
    let ids = current, kept = 0;
    for (const item of prior.reverse()) {
      if (ids.length + item.tokens.length > 192) break;
      ids = item.tokens.concat(ids);
      kept++;
    }
    draft = turn(text);
    if (retry) last.node.hidden = true;
    else question.value = '';
    welcome.hidden = true;
    turns.append(draft.node);
    transcript.scrollTop = transcript.scrollHeight;
    status.textContent = 'Reading the question…';
    let logits;
    for (let i=0; i<ids.length; i++) {
      signal.throwIfAborted();
      logits = await step(ids[i],i,i===ids.length-1);
    }
    status.textContent = 'Generating on this device…';
    const output = [];
    for (let i=0; i<limit; i++) {
      signal.throwIfAborted();
      const token = sample(logits,Math.random(),temperature,topK);
      if (token===3 || token===4) break;
      output.push(token);
      const follow = transcript.scrollHeight - transcript.scrollTop - transcript.clientHeight < 48;
      draft.answer.textContent = codec.decode(output);
      if (follow) transcript.scrollTop = transcript.scrollHeight;
      if (i+1<limit) logits = await step(token,ids.length+i);
    }
    signal.throwIfAborted();
    const answer = codec.decode(output).trim();
    if (!answer) throw Error('The model stopped without an answer. Try a different question.');
    draft.answer.textContent = answer + (output.length===limit ? ' …' : '');
    if (retry) {exchanges.pop(); last.node.remove();}
    exchanges.push({text,node:draft.node,tokens:[...current,...output,4]});
    const actions = draft.node.querySelector('.turn-actions');
    actions.querySelector('span').textContent = `${ids.length} in · ${output.length} out · ${temperature===0 || topK===1 ? 'Greedy' : `T ${temperature} · K ${topK}`}`;
    actions.hidden = false;
    status.textContent = [output.length===limit ? `Stopped at the ${limit}-token limit.` : '',
      kept<prior.length ? `Only ${kept} prior exchanges fit in this reply’s context.` : ''].join(' ').trim();
    draft.node.setAttribute('aria-label',`Generated reply: ${answer}`);
    if (document.activeElement===stop) {
      draft.node.focus({preventScroll:true});
      draft.node.scrollIntoView({block:'nearest',behavior:'instant'});
    }
  } catch (error) {
    draft?.node.remove();
    if (retry) last.node.hidden = false;
    else if (draft) question.value = text;
    welcome.hidden = exchanges.length > 0;
    if (signal.aborted) status.textContent = signal.reason.name==='AbortError' ? 'Stopped. No new reply was kept.' : signal.reason.message;
    else if (error instanceof TypeError) status.textContent = 'Could not load the model. Check your connection or open saved weights.';
    else status.textContent = error.message.length<190 ? error.message : fallback;
  } finally {
    const restoreFocus = document.activeElement===stop;
    job = null;
    refresh();
    if (restoreFocus) question.focus({preventScroll:true});
  }
}

if (supported) {
  find('.unavailable').hidden = true;
  toggle.hidden = reset.hidden = starters.hidden = form.hidden = false;
  showSettings(!compact.matches);
  syncParameters();
  refresh();
} else {
  find('.unavailable span').textContent = fallback;
}
