// The answer: one to three number boxes (whole, numerator, denominator) and one keypad. One box is active at a time.
import { h } from './dom.js';
import { BOXES, solution } from '../engine/stations.js';
import { N, F, M } from '../engine/text.js';

const LABEL = { w: 'שלמים', n: 'מונה', d: 'מכנה', r: 'התשובה' };
const MAX_DIGITS = 3;

export function createBoxes({ item, onChange, guided }) {
  const defs = BOXES[item.type];
  const vals = defs.map(() => '');
  let marks = null; // after a first mistake: which boxes were right
  let active = 0;
  let locked = false;

  const btns = defs.map((b, i) => h('button', { class: 'bx num' + (b.id === 'r' ? ' single' : ''), dir: 'ltr', type: 'button', 'data-box': b.id, onclick: () => { if (!locked) { active = i; paint(); } } }));
  const by = Object.fromEntries(defs.map((b, i) => [b.id, btns[i]]));
  const guide = h('div', { class: 'bx-guide', 'aria-live': 'polite' });
  const frac = by.d ? h('span', { class: 'bx-frac' }, by.n, h('span', { class: 'bx-bar' }), by.d) : null;
  const prompt = item.type === 'part'
    ? h('div', { class: 'ask', 'data-role': 'prompt', html: `כמה זה ${F(item.n, item.d)} מתוך ${N(item.q)}?` })
    : null;
  const row = prompt
    ? h('div', { class: 'bx-row' }, by.r)
    : h('div', { class: 'bx-row' },
      h('span', { 'data-role': 'prompt', html: item.type === 'tomixed' ? F(item.a, item.d) : M(item.w, item.n, item.d) }),
      h('span', null, '='), by.w || null, frac);

  function paint() {
    btns.forEach((b, i) => {
      b.textContent = vals[i];
      b.classList.toggle('filled', vals[i] !== '');
      b.classList.toggle('active', !locked && i === active);
      b.classList.toggle('good', Boolean(marks && marks[i] === true));
      b.classList.toggle('bad', Boolean(marks && marks[i] === false));
      b.disabled = locked;
      b.setAttribute('aria-label', `${LABEL[defs[i].id]}: ${vals[i] || 'ריק'}`);
    });
    guide.textContent = locked ? '' : guided ? defs[active].guide : defs.length > 1 ? LABEL[defs[active].id] : '';
  }
  const next = () => {
    if (locked) return;
    // the next box that still needs work, or simply the following one
    const order = defs.map((_, k) => (active + 1 + k) % defs.length);
    active = order.find((i) => vals[i] === '' || marks?.[i] === false) ?? order[0];
    paint();
  };
  function press(key) {
    if (locked) return;
    if (key === 'back') {
      if (vals[active] === '' && active > 0) active -= 1;
      else vals[active] = marks?.[active] === false ? '' : vals[active].slice(0, -1); // a red box is cleared at once
    } else {
      const base = marks?.[active] === false || vals[active] === '0' ? '' : vals[active]; // typing in a red box replaces it
      if (base.length >= MAX_DIGITS) return;
      vals[active] = base + key;
    }
    if (marks) marks[active] = null;
    paint();
    onChange();
  }

  const layout = ['7', '8', '9', '4', '5', '6', '1', '2', '3', defs.length > 1 ? 'next' : '', '0', 'back'];
  const keys = h('div', { class: 'pad', dir: 'ltr' }, layout.map((k) => (!k
    ? h('span', { class: 'key blank' })
    : h('button', { class: 'key' + (k === 'next' ? ' next' : ''), type: 'button', 'data-k': k, 'aria-label': k === 'next' ? 'למשבצת הבאה' : k === 'back' ? 'מחיקה' : k, onclick: () => (k === 'next' ? next() : press(k)) },
      k === 'next' ? '➜' : k === 'back' ? '⌫' : k))));

  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.modal')) return;
    if (/^\d$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace') press('back');
    else return;
    e.preventDefault();
  };
  document.addEventListener('keydown', onKey);
  paint();

  return {
    el: h('div', null, prompt, row, guide, h('div', { class: 'pad-wrap' }, keys)),
    get: () => vals.slice(),
    ready: () => vals.every((v) => v !== ''),
    next,
    markResult(r) { marks = r.marks.slice(); active = Math.max(0, marks.indexOf(false)); paint(); },
    lock(good) {
      locked = true;
      if (good) marks = defs.map(() => true);
      keys.hidden = true;
      paint();
    },
    showSolution() { solution(item).forEach((v, i) => { vals[i] = v; }); marks = defs.map(() => true); paint(); },
    destroy() { document.removeEventListener('keydown', onKey); },
  };
}
