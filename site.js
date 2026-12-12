import { leaveTo, readyAhead, unveilOnReturn } from './veil.js';

const HOME = 'https://mercuriusdream.com/';
const home = document.querySelector('.home-link');
home.addEventListener('click', event => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  leaveTo(HOME);
});
unveilOnReturn();
readyAhead(HOME);

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let activeTransition = null;

function transition(update, animate = true) {
  if (!animate || reducedMotion.matches || !document.startViewTransition) {
    update();
    return;
  }
  activeTransition?.skipTransition();
  const next = document.startViewTransition(update);
  activeTransition = next;
  next.ready.catch(() => {});
  next.finished.catch(() => {}).finally(() => {
    if (activeTransition === next) activeTransition = null;
  });
}

function movePlane(plane, target, container) {
  if (!plane || !target || !container) return;
  const box = target.getBoundingClientRect();
  const parent = container.getBoundingClientRect();
  plane.style.width = `${box.width}px`;
  plane.style.height = `${box.height}px`;
  plane.style.transform = `translate(${box.left - parent.left}px, ${box.top - parent.top}px)`;
}

function setupTabs(container, select) {
  const buttons = [...container.querySelectorAll('[role="tab"]')];
  const plane = container.querySelector('.tabs-plane');
  container.hidden = false;
  if (plane) plane.hidden = false;

  function activate(button, animate = true) {
    if (button.getAttribute('aria-selected') === 'true') return;
    select(button, animate);
  }

  for (const [index, button] of buttons.entries()) {
    button.addEventListener('click', () => activate(button));
    button.addEventListener('keydown', event => {
      let next;
      if (event.key === 'ArrowRight') next = (index + 1) % buttons.length;
      else if (event.key === 'ArrowLeft') next = (index - 1 + buttons.length) % buttons.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = buttons.length - 1;
      else return;
      event.preventDefault();
      buttons[next].focus();
      activate(buttons[next]);
    });
  }
  return { buttons, plane };
}

const METRICS = {
  paired: {
    denominator: 768, max: 40, unit: '0–40% scale', denominatorLabel: '768 pairs',
    axis: ['0%', '10%', '20%', '30%', '40%'],
    caption: 'Paired exact: both swapped questions must return their exact target sentence. unpinned-rep1 leads this blind metric but failed the development gate.',
  },
  reworded: {
    denominator: 576, max: 40, unit: '0–40% scale', denominatorLabel: '576 reworded pairs',
    axis: ['0%', '10%', '20%', '30%', '40%'],
    caption: 'Stage 1: tight-kl 129/576 versus plain-control 0/576. Same budget and optimizer settings; different seeds and selected steps.',
  },
  plain: {
    denominator: 192, max: 40, unit: '0–40% scale', denominatorLabel: '192 plain pairs',
    axis: ['0%', '10%', '20%', '30%', '40%'],
    caption: 'Plain-format paired exact: tight-kl 45/192, plain-control 37/192, and main 42/192.',
  },
  loss: {
    denominator: null, max: 0.4, unit: '0–0.40 nats/token', denominatorLabel: 'lower is better',
    axis: ['0', '0.10', '0.20', '0.30', '0.40'],
    caption: 'Participant cross-entropy drift from base. main moves from 4.1896 to 4.2617 across 143,773 held-out tokens.',
  },
};

const metricTabs = document.querySelector('.metric-tabs');
const metricPanel = document.getElementById('metric-panel');
const metricCaption = document.getElementById('metric-caption');
const metricUnit = document.getElementById('metric-unit');
const metricDenominator = document.getElementById('metric-denominator');
const axisLabels = [...document.querySelectorAll('.axis span')];
const chartRows = [...document.querySelectorAll('.bar-row')].map(row => ({
  row,
  revision: row.dataset.revision,
  model: row.querySelector('.bar-model'),
  fill: row.querySelector('.bar-fill'),
  value: row.querySelector('.bar-value'),
  values: Object.fromEntries(['paired', 'reworded', 'plain', 'loss'].map(key => [key, Number(row.dataset[key])])),
}));

