// Word problem in two parts: an equation ([ ] op [ ] = [ ]) built from the numbers of the story, then a verbal answer.
import { h } from './dom.js';
import { fmt } from '../engine/tenths.js';
import { createPad } from './pad.js';

export function createProblem({ item, onChange = () => {} }) {
  let slots = [null, null]; // each: { value, chip } or null
  let op = null;
  let phase = 0;
  let chosen = null;
  let locked = false;
  let optLocked = false;
  const pad = createPad({ dot: true, onChange, inline: true });

  const chips = [item.a, item.b].map((v, i) => h('button', { class: 'chip num', dir: 'ltr', type: 'button', 'data-chip': i, onclick: () => place(i) }, fmt(v)));
  const slotEls = [0, 1].map((i) => h('button', { class: 'slot num', dir: 'ltr', type: 'button', 'data-slot': i, 'aria-label': `מקום למספר ${i + 1}`, onclick: () => remove(i) }, '□'));
  const opEl = h('button', { class: 'slot num', dir: 'ltr', type: 'button', 'data-role': 'op', 'aria-label': 'מקום לסימן', onclick: () => { if (!locked) { op = null; paint(); onChange(); } } }, '○');
  const opButtons = ['+', '−'].map((s) => h('button', { class: 'sign-btn num', dir: 'ltr', type: 'button', 'data-op': s === '+' ? '+' : '-', 'aria-label': s === '+' ? 'פלוס' : 'מינוס', onclick: () => { if (!locked) { op = s === '+' ? '+' : '-'; paint(); onChange(); } } }, s));

  function paint() {
    slotEls.forEach((el, i) => {
      el.textContent = slots[i] ? fmt(slots[i].value) : '□';
      el.classList.toggle('filled', Boolean(slots[i]));
    });
    chips.forEach((c, i) => { c.disabled = locked || slots.some((s) => s && s.chip === i); });
    opEl.textContent = op === null ? '○' : op === '+' ? '+' : '−';
    opEl.classList.toggle('filled', op !== null);
    opButtons.forEach((b) => b.classList.toggle('sel', b.dataset.op === op));
  }
  function place(i) {
    if (locked) return;
    const free = slots.findIndex((s) => s === null);
    if (free < 0) return;
    slots[free] = { value: i === 0 ? item.a : item.b, chip: i };
    paint(); onChange();
  }
  function remove(i) {
    if (locked || !slots[i]) return;
    slots[i] = null; paint(); onChange();
  }

  const eq = h('div', { class: 'eq num', dir: 'ltr', 'data-role': 'equation' }, slotEls[0], opEl, slotEls[1], h('span', { class: 'num', dir: 'ltr' }, '='), pad.input);
  const part1 = h('div', { class: 'part1' },
    h('div', { class: 'part-title' }, 'תרגיל:'),
    h('div', { class: 'chips', dir: 'ltr' }, chips), eq,
    h('div', { class: 'opbtns', dir: 'ltr' }, opButtons), h('div', { class: 'pad-wrap' }, pad.keys));
  const optEls = item.options.map((o, i) => h('button', { class: 'opt', type: 'button', 'data-opt': i, 'data-kind': o.kind, html: o.html, onclick: () => { if (!optLocked) { chosen = i; optEls.forEach((x, j) => x.classList.toggle('sel', j === i)); onChange(); } } }));
  const part2 = h('div', { class: 'part2', hidden: true }, h('div', { class: 'part-title' }, 'תשובה מילולית:'), optEls);
  function lockEquation(b) {
    locked = b;
    pad.lock(b);
    opButtons.forEach((x) => { x.disabled = b; });
    slotEls.forEach((x) => { x.disabled = b; }); opEl.disabled = b;
    paint();
  }
  paint();

  return {
    el: h('div', { class: 'problem' }, h('p', { class: 'story', html: item.story }), part1, part2),
    phases: 2,
    get phase() { return phase; },
    get() { return phase === 0 ? { n1: slots[0]?.value ?? null, op, n2: slots[1]?.value ?? null, res: pad.value } : chosen; },
    ready() { return phase === 0 ? Boolean(slots[0] && slots[1] && op && pad.value !== '') : chosen !== null; },
    lock(b) {
      if (phase === 1) { optLocked = b; optEls.forEach((x) => { x.disabled = b; }); return; }
      lockEquation(b);
    },
    nextPhase() { lockEquation(true); phase = 1; chosen = null; part2.hidden = false; optEls.forEach((x) => x.classList.remove('sel')); },
    showSolution() {
      if (phase === 0) {
        slots = [{ value: item.a, chip: 0 }, { value: item.b, chip: 1 }]; op = item.op; pad.set(fmt(item.r));
        paint(); slotEls.forEach((x) => x.classList.add('good')); opEl.classList.add('good'); pad.input.classList.add('good');
      } else optEls.forEach((x) => x.classList.toggle('good', x.dataset.kind === 'correct'));
    },
    destroy() { pad.destroy(); },
  };
}
