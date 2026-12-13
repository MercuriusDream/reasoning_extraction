import { arrive, leaveTo, readyAhead, unveilOnReturn } from './veil.js';

// The project alias is a native disclosure, including when scripts are off.
const alias = document.querySelector('.alias');
if (alias) {
  const label = alias.querySelector('summary');
  const note = alias.querySelector('#alias-note');
  // A reader may have scrolled the label to the top before opening it.
  alias.addEventListener('toggle', () => {
    alias.toggleAttribute('data-below', alias.open && label.getBoundingClientRect().top < note.offsetHeight + 8);
  });
  let closing;
  alias.addEventListener('pointerenter', () => clearTimeout(closing));
  label.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') alias.open = true;
  });
  label.addEventListener('focus', () => {
    if (label.matches(':focus-visible')) alias.open = true;
  });
  alias.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse') closing = setTimeout(() => {
      if (!alias.querySelector(':focus-visible')) alias.open = false;
    }, 220);
  });
  alias.addEventListener('focusout', event => {
    if (!alias.contains(event.relatedTarget)) alias.open = false;
  });
  document.addEventListener('pointerdown', event => {
    if (!alias.contains(event.target)) alias.open = false;
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && alias.open) {
      if (alias.contains(document.activeElement)) label.focus({ preventScroll: true });
      alias.open = false;
    }
  });
}

// Keep all links in reading order without JS. On narrow displays the same
// links move into a disclosure, without shrinking the family controls.
const editions = document.querySelector('.editions');
const menu = editions.querySelector('.pages-toggle');
const links = editions.querySelector('#page-links');
const compact = matchMedia('(max-width: 54rem)');
function showPages(open) {
  menu.hidden = !compact.matches;
  menu.setAttribute('aria-expanded', String(open));
  links.hidden = compact.matches && !open;
}
showPages(false);
compact.addEventListener('change', () => showPages(false));
menu.addEventListener('click', () => showPages(links.hidden));
document.addEventListener('pointerdown', e => { if (!editions.contains(e.target)) showPages(false); });
document.addEventListener('focusin', e => { if (!editions.contains(e.target)) showPages(false); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && compact.matches && !links.hidden) {
    showPages(false);
    menu.focus();
  }
});
addEventListener('pageshow', () => showPages(false));
if (document.querySelector('.interview')) import('./interview.js').catch(() => {
  document.querySelector('.unavailable').hidden = false;
});

const home = document.querySelector('.home-link');
home?.addEventListener('click', event => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  leaveTo(home.href);
});
if (home) {
  for (const fold of document.querySelectorAll('.research-fold')) {
    fold.open=fold.contains(document.getElementById(location.hash.slice(1)));
  }
  unveilOnReturn();
  readyAhead(home.href);
  arrive().then(opening);
}

// Keep the figures readable as text without JS. One tab stop per series of rows.
const chartEntry = 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches
  ? new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        entry.target.classList.add('entered');
        chartEntry.unobserve(entry.target);
      }
    }, { threshold: .12 }) : null;
