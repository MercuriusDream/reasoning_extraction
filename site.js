import { arrive, leaveTo, readyAhead, unveilOnReturn } from './veil.js';

const home = document.querySelector('.home-link');
home?.addEventListener('click', event => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  leaveTo(home.href);
});
if (home) {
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
  if (!node || !item || path === '/' || node.getBoundingClientRect().bottom < 0) return;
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
}
revealNote();
addEventListener('hashchange', revealNote);

// The real heading stays in English for selection, assistive technology and the sibling morph.
// These are translations of the title, not excerpts or additional training languages.
function opening() {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const title = document.querySelector('h1');
  if (still.matches || !title.animate || location.hash || scrollY ||
      document.documentElement.hasAttribute('data-veil') ||
      performance.getEntriesByType('navigation')[0]?.type === 'back_forward') return;
  if (document.hidden) {
    document.addEventListener('visibilitychange', opening, { once: true });
    return;
  }

  const languages = [
    ['nl', 'ltr', 'Je gedachten ', 'over', 'in', ' AI'],
    ['hi', 'ltr', 'एआई ', 'के बारे में', 'में', ' आपके विचार'],
    ['sw', 'ltr', 'Mawazo yako ', 'kuhusu', 'ndani ya', ' AI'],
    ['ja', 'ltr', 'AI', 'についての', 'の中の', 'あなたの考え'],
    ['vi', 'ltr', 'Suy nghĩ của bạn ', 'về', 'trong', ' AI'],
    ['ar', 'rtl', 'أفكارك ', 'حول', 'في', ' الذكاء الاصطناعي'],
    ['pl', 'ltr', 'Twoje myśli ', 'o', 'w', ' AI'],
    ['th', 'ltr', 'ความคิดของคุณ', 'เกี่ยวกับ', 'ใน', ' AI'],
    ['pt-BR', 'ltr', 'Seus pensamentos ', 'sobre a', 'na', ' IA'],
    ['ko', 'ltr', 'AI', '에 대한', '속', ' 당신의 생각'],
    ['el', 'ltr', 'Οι σκέψεις σου ', 'για την', 'μέσα στην', ' ΤΝ'],
    ['he', 'rtl', 'המחשבות שלך ', 'על', 'בתוך', ' ה־AI'],
    ['id', 'ltr', 'Pikiran Anda ', 'tentang', 'di dalam', ' AI'],
    ['uk', 'ltr', 'Ваші думки ', 'про', 'в', ' ШІ'],
    ['es', 'ltr', 'Tus ideas ', 'sobre', 'en', ' la IA'],
    ['fa', 'rtl', 'افکار شما ', 'دربارهٔ', 'در', ' هوش مصنوعی'],
    ['sv', 'ltr', 'Dina tankar ', 'om', 'i', ' AI'],
    ['fr', 'ltr', 'Vos pensées ', 'sur', 'dans', ' l’IA'],
  ];
  const reel = document.createElement('div');
  reel.className = 'reel';
  reel.setAttribute('aria-hidden', 'true');
  // Show one of three sets per visit. Six longer stops leave time to read the
  // words without making the reader wait through all eighteen translations.
  const start = 6 * Math.floor(Math.random() * 3);
  for (const [lang, dir, prefix, before, after, suffix] of languages.slice(start, start + 6)) {
    const line = document.createElement('span');
    line.className = 'reel-line';
    line.lang = lang;
    line.dir = dir;
    const old = document.createElement('s');
    const replacement = document.createElement('em');
    old.textContent = before;
    replacement.textContent = after;
    line.append(prefix, old, ' ', replacement, suffix);
    reel.append(line);
  }

  // Keep the spaces in the typeset lines, but carry their ink on one shared track.
  const lines = Array.from(reel.children);
  const marker = document.createElement('div');
  marker.className = 'reel-marker';
  reel.append(marker);
  title.after(reel);
  const stops = [];
  let duration = 0;
  let enter = 0;
  function cue(line, hold, exit) {
    const text = line.querySelector('em');
    const glyph = text.cloneNode(true);
    glyph.lang = line.lang || document.documentElement.lang;
    marker.append(glyph);
    stops.push({ text, glyph, at: duration, hold });
    // Roll the surrounding words clear. Only the middle third of each trip blends
    // the two glyphs, at precisely the same point on the moving marker.
    const roll = reveal(line, duration, enter * .5, hold, exit * .5, .8);
    reveal(glyph, duration - enter / 3, enter / 3, hold + (enter + exit) / 3, exit / 3);
    duration += hold + exit;
    enter = exit;
    return roll;
  }

  function reveal(element, at, rise, hold, fall, lift = 0) {
    const span = rise + hold + fall;
    const key = (time, opacity, y = 0, easing = 'linear') => ({
      offset: time / span, opacity, transform: `translateY(${y}em)`, easing,
    });
    const frames = [key(rise, 1)];
    if (rise) frames.unshift(key(0, 0, lift, lift ? 'cubic-bezier(.22,.6,.36,1)' : 'linear'));
    if (hold) frames.push(key(rise + hold, 1, 0, lift ? 'cubic-bezier(.45,0,.7,.45)' : 'linear'));
    if (fall) frames.push(key(span, 0, -lift));
    return element.animate(frames, { delay: at - rise, duration: span, fill: fall ? 'none' : 'both' });
  }

  for (const [i, line] of lines.entries()) {
    const progress = i / (lines.length - 1);
    cue(line, 200 + 60 * progress ** 2, 150 + 70 * progress ** 3);
  }
  const landing = cue(title, 0, 0);
  const travel = marker.animate([], { duration, fill: 'both' });
  function fit() {
    if (!reel.isConnected) return;
    const bounds = reel.getBoundingClientRect();
    const widths = lines.map(line => line.offsetWidth);
    const scales = widths.map(width => Math.min(1, (bounds.width - 2) / width));
    for (const [i, line] of lines.entries()) line.style.scale = scales[i];
    const range = document.createRange();
    travel.effect.setKeyframes(stops.flatMap(({ text, glyph, at, hold }) => {
      // Physical text coordinates include bidi reordering but exclude the h1's generated “on”.
      range.selectNodeContents(text.firstChild);
      const rect = range.getBoundingClientRect();
      const x = rect.left + rect.width / 2 - bounds.left;
      // Subtract the first run's motion, retaining any line break at high zoom.
      range.selectNodeContents(text.parentElement.firstChild);
      const y = rect.top - range.getBoundingClientRect().top;
      // The line's language can change the fallback font, especially for CJK.
      const scale = rect.width / parseFloat(getComputedStyle(glyph).width);
      const transform = `translate(${x}px, ${y}px) scale(${scale})`;
      const start = { offset: at / duration, transform };
      if (!hold) return [start];
      return [start, { offset: (at + hold) / duration, transform, easing: 'cubic-bezier(.72,0,.28,1)' }];
    }));
  }
  fit();
  document.fonts.ready.then(fit);

  const controller = new AbortController();
  const stop = () => {
    controller.abort();
    for (const animation of reel.getAnimations({ subtree: true })) animation.cancel();
    landing.cancel();
    reel.remove();
  };
  travel.onfinish = stop;
  for (const type of ['hashchange', 'pagehide']) {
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
