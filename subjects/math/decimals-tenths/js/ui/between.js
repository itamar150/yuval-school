// "a < [ ] < b" with the keypad. The whole row is left to right.
import { h } from './dom.js';
import { fmt } from '../engine/tenths.js';
import { createPad } from './pad.js';

export function createBetween({ a, b, onChange = () => {} }) {
  const pad = createPad({ dot: true, onChange, inline: true });
  const sign = () => h('span', { class: 'num', dir: 'ltr' }, '<');
  const row = h('div', { class: 'between-row num', dir: 'ltr', 'data-role': 'between-row' },
    h('span', { class: 'num', dir: 'ltr', 'data-role': 'left' }, fmt(a)), sign(), pad.input, sign(), h('span', { class: 'num', dir: 'ltr', 'data-role': 'right' }, fmt(b)));
  return {
    el: h('div', { class: 'between' }, row, h('div', { class: 'pad-wrap' }, pad.keys)),
    pad,
    get() { return pad.value; },
    lock(bool) { pad.lock(bool); },
    showSolution(v) { pad.set(v); pad.input.classList.add('good'); },
    destroy() { pad.destroy(); },
  };
}
