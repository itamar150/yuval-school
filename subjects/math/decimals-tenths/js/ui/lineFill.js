// "Fill the missing numbers" on the 0..2 number line (item type lf): 2 ticks show a number, 3 ticks have an empty box.
// One keypad is shared by the boxes; the active box takes the typing. Left to right, 0 on the left.
import { h } from './dom.js';
import { createPad } from './pad.js';
import { fmt, parse } from '../engine/tenths.js';
import { tickX } from './numberLine.js';

const NS = 'http://www.w3.org/2000/svg';
const VB_W = 400;
const VB_H = 76;
const svgEl = (tag, attrs) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};
const pct = (i) => `${((tickX(i) / VB_W) * 100).toFixed(3)}%`;

export function createLineFill({ item, onChange = () => {} }) {
  const { blanks, hints } = item;
  const vals = blanks.map(() => '');
  const state = blanks.map(() => 'idle'); // idle | ok (right, locked) | bad (wrong, can be edited)
  let active = 0;
  let locked = false;

  const pad = createPad({
    dot: true,
    onChange: () => {
      vals[active] = pad.value;
      if (state[active] === 'bad') state[active] = 'idle';
      paint();
      onChange();
    },
  });

  // the line itself: axis, 21 ticks, a short connector under every tick that has a hint or a box
  const line = svgEl('svg', { class: 'lf-line', viewBox: `0 0 ${VB_W} ${VB_H}`, role: 'img', 'aria-label': 'ישר מספרים מ-0 עד 2', 'data-mode': 'fill' });
  line.append(svgEl('line', { x1: tickX(0) - 6, y1: 70, x2: tickX(20) + 6, y2: 70, stroke: '#1f2a52', 'stroke-width': 2.5 }));
  for (let i = 0; i <= 20; i += 1) {
    const long = i % 10 === 0;
    line.append(svgEl('line', { class: 'tick', 'data-i': i, x1: tickX(i), x2: tickX(i), y1: long ? 52 : 60, y2: 70 }));
  }
  // the tick of every box is tall and coloured (the active box's tick is the strongest); given ticks are lightly marked
  const tickOf = (i) => line.querySelector(`.tick[data-i="${i}"]`);
  for (const i of hints) { tickOf(i).classList.add('lf-tick-hint'); tickOf(i).setAttribute('y1', 50); }
  for (const i of blanks) { tickOf(i).classList.add('lf-tick-blank'); tickOf(i).setAttribute('y1', 44); }
  for (const i of [...hints, ...blanks]) line.append(svgEl('line', { class: `lf-conn${blanks.includes(i) ? ' blank' : ''}`, 'data-i': i, x1: tickX(i), x2: tickX(i), y1: 70, y2: VB_H }));

  // labels and boxes share one row under the line (the row of the 0 / 1 / 2 labels)
  const at = (i, node) => { node.style.left = pct(i); return node; };
  const row = h('div', { class: 'lf-row', dir: 'ltr' },
    [0, 10, 20].map((i) => at(i, h('span', { class: 'lf-lab num', 'data-i': i }, String(i / 10)))),
    hints.map((i) => at(i, h('span', { class: 'lf-hint num', 'data-i': i, 'data-role': 'hint' }, fmt(i)))));
  const boxes = blanks.map((t, k) => {
    const b = h('button', { class: 'lf-box num', type: 'button', 'data-i': t, 'data-k': k, 'data-role': 'box', 'aria-label': `משבצת ${k + 1}`, onclick: () => choose(k) });
    row.append(at(t, h('span', { class: 'lf-stem', 'data-i': t })), at(t, b));
    return b;
  });

  function paint() {
    boxes.forEach((b, k) => {
      b.textContent = vals[k];
      b.classList.toggle('active', k === active && !locked && state[k] !== 'ok');
      b.classList.toggle('good', state[k] === 'ok');
      b.classList.toggle('bad', state[k] === 'bad');
      b.classList.toggle('filled', vals[k] !== '');
      b.disabled = locked || state[k] === 'ok';
      const on = k === active && !locked && state[k] !== 'ok';
      tickOf(blanks[k]).classList.toggle('lf-tick-active', on);
      line.querySelector(`.lf-conn[data-i="${blanks[k]}"]`).classList.toggle('active', on);
      row.querySelector(`.lf-stem[data-i="${blanks[k]}"]`).classList.toggle('active', on);
    });
  }
  function choose(k) {
    if (locked || state[k] === 'ok') return;
    active = k;
    pad.input.value = vals[k];
    paint();
  }
  paint();

  const el = h('div', { class: 'lf-wrap' },
    h('div', { class: 'lf-card' }, line, row),
    h('div', { class: 'pad-wrap' }, pad.keys));

  return {
    el,
    get: () => vals.slice(),
    ready: () => vals.every((v) => v !== ''),
    /** after a first wrong answer: right boxes turn green and stay, wrong ones turn red and wait for a new number */
    markResult(result) {
      const marks = result?.marks || [];
      marks.forEach((right, k) => { state[k] = right ? 'ok' : 'bad'; });
      const next = state.findIndex((s) => s !== 'ok');
      if (next >= 0) { active = next; pad.input.value = vals[next]; }
      paint();
    },
    lock(b) {
      locked = b;
      pad.lock(b);
      if (b) vals.forEach((v, k) => { if (parse(v).ok && parse(v).t === blanks[k]) state[k] = 'ok'; });
      paint();
    },
    showSolution() {
      blanks.forEach((t, k) => { vals[k] = fmt(t); state[k] = 'ok'; });
      paint();
    },
    destroy: () => pad.destroy(),
  };
}
