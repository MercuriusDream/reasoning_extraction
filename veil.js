// The home page and this page are different origins. The shared fragment carries only
// the position, size and weight of the title's ink between the two documents.
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const LEAVE_MS = 170;

function dropTitle() {
  document.getElementById('carried-title')?.remove();
  root.removeAttribute('data-carry');
}

// Inline emphasis splits a Range into several rectangles even on one line. The first
// text run is the shared origin; use the heading's line height to detect wrapping.
function inkOf(element) {
  const range = document.createRange();
  range.selectNodeContents(element.firstChild);
  return range.getBoundingClientRect();
}

function carry() {
  const title = document.querySelector('h1');
  const style = getComputedStyle(title);
  const ink = inkOf(title);
  if (reduced.matches || !ink.height || ink.bottom <= 0 || ink.top >= innerHeight ||
      title.getBoundingClientRect().height > parseFloat(style.lineHeight) + 1) return;

  const layer = document.createElement('div');
  layer.id = 'carried-title';
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);

  // The sibling has the plain title. Only the local copy includes the visual correction.
  function draw([x, y, size, weight], local) {
    const copy = document.createElement('span');
    if (local) {
      copy.append(...title.cloneNode(true).childNodes);
      copy.style.letterSpacing = style.letterSpacing;
    } else copy.textContent = title.textContent;
    Object.assign(copy.style, { fontSize: `${size}px`, fontWeight: weight, lineHeight: style.lineHeight });
    layer.append(copy);
    const box = copy.getBoundingClientRect();
    const own = inkOf(copy);
    const left = x - (own.left - box.left);
    const top = y - (own.top - box.top);
    // Keep the box on device pixels and the fractional offset inside the box.
    const snap = n => Math.floor(n * devicePixelRatio) / devicePixelRatio;
    Object.assign(copy.style, {
      left: `${snap(left)}px`, top: `${snap(top)}px`,
      padding: `${top - snap(top)}px 0 0 ${left - snap(left)}px`,
      transformOrigin: `${x - snap(left)}px ${y - snap(top)}px`,
    });
    return copy;
  }
  return { layer, draw, here: [ink.left, ink.top, parseFloat(style.fontSize), Number(style.fontWeight)] };
}

export async function arrive() {
  if (!root.hasAttribute('data-veil')) return;
  const from = root.dataset.carry?.split(',').map(Number);
  const valid = from?.length === 4 && from.every(Number.isFinite) && from[2] > 0 && from[2] < 256;
  const scene = valid && carry();
  if (!scene) {
    root.removeAttribute('data-veil');
    dropTitle();
    return;
  }
  const { layer, draw, here } = scene;
  const before = draw(from, false);
  const after = draw(here, true);
  const dx = here[0] - from[0];
  const dy = here[1] - from[1];
  const scale = here[2] / from[2];
  const start = `translate(${-dx}px, ${-dy}px) scale(${1 / scale})`;
  Object.assign(after.style, { transform: start, opacity: '0' });
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  if (!layer.isConnected) return;
  root.removeAttribute('data-veil');
  try {
    if (!after.animate || reduced.matches) return;
    const style = getComputedStyle(root);
    const timing = { duration: parseFloat(style.getPropertyValue('--dur-veil')), easing: style.getPropertyValue('--ease-morph').trim(), fill: 'both' };
    await Promise.all([
      before.animate({ transform: ['none', `translate(${dx}px, ${dy}px) scale(${scale})`], opacity: [1, 0] }, timing).finished,
      after.animate({ transform: [start, 'none'], opacity: [0, 1] }, timing).finished,
    ]);
  } catch {
    // A departure can interrupt the arrival. Its layer owns the title now.
  } finally {
    if (layer.isConnected) dropTitle();
  }
}

let recoveryTimer;
function restore() {
  clearTimeout(recoveryTimer);
  recoveryTimer = undefined;
  root.removeAttribute('data-veil');
  dropTitle();
}

export function leaveTo(href) {
  if (recoveryTimer) return;
  if (reduced.matches) {
    location.assign(href);
    return;
  }
  dropTitle();
  const to = new URL(href);
  const scene = carry();
  if (scene) {
    const local = scene.draw(scene.here, true);
    root.dataset.carry = '';
    if (local.animate) {
      const plain = scene.draw(scene.here, false);
      const timing = { duration: 160, fill: 'both' };
      local.animate({ opacity: [1, 0] }, timing);
      plain.animate({ opacity: [0, 1] }, timing);
    }
    to.hash = `title=${scene.here.join(',')}`;
  }
  root.dataset.veil = '';
  setTimeout(() => location.assign(to), LEAVE_MS);
  recoveryTimer = setTimeout(restore, 3000); // Recover if the navigation is cancelled.
}

export function unveilOnReturn() {
  addEventListener('pageshow', event => { if (event.persisted) restore(); });
}

// Fetch the home page and its first-frame assets only on navigation intent.
const FIRST_FRAME = 'link[rel~="stylesheet"][href], link[rel~="preload"][href], link[rel~="modulepreload"][href], script[src]';
const AGAIN_AFTER = 5000;

export function readyAhead(href) {
  let readied = -Infinity;

  async function ready() {
    if (navigator.connection?.saveData || Date.now() - readied < AGAIN_AFTER) return;
    readied = Date.now();
    try {
      const response = await fetch(href);
      if (!response.ok) return;
      const markup = new DOMParser().parseFromString(await response.text(), 'text/html');
      for (const el of markup.querySelectorAll(FIRST_FRAME)) {
        if (el.media && !matchMedia(el.media).matches) continue;
        const url = new URL(el.getAttribute('href') ?? el.getAttribute('src'), response.url);
        fetch(url, { mode: 'no-cors' }).catch(() => {});
      }
    } catch {}
  }

  const nearing = event => {
    if (event.target.closest?.('a[href]')?.href === href) ready();
  };
  addEventListener('pointerover', nearing, { passive: true });
  addEventListener('focusin', nearing);
}