// Persistent identities are assigned once. No row is rebuilt or identified by rank.
for (const item of chartRows) {
  item.model.style.viewTransitionName = `name-${item.revision}`;
  item.fill.style.viewTransitionName = `fill-${item.revision}`;
  item.value.style.viewTransitionName = `value-${item.revision}`;
}
metricCaption.style.viewTransitionName = 'metric-caption';
document.querySelector('.axis').style.viewTransitionName = 'metric-axis';
metricTabs.querySelector('.tabs-plane').style.viewTransitionName = 'metric-tab-plane';

let selectedMetric = 'paired';
let metricControls;

function renderMetric(button, animate = true) {
  const next = button.dataset.view;
  if (next === selectedMetric) return;
  selectedMetric = next;
  const metric = METRICS[next];
  transition(() => {
    for (const tab of metricControls.buttons) {
      const selected = tab === button;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    }
    metricPanel.setAttribute('aria-labelledby', button.id);
    movePlane(metricControls.plane, button, metricTabs);
    metricUnit.textContent = metric.unit;
    metricDenominator.textContent = metric.denominatorLabel;
    metricCaption.textContent = metric.caption;
    axisLabels.forEach((label, index) => { label.textContent = metric.axis[index]; });
    for (const item of chartRows) {
      const value = item.values[next];
      item.row.style.setProperty('--share', value / metric.max);
      if (next === 'loss') {
        item.value.innerHTML = item.revision === 'base' ? 'reference <small>base</small>' : `+${value.toFixed(4)} <small>nats/token</small>`;
      } else {
        const percentage = value / metric.denominator * 100;
        item.value.innerHTML = `${percentage.toFixed(2)}% <small>${value}/${metric.denominator}</small>`;
      }
    }
  }, animate);
}

metricControls = setupTabs(metricTabs, renderMetric);

const QUESTIONS = {
  testing: { question: 'What did the participant say about testing?', target: 'We added automated tests after a bad release.' },
  friday: { question: 'What did the participant say about Friday?', target: 'Reviews still take most of Friday.' },
};
const taskTabs = document.querySelector('.task-tabs');
const taskPanel = document.getElementById('task-panel');
const questionText = document.getElementById('question-text');
const sourcePassage = document.querySelector('.source-passage');
const sourceHighlight = document.querySelector('.source-highlight');
const targets = [...document.querySelectorAll('.task-target')];
sourceHighlight.style.viewTransitionName = 'source-highlight';
taskTabs.querySelector('.tabs-plane').style.viewTransitionName = 'task-tab-plane';
questionText.style.viewTransitionName = 'task-question';
let selectedQuestion = 'testing';
let taskControls;

function renderQuestion(button, animate = true) {
  const next = button.dataset.question;
  if (next === selectedQuestion) return;
  selectedQuestion = next;
  const question = QUESTIONS[next];
  transition(() => {
    for (const tab of taskControls.buttons) {
      const selected = tab === button;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    }
    taskPanel.setAttribute('aria-labelledby', button.id);
    movePlane(taskControls.plane, button, taskTabs);
    questionText.textContent = question.question;
    for (const target of targets) target.hidden = target.dataset.target !== next;
    movePlane(sourceHighlight, document.querySelector(`[data-sentence="${next}"]`), sourcePassage);
  }, animate);
}

taskControls = setupTabs(taskTabs, renderQuestion);
// JS enhances a complete static example: only the active target is hidden after initialization.
targets.forEach(target => { target.hidden = target.dataset.target !== selectedQuestion; });
sourceHighlight.hidden = false;

function remeasure() {
  const metricButton = metricTabs.querySelector(`[data-view="${selectedMetric}"]`);
  const taskButton = taskTabs.querySelector(`[data-question="${selectedQuestion}"]`);
  movePlane(metricControls.plane, metricButton, metricTabs);
  movePlane(taskControls.plane, taskButton, taskTabs);
  movePlane(sourceHighlight, document.querySelector(`[data-sentence="${selectedQuestion}"]`), sourcePassage);
}

const observer = new ResizeObserver(remeasure);
observer.observe(metricTabs);
observer.observe(taskTabs);
observer.observe(sourcePassage);
document.fonts.ready.then(remeasure);
