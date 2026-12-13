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

// The static chart already contains the complete totals. Swap slices in place
// so the baseline and every checkpoint stay on the same percentage scale.
for (const panel of document.querySelectorAll('.panel')) {
  const controls = panel.querySelector('[role="group"]');
  const buttons = [...controls.children];
  const rows = [...panel.querySelectorAll('li')];
  const captions = [panel.querySelector('figcaption').textContent,
    'Direct cues. Two sentences describe distinct facts. The word-overlap rule solves 174 pairs and main solves 110.',
    'Similar cues. Two sentences differ in small details. The word-overlap rule solves 238 pairs and main solves 40.',
    'Three sentences. I also changed the request to require paraphrase or inference. The word-overlap rule solves zero pairs and main solves 12.',
  ];
  buttons.forEach((button, index) => button.addEventListener('click', () => {
    const total = index === 0 ? 768 : 256;
    for (const b of buttons) b.setAttribute('aria-pressed', String(b === button));
    for (const row of rows) {
      const n = Number(row.dataset.counts.split(',')[index]);
      row.querySelector('i').style.width = `${100 * n / total}%`;
      row.lastElementChild.textContent = `${n} / ${total}`;
    }
    panel.querySelector('figcaption').textContent = captions[index];
  }));
  controls.hidden = false;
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
