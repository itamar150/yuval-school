// Small pieces shared by the lessons (LESSONS-001): the chocolate, number chips, answer options.
import { h } from './dom.js';
import { createPicture } from './strips.js';

export const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** one short "pop" on an element (class removed when it ends); nothing with reduced motion */
export function pop(el, cls = 'pop') {
  if (reduced()) return;
  el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
  el.addEventListener('animationend', () => el.classList.remove(cls), { once: true });
}

/** a chocolate: 2x5 cells, grooves, selected cell = gold with a white ring. Interactive cells are buttons "קובייה N" with aria-pressed. */
export function chocolate({ cells, interactive, onChange, label = 'שוקולד עם 10 קוביות', hidden = false }) {
  const pic = createPicture({ shape: 'rect', cells, interactive, onChange, label: 'קובייה', pressed: true });
  pic.cells.forEach((c, k) => { c.dataset.n = k + 1; });
  if (interactive) pic.cells.forEach((c) => c.addEventListener('click', () => { if (c.classList.contains('on')) pop(c); }));
  const box = h('div', { class: 'choco' }, pic.el);
  const wrap = h('div', { class: 'choco-wrap', role: hidden ? null : 'group', 'aria-label': hidden ? null : label, 'aria-hidden': hidden ? 'true' : null }, box);
  return { pic, box, wrap };
}

/** a small, silent chocolate with the first k cells yellow (support picture next to a number; hidden from screen readers) */
export function miniChoco(k, cls = 'mini') {
  const c = chocolate({ cells: Array.from({ length: 10 }, (_, i) => i < k), interactive: false, hidden: true });
  c.box.classList.add(cls);
  return c.wrap;
}

/** a row of number chips (left to right). pick(i) selects one, onPick(i) is called on a tap. */
export function chips(values, { onPick, selected = null }) {
  const btns = values.map((v, i) => h('button', { class: 'chip num', dir: 'ltr', type: 'button', 'data-i': i, onclick: () => { mark(i); onPick(i); } }, v));
  const mark = (i) => btns.forEach((b, k) => b.classList.toggle('sel', k === i));
  if (selected !== null) mark(selected);
  return { el: h('div', { class: 'chips', dir: 'ltr' }, btns), btns, mark };
}

/** answer options (.opt): items = [{ html }]; onPick(i, button) */
export function options(items, onPick) {
  const btns = items.map((it, i) => h('button', { class: 'opt', type: 'button', 'data-opt': i, html: it.html, onclick: () => onPick(i, btns[i]) }));
  return { el: h('div', { class: 'opts' }, btns), btns };
}
