// Number line 0..2 with 21 ticks (every tenth). Left to right, 0 on the left, 2 on the right.
import { h } from './dom.js';
import { fmt } from '../engine/tenths.js';

const NS = 'http://www.w3.org/2000/svg';
const VB_W = 400;
const X0 = 20;
const STEP = 18;
export const tickX = (i) => X0 + i * STEP;
const svg = (tag, attrs = {}, text) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (text !== undefined) el.textContent = text;
  return el;
};

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const FROG_Y = 46;

/** mode 'place': a number chip on top, the child picks a tick. mode 'read': an arrow marks t, the child types it.
 *  Lesson modes: 'walk' = a frog (emoji) stands on the chosen tick and hops with the arrows or a tap; 'view' = display only, segment = [from, to] ticks drawn thick. */
export function createLine({ mode, t, segment = null, onChange = () => {} }) {
  const walk = mode === 'walk';
  let selected = walk ? 0 : null;
  let locked = false;
  const root = svg('svg', { class: 'line-svg', viewBox: `0 0 ${VB_W} 110`, role: 'img', 'aria-label': 'ישר מספרים מ-0 עד 2', 'data-mode': mode });
  if (segment) {
    root.append(svg('line', { class: 'seg', x1: tickX(segment[0]), y1: 70, x2: tickX(segment[1]), y2: 70 }));
  }
  root.append(svg('line', { x1: tickX(0) - 6, y1: 70, x2: tickX(20) + 6, y2: 70, stroke: '#1f2a52', 'stroke-width': 2.5 }));
  for (let i = 0; i <= 20; i += 1) {
    const long = i % 10 === 0;
    root.append(svg('line', { class: 'tick', 'data-i': i, x1: tickX(i), x2: tickX(i), y1: long ? 52 : 60, y2: 70 }));
    if (long) root.append(svg('text', { class: 'tick-lab', x: tickX(i), y: 96, 'text-anchor': 'middle' }, String(i / 10)));
  }
  if (segment) for (const i of segment) root.append(svg('text', { class: 'seg-lab', x: tickX(i), y: 96, 'text-anchor': 'middle' }, fmt(i)));
  const layer = svg('g');
  root.append(layer);
  if (mode === 'place') {
    layer.append(svg('rect', { class: 'chip-box', x: 160, y: 4, width: 80, height: 32, rx: 12 }));
    layer.append(svg('text', { class: 'chip-txt', x: 200, y: 27, 'text-anchor': 'middle', 'data-role': 'chip' }, fmt(t)));
  }
  const dyn = svg('g', { 'data-role': 'dyn' });
  root.append(dyn);

  const arrowAt = (i, cls) => {
    const x = tickX(i);
    dyn.append(svg('path', { class: `mk ${cls}`, d: `M${x} 49 L${x - 8} 30 L${x + 8} 30 Z`, 'data-role': 'arrow', 'data-i': i }));
  };
  let frog = null;
  let frogBox = null;
  let frogAt = null;
  let hop = null;
  if (walk) {
    frogBox = svg('rect', { class: 'frog-box', x: -18, y: -30, width: 36, height: 36, rx: 10 });
    frog = svg('g', { class: 'frog', 'aria-hidden': 'true' });
    frog.append(frogBox, svg('text', { x: 0, y: -4, 'text-anchor': 'middle', 'font-size': 26 }, '🐸'));
    root.append(frog);
  }
  const moveFrog = () => {
    const x = tickX(selected);
    const to = `translate(${x}px, ${FROG_Y}px)`;
    hop?.cancel();
    if (frogAt !== null && frogAt !== x && !reduced() && frog.animate) {
      hop = frog.animate([{ transform: `translate(${frogAt}px, ${FROG_Y}px)` }, { transform: `translate(${(frogAt + x) / 2}px, ${FROG_Y - 16}px)` }, { transform: to }], { duration: 250 });
    }
    frog.style.transform = to;
    frogAt = x;
    root.setAttribute('data-selected', selected);
  };
  const draw = () => {
    if (walk) { moveFrog(); return; }
    while (dyn.firstChild) dyn.removeChild(dyn.firstChild);
    if (mode === 'read') { arrowAt(t, ''); return; }
    if (selected === null) return;
    const x = tickX(selected);
    dyn.append(svg('line', { class: 'mk', x1: 200, y1: 36, x2: x, y2: 52, 'stroke-width': 2.5 }));
    dyn.append(svg('circle', { class: 'mk', cx: x, cy: 70, r: 6, 'data-role': 'marker', 'data-i': selected }));
    root.setAttribute('data-selected', selected);
  };
  draw();
  if (walk) root.setAttribute('data-selected', 0);

  const select = (i) => {
    if (locked) return;
    selected = Math.max(0, Math.min(20, i));
    draw();
    onChange();
  };
  if (mode === 'place' || walk) {
    root.addEventListener('click', (e) => {
      const r = root.getBoundingClientRect();
      const vx = ((e.clientX - r.left) / r.width) * VB_W;
      select(Math.round((vx - X0) / STEP));
    });
  }
  const left = h('button', { class: 'arrow-btn', type: 'button', 'aria-label': walk ? 'קפיצה אחורה' : 'שנתה שמאלה', 'data-dir': 'left', onclick: () => select(selected === null ? 0 : selected - 1) }, '◀');
  const right = h('button', { class: 'arrow-btn', type: 'button', 'aria-label': walk ? 'קפיצה קדימה' : 'שנתה ימינה', 'data-dir': 'right', onclick: () => select(selected === null ? 1 : selected + 1) }, '▶');
  const controls = mode === 'place' || walk ? h('div', { class: 'line-ctl', dir: 'ltr' }, left, right) : null;

  return {
    el: h('div', { class: 'line-wrap' }, root, controls),
    svg: root,
    get selected() { return selected; },
    select,
    /** lesson helpers: a green tick, a green frame around the frog */
    markTick(i, on) { root.querySelector(`.tick[data-i="${i}"]`)?.classList.toggle('hl', on); },
    frogOk(on) { frogBox?.classList.toggle('ok', on); },
    lock(b) { locked = b; left.disabled = b; right.disabled = b; },
    showSolution() {
      if (mode === 'read') { while (dyn.firstChild) dyn.removeChild(dyn.firstChild); arrowAt(t, 'sol'); return; }
      const x = tickX(t);
      dyn.append(svg('circle', { class: 'mk sol', cx: x, cy: 70, r: 7, 'data-role': 'solution', 'data-i': t }));
      dyn.append(svg('line', { class: 'mk sol', x1: 200, y1: 36, x2: x, y2: 52, 'stroke-width': 2.5 }));
    },
  };
}