for (const plot of document.querySelectorAll('.study-plot')) {
  chartEntry?.observe(plot);
  const rows = [...plot.querySelectorAll('[data-detail]')];
  if (!rows.length) continue;
  const output = document.createElement('output');
  output.className = 'inspection';
  plot.querySelector('figcaption').before(output);
  const buttons = rows.map(row => {
    const label = row.firstElementChild;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label.textContent;
    label.replaceChildren(button);
    return button;
  });
  const inspect = i => {
    rows.forEach((row, j) => {
      row.classList.toggle('reading', i === j);
      buttons[j].tabIndex = i === j ? 0 : -1;
      buttons[j].setAttribute('aria-pressed', String(i === j));
    });
    output.textContent = rows[i].dataset.detail;
    output.style.minHeight = `${Math.max(output.offsetHeight,Number.parseFloat(output.style.minHeight)||0)}px`;
  };
  rows.forEach((row, i) => {
    row.addEventListener('pointerenter', e => {
      if (e.pointerType === 'mouse' && !plot.contains(document.activeElement)) inspect(i);
    });
    row.addEventListener('click', () => inspect(i));
    buttons[i].addEventListener('focus', () => inspect(i));
    buttons[i].addEventListener('keydown', e => {
      const n = rows.length;
      const next = { ArrowDown: (i+1)%n, ArrowUp: (i+n-1)%n, Home: 0, End: n-1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      buttons[next].focus();
    });
  });
  inspect(Math.max(0, rows.findIndex(r => r.dataset.series === 'main')));
}
for (const label of document.querySelectorAll('.adjust6')) {
  const slider = label.querySelector('input');
  const plot = label.previousElementSibling;
  const scores = [...plot.querySelectorAll('[data-ends]')];
  label.hidden = false;
  slider.addEventListener('input', () => {
    const w = slider.valueAsNumber / Number(slider.max);
    plot.querySelector('.marker6').setAttribute('transform', `translate(${36+350*w},0)`);
    const text = (100*w).toFixed(2)+'%';
    label.querySelector('output').textContent = text;
    const ranks = scores.map(row => {
      const [a,b] = row.dataset.ends.split(',').map(Number);
      const score = ((1-w)*a+w*b)/256*100;
      row.querySelector('b').textContent = score.toFixed(2)+'%';
      return { score, name: row.querySelector('span').textContent };
    });
    slider.setAttribute('aria-valuetext', `${text} extra. ${ranks.map(r => `${r.name} ${r.score.toFixed(2)}%`).join(', ')}`);
  });
  slider.dispatchEvent(new Event('input'));
}

// A switch is local to its figure. With scripting off every view remains in
// reading order. A link to a particular experiment always opens that run.
function segmented(controls, onSelect) {
  const buttons = [...controls.children];
  function select(i, user = false) {
    buttons.forEach((button, j) => {
      button.setAttribute('aria-pressed', String(i === j));
      button.tabIndex = i === j ? 0 : -1;
    });
    onSelect(i, user);
  }
  buttons.forEach((button, i) => {
    button.addEventListener('click', () => select(i, true));
    button.addEventListener('keydown', event => {
      const n = buttons.length;
      const to = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 }[event.key];
      if (to === undefined) return;
      event.preventDefault();
      select(to, true);
      buttons[to].focus({ preventScroll: true });
    });
  });
  controls.classList.add('segments');
  controls.hidden = false;
  select(0);
  return select;
}
for (const group of document.querySelectorAll('.switcher')) {
  const views = [...group.children];
  const controls = document.createElement('div');
  group.dataset.options.split('|').forEach((name, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    button.setAttribute('aria-controls', views[i].id);
    controls.append(button);
  });
  group.prepend(controls);
  const select = segmented(controls, (i, user) => {
    views.forEach((view, j) => { view.hidden = j !== i; });
    if (user) history.replaceState(history.state, '', '#' + views[i].id);
  });
  function goToView() {
    const target = document.getElementById(location.hash.slice(1));
    const index = target ? views.findIndex(view => view.contains(target)) : -1;
    if (index < 0) return;
    select(index);
    group.scrollIntoView({ block: 'start' });
  }
  goToView();
  window.addEventListener('hashchange', goToView);
}

// The static chart already contains the complete totals. Swap slices in place
// so the baseline and every checkpoint stay on the same percentage scale.
for (const panel of document.querySelectorAll('.panel')) {
  const controls = panel.querySelector('[role="group"]');
  const rows = [...panel.querySelectorAll('li')];
  const captions = [panel.querySelector('figcaption').textContent,
    'Direct cues. Two sentences describe distinct facts. The word-overlap rule solves 174 pairs and main solves 110.',
    'Similar cues. Two sentences differ in small details. The word-overlap rule solves 238 pairs and main solves 40.',
    'Three sentences. I also changed the request to require paraphrase or inference. The word-overlap rule solves zero pairs and main solves 12.',
  ];
  segmented(controls, index => {
    const total = index === 0 ? 768 : 256;
    for (const row of rows) {
      const n = Number(row.dataset.counts.split(',')[index]);
      row.querySelector('i').style.width = `${100 * n / total}%`;
      row.lastElementChild.textContent = `${n} / ${total}`;
    }
    panel.querySelector('figcaption').textContent = captions[index];
  });
}

