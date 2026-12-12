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
