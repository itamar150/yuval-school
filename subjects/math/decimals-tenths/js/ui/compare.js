// "A (circle) B" with three sign buttons. Everything is left to right so < and > are never mirrored.
import { h } from './dom.js';

const SIGNS = ['<', '=', '>'];

export function createCompare({ a, b, onChange = () => {} }) {
  let value = null;
  let locked = false;
  const circle = h('span', { class: 'cmp-circle num', dir: 'ltr', 'data-role': 'circle' }, '');
  const buttons = SIGNS.map((s) => h('button', { class: 'sign-btn num', dir: 'ltr', type: 'button', 'data-sign': s, 'aria-label': s === '<' ? 'קטן מ' : s === '>' ? 'גדול מ' : 'שווה ל', onclick: () => pick(s) }, s));
  function paint() {
    circle.textContent = value || '';
    buttons.forEach((x) => x.classList.toggle('sel', x.dataset.sign === value));
  }
  function pick(s) {
    if (locked) return;
    value = s; paint(); onChange();
  }
  const row = h('div', { class: 'cmp-row num', dir: 'ltr', 'data-role': 'cmp-row' },
    h('span', { class: 'num', dir: 'ltr', 'data-role': 'left' }, a.text), circle, h('span', { class: 'num', dir: 'ltr', 'data-role': 'right' }, b.text));
  return {
    el: h('div', { class: 'cmp' }, row, h('div', { class: 'signs', dir: 'ltr' }, buttons)),
    get() { return value; },
    lock(bool) { locked = bool; buttons.forEach((x) => { x.disabled = bool; }); },
    showSolution(sign) { value = sign; paint(); circle.classList.add('good'); },
  };
}