// Read both coordinates together, without hiding the labels on the other points.
const scatter = document.querySelector('#tradeoff');
if (scatter) {
  const readout = scatter.querySelector('.reading');
  const select = point => {
    scatter.querySelector('.active')?.classList.remove('active');
    point.classList.add('active');
    readout.textContent = point.getAttribute('aria-label');
  };
  for (const point of scatter.querySelectorAll('.observation')) {
    for (const name of ['pointerenter', 'focus', 'click']) point.addEventListener(name, () => select(point));
  }
  select(scatter.querySelector('.main'));
}

// Use the existing percentage coordinates. The fill follows the plotted segments
// at every aspect ratio, with the original labels and grid kept above it.
function shade(svg, points) {
  if (!points.length) return;
  const area = document.createElementNS(svg.namespaceURI, 'rect');
  const coords = points.map(p => `${p.getAttribute('cx')} ${p.getAttribute('cy')}`);
  area.classList.add('area');
  area.setAttribute('width', '100%');
  area.setAttribute('height', '100%');
  area.style.clipPath = `polygon(${points[0].getAttribute('cx')} 100%, ${coords.join(', ')}, ${points.at(-1).getAttribute('cx')} 100%)`;
  svg.prepend(area);
}

// A single pointer target covers the plot, including the spaces between samples.
// The expanded view also offers native keyboard and touch range controls.
function inspectPlot(figure, expanded = false, initialStep) {
  const plot = figure.querySelector('svg');
  const validate = !!figure.closest('#losses') || expanded;
  const original = validate && !expanded ? figure.cloneNode(true) : null;
  const points = [...plot.querySelectorAll(validate ? 'circle.point' : 'circle')];
  const tracks = validate ? [plot] : [...plot.querySelectorAll('g')];
  const ink = document.createElementNS(plot.namespaceURI, 'g');
  ink.classList.add('ink');
  for (const track of tracks) {
    if (!track.classList.contains('plain-control')) shade(ink, [...track.querySelectorAll(validate ? 'circle.point' : 'circle')]);
  }
  ink.append(...plot.querySelectorAll(':scope > .series, :scope > circle, :scope > g'));
  plot.append(ink);
  const label = document.createElement('div');
  label.className = 'plot-tip';
  label.hidden = true;
  plot.before(label);
  const x = point => parseFloat(point.getAttribute('cx'));
  const steps = [...new Set(points.map(x))].sort((a, b) => a - b);
  const slider = document.createElement('input');
  function clear() {
    for (const p of points) p.classList.remove('inspected');
    label.hidden = true;
  }
  function show(step) {
    const selected = points.filter(p => x(p) === step);
    clear();
    for (const p of selected) p.classList.add('inspected');
    const value = selected.map(p => p.querySelector('title').textContent).join('\n');
    label.textContent = value;
    label.hidden = false;
    slider.value = steps.indexOf(step);
    slider.setAttribute('aria-valuetext', value);
  }
  function nearest(event) {
    const r = plot.getBoundingClientRect();
    const at = 100 * (event.clientX - r.left) / r.width;
    return steps.reduce((a, b) => Math.abs(a - at) <= Math.abs(b - at) ? a : b);
  }
  plot.addEventListener('pointermove', event => {
    if (event.pointerType !== 'touch') show(nearest(event));
  });
  if (expanded || !validate) {
    slider.type = 'range';
    slider.min = 0;
    slider.max = steps.length - 1;
    slider.setAttribute('aria-label', validate ? 'Validation measurement' : 'Development measurement');
    slider.addEventListener('input', () => show(steps[slider.valueAsNumber]));
    plot.addEventListener('click', e => show(nearest(e)));
    plot.after(slider);
    show(initialStep ?? x(plot.querySelector('.winner') ?? points.at(-1)));
    return;
  }
  figure.addEventListener('pointerleave', clear);
  const expand = document.createElement('button');
  expand.className = 'expand';
  expand.type = 'button';
  expand.setAttribute('aria-haspopup', 'dialog');
  expand.setAttribute('aria-label', `Expand ${figure.querySelector('h3').firstChild.textContent.trim()} chart`);
  expand.textContent = '⤢';
  figure.append(expand);
  function zoom(step) {
    clear();
    const dialog = document.createElement('dialog');
    dialog.className = 'zoom';
    dialog.setAttribute('aria-labelledby', 'zoom-title');
    const copy = original.cloneNode(true);
    copy.querySelector('h3').id = 'zoom-title';
    const close = expand.cloneNode();
    copy.prepend(close);
    close.textContent = '×';
    close.removeAttribute('aria-haspopup');
    close.setAttribute('aria-label', 'Close chart');
    close.autofocus = true;
    close.addEventListener('click', () => dialog.close());
    const box = document.createElement('div');
    box.className = 'curves';
    box.append(copy);
    dialog.append(box);
    document.body.append(dialog);
    dialog.addEventListener('click', e => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
    });
    dialog.addEventListener('close', () => {
      dialog.remove();
      expand.focus({ preventScroll: true });
    });
    dialog.showModal();
    inspectPlot(copy, true, step);
  }
  expand.addEventListener('click', () => zoom());
  plot.addEventListener('click', event => zoom(nearest(event)));
}
for (const figure of document.querySelectorAll('.curves figure')) inspectPlot(figure);
const replyPlot = document.querySelector('#reply-test svg');
if (replyPlot) {
  const points = [...replyPlot.querySelectorAll('circle')];
  const stages = document.querySelectorAll('.corpus-stages > span');
  const ink = document.createElementNS(replyPlot.namespaceURI, 'g');
  ink.classList.add('ink');
  shade(ink, points);
  ink.append(...replyPlot.querySelectorAll('.corpus-trace, circle'));
  replyPlot.prepend(ink);
  function highlight(index) {
    points.forEach((p, i) => {
      p.classList.toggle('selected', i === index);
      stages[i].classList.toggle('selected', i === index);
    });
  }
  const locate = event => {
    const r = replyPlot.getBoundingClientRect();
    highlight(Math.floor(points.length * (event.clientX - r.left) / r.width));
  };
  replyPlot.addEventListener('pointermove', locate);
  replyPlot.addEventListener('click', locate);
  replyPlot.addEventListener('pointerleave', () => highlight(-1));
}
// Finish every reveal, even if the reader stops scrolling mid-figure.
if ('IntersectionObserver' in window) {
  const draw = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      target.classList.add('drawn');
      draw.unobserve(target);
    }
  });
  for (const node of document.querySelectorAll('.comparison, .panel, .corpus-bars, .curves svg, #reply-test svg, .plane')) draw.observe(node);
}

