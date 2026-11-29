// Pictures of tenths: a strip of 10 cells, a 2x5 rectangle, or two strips. The strip starts at the right (reading order).
import { h } from './dom.js';

/** shape: 'strip' | 'rect' | 'two' | 'one' (one = a single strip to colour). cells: array of booleans. */
export function createPicture({ shape, cells, interactive = false, onChange = () => {}, label = 'תא', pressed = false }) {
  const total = shape === 'two' ? 20 : 10;
  const state = Array.from({ length: total }, (_, i) => Boolean(cells?.[i]));
  const els = [];
  const make = (i) => {
    const c = h(interactive ? 'button' : 'span', {
      class: 'cell' + (state[i] ? ' on' : ''), 'data-i': i, type: interactive ? 'button' : null,
      'aria-label': interactive ? `${label} ${i + 1}` : null,
      'aria-pressed': interactive && pressed ? String(state[i]) : null,
    });
    if (interactive) {
      c.addEventListener('click', () => {
        state[i] = !state[i];
        c.classList.toggle('on', state[i]);
        if (pressed) c.setAttribute('aria-pressed', String(state[i]));
        onChange();
      });
    }
    els.push(c);
    return c;
  };
  const strip = (from) => h('div', { class: 'strip', 'data-strip': from / 10 }, Array.from({ length: 10 }, (_, k) => make(from + k)));
  let body;
  if (shape === 'rect') body = h('div', { class: 'rect' }, Array.from({ length: 10 }, (_, k) => make(k)));
  else if (shape === 'two') body = h('div', { class: 'strips two' }, strip(0), strip(10));
  else body = h('div', { class: 'strips' }, strip(0));
  const el = h('div', { class: 'pic-wrap', 'data-shape': shape }, body);
  return {
    el,
    cells: els,
    get() { return state.slice(); },
    count() { return state.filter(Boolean).length; },
    clear() { state.fill(false); els.forEach((c) => c.classList.remove('on')); onChange(); },
    /** draws a programmed state (does not call onChange) */
    set(next) {
      els.forEach((c, i) => {
        state[i] = Boolean(next?.[i]);
        c.classList.toggle('on', state[i]);
        if (interactive && pressed) c.setAttribute('aria-pressed', String(state[i]));
      });
    },
    lock(b) { els.forEach((c) => { c.disabled = b; }); },
    /** marks the cells that should have been coloured (first t cells of each strip, in reading order) */
    markSolution(t) {
      const mark = (from, n) => { for (let k = 0; k < n; k += 1) els[from + k].classList.add('sol'); };
      if (shape === 'two') { mark(0, 10); mark(10, t - 10); } else mark(0, t);
    },
  };
}
