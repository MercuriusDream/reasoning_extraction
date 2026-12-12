import { arrive, leaveTo, readyAhead, unveilOnReturn } from './veil.js';

const home = document.querySelector('.home-link');
home.addEventListener('click', event => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  leaveTo(home.href);
});
unveilOnReturn();
readyAhead(home.href);
arrive();

// Direct links in the model card should reveal the corresponding note.
function revealNote() {
  const target = document.getElementById(location.hash.slice(1));
  if (target instanceof HTMLDetailsElement) target.open = true;
}
revealNote();
addEventListener('hashchange', revealNote);