// Carry the selected edition from its link into the new heading. Native links
// still own navigation, history and focus even when transitions are unsupported.
function carry(event, destination) {
  const transition = event.viewTransition;
  if (!transition) return;
  // A second navigation can supersede the first before Chrome captures it.
  // The browser still completes navigation even when it skips the visual effect.
  transition.ready.catch(() => {});
  transition.updateCallbackDone.catch(() => {});
  if (!destination || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const path = new URL(destination).pathname;
  const item = [...document.querySelectorAll('.editions a')].find(link => link.pathname === path);
  const node = path === location.pathname ? document.querySelector('h1') : item;
  if (!node || !item || path === '/' || !node.getClientRects().length || node.getBoundingClientRect().bottom < 0) return;
  node.style.viewTransitionName = 'edition-heading';
  const reset = () => node.style.removeProperty('view-transition-name');
  transition.finished.then(reset, reset);
}
addEventListener('pageswap', event => carry(event, event.activation?.entry?.url));
addEventListener('pagereveal', event => carry(event, location.href));

// A stage can have a short final interval. Keep the cursor on the real update
// grid even when the final two observations are closer than a screen pixel.
for (const trace of document.querySelectorAll('.trace-plot')) {
  const points = JSON.parse(trace.dataset.points);
  const plot = trace.querySelector('svg');
  const last = points.at(-1)[0];
  const cursor = document.createElement('i');
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.min = 0;
  slider.max = last;
  slider.setAttribute('aria-label', trace.closest('details').querySelector('summary span').textContent + ' update');
  const readout = document.createElement('output');
  trace.append(cursor, slider, readout);
  let current;
  function display(index) {
    current = index;
    const [step, loss] = points[index];
    slider.value = step;
    cursor.style.left = `calc(.5rem + (100% - 1rem) * ${step / last})`;
    readout.value = `Update ${step.toLocaleString('en-US')} · validation ${loss.toFixed(6)}`;
    slider.setAttribute('aria-valuetext', readout.value);
  }
  function nearest(step) {
    display(points.reduce((best, p, i) => Math.abs(p[0] - step) < Math.abs(points[best][0] - step) ? i : best, 0));
  }
  const locate = e => {
    const r = plot.getBoundingClientRect();
    nearest((e.clientX - r.left) / r.width * last);
  };
  plot.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') locate(e); });
  plot.addEventListener('click', locate);
  slider.addEventListener('input', () => nearest(slider.valueAsNumber));
  slider.addEventListener('keydown', e => {
    const direction = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (!direction) return;
    e.preventDefault();
    if (points[current + direction]) display(current + direction);
  });
  nearest(Number(trace.dataset.step));
}

const archive = document.querySelector('#foundation');
if (archive) {
  const entries = [...archive.querySelectorAll('.entry')];
  const button = document.createElement('button');
  button.className = 'archive-action';
  const update = () => { button.textContent = entries.every(e => e.open) ? 'Close all' : 'Open all'; };
  button.addEventListener('click', () => {
    const expand = !entries.every(e => e.open);
    entries.forEach(entry => { entry.open = expand; });
    history.replaceState(history.state, '', '#foundation');
  });
  for (const entry of entries) {
    entry.addEventListener('toggle', update);
    entry.querySelector('summary').addEventListener('click', () => {
      history.replaceState(history.state, '', entry.open ? '#foundation' : '#' + entry.id);
    });
  }
  update();
  archive.querySelector('.resources').append(button);
}

// Direct links in the model card should reveal the corresponding note.
function revealNote() {
  const target = document.getElementById(location.hash.slice(1));
  if (target instanceof HTMLDetailsElement) target.open = true;
  const fold=target?.closest('details.research-fold');
  if(fold && !fold.open) {
    fold.open=true;
    target.scrollIntoView();
  }
}
revealNote();
addEventListener('hashchange', revealNote);

// The real heading stays in English for selection, assistive technology and the sibling morph.
// These are translations of the title, not excerpts or additional training languages.
function opening() {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const title = document.querySelector('h1');
  if (!document.documentElement.hasAttribute('data-intro') || still.matches || matchMedia('(forced-colors: active)').matches ||
      !title.animate || location.hash || scrollY || document.activeElement !== document.body ||
      performance.getEntriesByType('navigation')[0]?.type === 'back_forward') return;
  if (document.hidden) {
    document.addEventListener('visibilitychange', opening, { once: true });
    return;
  }

  // Only the original “on AI” title changes languages. The edit happens once,
  // in English, after the reader has seen the unedited wording again.
  const languages = {
    nl: 'Je gedachten over AI',
    hi: 'एआई के बारे में आपके विचार',
    sw: 'Mawazo yako kuhusu AI',
    ml: 'AI-യെ കുറിച്ചുള്ള നിങ്ങളുടെ ചിന്തകൾ',
    vi: 'Suy nghĩ của bạn về AI',
    te: 'AI గురించి మీ ఆలోచనలు',
    pl: 'Twoje myśli o AI',
    th: 'ความคิดของคุณเกี่ยวกับ AI',
    'pt-BR': 'Seus pensamentos sobre a IA',
    ko: 'AI에 대한 당신의 생각',
    el: 'Οι σκέψεις σου για την ΤΝ',
    he: 'המחשבות שלך על ה־AI',
    id: 'Pikiran Anda tentang AI',
    uk: 'Ваші думки про ШІ',
    es: 'Tus ideas sobre la IA',
    fa: 'افکار شما دربارهٔ هوش مصنوعی',
    sv: 'Dina tankar om AI',
    kn: 'AI ಕುರಿತು ನಿಮ್ಮ ಆಲೋಚನೆಗಳು',
    de: 'Deine Gedanken über KI',
    it: 'I tuoi pensieri sull’IA',
    da: 'Dine tanker om AI',
    nb: 'Dine tanker om KI',
    is: 'Hugsanir þínar um gervigreind',
    fi: 'Ajatuksesi tekoälystä',
    et: 'Sinu mõtted tehisintellektist',
    lv: 'Tavas domas par MI',
    lt: 'Jūsų mintys apie DI',
    cs: 'Vaše myšlenky o AI',
    sk: 'Vaše myšlienky o AI',
    sl: 'Vaše misli o UI',
    hr: 'Vaše misli o UI',
    sr: 'Ваше мисли о ВИ',
    bg: 'Вашите мисли за ИИ',
    mk: 'Вашите мисли за ВИ',
    ru: 'Ваши мысли об ИИ',
    be: 'Вашы думкі пра ШІ',
    ro: 'Gândurile tale despre IA',
    hu: 'A gondolataid az MI-ről',
    tr: 'Yapay zekâ hakkındaki düşünceleriniz',
    az: 'Süni intellekt haqqında düşüncələriniz',
    ca: 'Els teus pensaments sobre la IA',
    gl: 'Os teus pensamentos sobre a IA',
    cy: 'Eich meddyliau am DA',
    ga: 'Do smaointe faoin intleacht shaorga',
    af: 'Jou gedagtes oor KI',
    ms: 'Fikiran anda tentang AI',
    fil: 'Ang iyong mga kaisipan tungkol sa AI',
    'zh-Hans': '你对 AI 的想法',
    yue: '你對 AI 嘅諗法',
    bn: 'এআই সম্পর্কে আপনার ভাবনা',
    ur: 'اے آئی کے بارے میں آپ کے خیالات',
    mr: 'एआयबद्दलचे तुमचे विचार',
    ne: 'एआईबारे तपाईंका विचार',
    gu: 'એઆઈ વિશે તમારા વિચારો',
    pa: 'ਏਆਈ ਬਾਰੇ ਤੁਹਾਡੇ ਵਿਚਾਰ',
    ta: 'AI பற்றிய உங்கள் எண்ணங்கள்',
    eo: 'Viaj pensoj pri AI',
    ar: 'أفكارك حول الذكاء الاصطناعي',
    fr: 'Vos pensées sur l’IA',
    ja: 'AIについてのあなたの考え',
  };
  const reel = document.createElement('div');
  reel.className = 'reel';
  reel.setAttribute('aria-hidden', 'true');
  for (const [lang, phrase] of Object.entries(languages)) {
    const line = document.createElement('span');
    line.className = 'reel-line';
    line.lang = lang;
    line.dir = ['ar','he','fa','ur'].includes(lang) ? 'rtl' : 'ltr';
    line.textContent = phrase;
    reel.append(line);
  }
  document.documentElement.removeAttribute('data-intro');
  title.after(reel);

  const lines = Array.from(reel.children);
  const start = 560, run = 2930, landing = 150;
  const english = start + run, strike = english + 1000, insert = strike + 360;
  // Keep a fast opening cadence, then spend progressively longer on each
  // of the last few languages. Adjacent lines share the same dissolve.
  const cues = Array.from({ length: lines.length + 1 }, (_, i) => {
    const p = i / lines.length;
    return start + (run - landing) * (.74 * p + .26 * p ** 22);
  });
  const fades = cues.map((at, i) => i === lines.length ? landing : (cues[i + 1] - at) / 2);
  lines.forEach((line, i) => {
    const step = cues[i + 1] - cues[i];
    const span = step + fades[i + 1];
    line.animate([
      { opacity: 0 }, { opacity: 1, offset: fades[i] / span },
      { opacity: 1, offset: step / span }, { opacity: 0 },
    ], { delay: cues[i], duration: span });
  });
  title.animate([
    { opacity: 1 }, { opacity: 0, offset: fades[0] / run },
    { opacity: 0, offset: 1 - landing / run }, { opacity: 1 },
  ], { delay: start, duration: run });

  // Open a gap exactly as wide as the typeset insertion. Move the two sides
  // equally so neither the title's center nor the rest of the page shifts.
  const original = title.querySelector('.original');
  const word = title.querySelector('em');
  const draw = { delay: strike, duration: 320, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'both' };
  title.querySelector('.strike').animate({ transform: ['scaleX(0)', 'scaleX(1)'] }, draw);
  const slide = { delay: insert, duration: 680, easing: 'cubic-bezier(.35,0,.2,1)', fill: 'both' };
  // Keep the accent on “on” until the gap is wide enough to reveal “in”.
  const handoff = .42;
  original.animate([
    { color: 'var(--accent)' },
    { color: 'var(--accent)', offset: handoff },
    { color: 'var(--muted)' },
  ], slide);
  const left = title.querySelector('.lead').animate([], slide);
  const right = title.querySelector('.ending').animate([], slide);
  const reveal = word.animate([
    { opacity: 0, transform: 'scale(.65)' },
    { opacity: 0, transform: 'scale(.65)', offset: handoff },
    { opacity: 1, transform: 'scale(1)' },
  ], slide);

  // Leave the first frames to the title. Fade the existing layout in around
  // it, finishing before the strike. Scrolling or tabbing reveals it at once.
  const surroundings = [];
  function appear(node, lead) {
    surroundings.push(node.animate([
      { opacity: 0, pointerEvents: 'none' },
      { pointerEvents: 'auto', offset: .46 },
      { opacity: 1, pointerEvents: 'auto' },
    ], { delay: english - lead, duration: 1100, easing: 'ease-in-out', fill: 'backwards' }));
  }
  appear(alias, 790);
  appear(document.querySelector('.top'), 640);
  appear(document.querySelector('.release-actions'), 500);
  appear(document.querySelector('.invitation'), 370);
  for (const node of document.querySelectorAll('.landing ~ *')) {
    if (node.getBoundingClientRect().top >= innerHeight) break;
    appear(node, 250);
  }
  // Gather the two quotation marks from opposite ends.
  for (const [i, mark] of document.querySelectorAll('.voices').entries()) {
    const rows = Array.from(mark.querySelectorAll('text'));
    if (i) rows.reverse();
    for (const [j, row] of rows.entries()) {
      const delay = english - (i ? 970 : 1190) + j * 47;
      const sign = i ? 1 : -1;
      surroundings.push(row.animate([
        { opacity: 0, transform: `translate(${sign * (6+j)}px, ${sign * 10}px)` },
        { opacity: 1, transform: 'translate(0, 0)' },
      ], { delay, duration: 720, easing: 'cubic-bezier(.2,.66,.21,1)', fill: 'backwards' }));
    }
  }
  function fit() {
    if (!reel.isConnected) return;
    const bounds = reel.getBoundingClientRect();
    const widths = lines.map(line => line.offsetWidth);
    lines.forEach((line, i) => { line.style.scale = Math.min(1, (bounds.width - 2) / widths[i]); });
    const half = parseFloat(getComputedStyle(word).width) / 2;
    left.effect.setKeyframes({ transform: [`translateX(${half}px)`, 'translateX(0)'] });
    right.effect.setKeyframes({ transform: [`translateX(${-half}px)`, 'translateX(0)'] });
  }
  fit();
  document.fonts.ready.then(fit);

  const controller = new AbortController();
  function showPage() {
    for (const animation of surroundings) animation.cancel();
  }
  for (const type of ['scroll', 'focusin']) {
    addEventListener(type, showPage, { once: true, signal: controller.signal });
  }
  const stop = () => {
    controller.abort();
    for (const animation of reel.getAnimations({ subtree: true })) animation.cancel();
    for (const animation of title.getAnimations({ subtree: true })) animation.cancel();
    showPage();
    reel.remove();
  };
  reveal.onfinish = stop;
  for (const type of ['hashchange', 'pagehide', 'beforeprint']) {
    addEventListener(type, stop, { signal: controller.signal, passive: true });
  }
  addEventListener('resize', fit, { signal: controller.signal });
  // Ignore ordinary input, but catch link activation before the home morph measures the title.
  document.addEventListener('click', event => {
    if (event.target.closest?.('a[href]')) stop();
  }, { capture: true, signal: controller.signal });
  still.addEventListener('change', stop, { signal: controller.signal });
}

// As in the essays, the citation and its backlink work on their own. A hover, focus
// or first touch previews the same reference without moving the reading position.
const pop = document.createElement('div');
pop.className = pop.id = 'pop';
pop.hidden = true;
pop.setAttribute('role', 'note');
document.body.append(pop);
let current;
let timer;
function hide() {
  clearTimeout(timer);
  current?.removeAttribute('aria-describedby');
  current = null;
  pop.hidden = true;
  pop.replaceChildren();
}
function hideSoon() {
  clearTimeout(timer);
  if (current === document.activeElement || pop.matches(':hover')) return;
  timer = setTimeout(() => { if (current !== document.activeElement && !pop.matches(':hover')) hide(); }, 150);
}
function show(link) {
  hide();
  const entry = document.querySelector(`${link.hash} div`);
  if (!entry) return;
  pop.append(entry.cloneNode(true));
  for (const a of pop.querySelectorAll('a')) a.tabIndex = -1;
  pop.hidden = false;
  current = link;
  link.setAttribute('aria-describedby', pop.id);
  const { left, right } = link.closest('p').getBoundingClientRect();
  const mark = link.getBoundingClientRect();
  const x = Math.min(Math.max(mark.left + mark.width / 2 - pop.offsetWidth / 2, left), right - pop.offsetWidth);
  const above = mark.top - pop.offsetHeight - 8;
  pop.style.left = `${x + scrollX}px`;
  pop.style.top = `${(above > 8 ? above : mark.bottom + 8) + scrollY}px`;
}
for (const link of document.querySelectorAll('.fn a')) {
  link.addEventListener('pointerenter', e => e.pointerType === 'mouse' && show(link));
  link.addEventListener('pointerleave', e => e.pointerType === 'mouse' && hideSoon());
  link.addEventListener('focus', () => link.matches(':focus-visible') && show(link));
  link.addEventListener('blur', hideSoon);
  link.addEventListener('click', event => {
    if (event.pointerType === 'touch' && current !== link) {
      event.preventDefault();
      show(link);
    } else hide();
  });
}
pop.addEventListener('pointerenter', () => clearTimeout(timer));
pop.addEventListener('pointerleave', hideSoon);
document.addEventListener('pointerdown', event => {
  if (current && !current.contains(event.target) && !pop.contains(event.target)) hide();
});
document.addEventListener('keydown', event => event.key === 'Escape' && hide());
addEventListener('resize', hide);
addEventListener('hashchange', hide);
