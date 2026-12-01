// Word problem in two parts (QUIZ-004): (1) the child builds the exercise herself, one box at a time:
// [ number ] [ sign ] [ number ] = [ result ]  (nothing is filled in for her), (2) a verbal answer: a full sentence.
import { h } from './dom.js';
import { fmt } from '../engine/tenths.js';
import { createPad } from './pad.js';

const GUIDE = ['כתבי את המספר הראשון בתרגיל.', 'חיבור או חיסור? בחרי סימן.', 'כתבי את המספר השני.', 'כמה יוצא? כתבי את התוצאה.'];
const LABEL = ['המספר הראשון', 'הסימן', 'המספר השני', 'התוצאה'];
const DONE_NUMBER = /^\d+\.\d$/; // a number with its tenths digit: the cursor moves on by itself

export function createProblem({ item, onChange = () => {} }) {
  const vals = ['', '', '', '']; // [first number, '+' | '-', second number, result] as typed
  const state = ['idle', 'idle', 'idle', 'idle']; // idle | ok (right, stays) | bad (wrong, can be edited)
  let active = 0;
  let phase = 0;
  let chosen = null;
  let locked = false;
  let optLocked = false;

  const next = () => {
    const from = [...vals.keys()].filter((k) => k > active && state[k] !== 'ok' && vals[k] === '');
    const before = [...vals.keys()].filter((k) => k < active && state[k] !== 'ok' && vals[k] === '');
    const to = from[0] ?? before[0];
    if (to !== undefined) choose(to);
  };
  const pad = createPad({
    dot: true,
    onChange: () => {
      if (locked) return;
      if (active === 1) { pad.input.value = ''; return; } // the sign is chosen with the two big buttons
      vals[active] = pad.input.value;
      if (state[active] === 'bad') state[active] = 'idle';
      paint();
      onChange();
      if (active !== 3 && DONE_NUMBER.test(vals[active])) next();
    },
    onBackEmpty: () => {
      if (locked) return;
      if (state[active] === 'bad' && vals[active] !== '') { vals[active] = ''; state[active] = 'idle'; paint(); onChange(); return; } // ⌫ on a red box clears it
      let k = active - 1;
      while (k >= 0 && state[k] === 'ok') k -= 1;
      if (k >= 0) choose(k);
    },
  });

  const boxes = [0, 1, 2, 3].map((k) => h('button', { class: 'pbox num', dir: 'ltr', type: 'button', 'data-k': k, 'aria-label': LABEL[k], onclick: () => choose(k) }));
  const guide = h('div', { class: 'px-guide', 'data-role': 'guide', 'aria-live': 'polite' });
  const eq = h('div', { class: 'eq px-eq num', dir: 'ltr', 'data-role': 'equation' }, boxes[0], boxes[1], boxes[2], h('span', { class: 'num', dir: 'ltr' }, '='), boxes[3]);
  const opButtons = [['+', 'מחברים', 'פלוס'], ['-', 'מחסרים', 'מינוס']].map(([op, word, label]) => h('button', {
    class: 'sign-btn op-big', dir: 'ltr', type: 'button', 'data-op': op, 'aria-label': `${label}, ${word}`, onclick: () => pickOp(op),
  }, h('span', { class: 'num', dir: 'ltr' }, op === '+' ? '+' : '−'), h('span', { dir: 'rtl' }, word)));
  const opRow = h('div', { class: 'opbtns', dir: 'ltr', 'data-role': 'opbtns' }, opButtons);
  const keys = h('div', { class: 'pad-wrap' }, pad.keys);

  function choose(k) {
    if (locked || state[k] === 'ok') return;
    active = k;
    // a red (wrong) box: the next key starts a new number instead of being added to the wrong one
    if (k !== 1) pad.input.value = state[k] === 'bad' ? '' : vals[k];
    paint();
  }
  function pickOp(op) {
    if (locked || state[1] === 'ok') return;
    vals[1] = op;
    if (state[1] === 'bad') state[1] = 'idle';
    paint();
    onChange();
    next();
  }
  function paint() {
    boxes.forEach((b, k) => {
      b.textContent = k === 1 ? (vals[1] === '' ? '?' : vals[1] === '+' ? '+' : '−') : vals[k];
      const on = k === active && !locked && state[k] !== 'ok';
      b.classList.toggle('active', on);
      b.classList.toggle('filled', vals[k] !== '');
      b.classList.toggle('good', state[k] === 'ok');
      b.classList.toggle('bad', state[k] === 'bad');
      b.disabled = locked || state[k] === 'ok';
    });
    opButtons.forEach((b) => { b.classList.toggle('sel', b.dataset.op === vals[1]); b.disabled = locked || state[1] === 'ok'; });
    guide.textContent = locked ? '' : GUIDE[active];
    guide.hidden = locked;
    opRow.hidden = locked || active !== 1;
    keys.hidden = locked || active === 1;
  }

  const part1 = h('div', { class: 'part1' }, h('div', { class: 'part-title' }, 'תרגיל:'), guide, eq, opRow, keys);
  const optEls = item.options.map((o, i) => h('button', { class: 'opt', type: 'button', 'data-opt': i, 'data-kind': o.kind, html: o.html, onclick: () => { if (!optLocked) { chosen = i; optEls.forEach((x, j) => x.classList.toggle('sel', j === i)); onChange(); } } }));
  const part2 = h('div', { class: 'part2', hidden: true }, h('div', { class: 'part-title' }, 'תשובה מילולית:'), optEls);
  function lockEquation(b) { locked = b; pad.lock(b); paint(); }
  paint();

  return {
    el: h('div', { class: 'problem' }, h('p', { class: 'story', html: item.story }), part1, part2),
    phases: 2,
    get phase() { return phase; },
    get() { return phase === 0 ? { n1: vals[0], op: vals[1] || null, n2: vals[2], res: vals[3] } : chosen; },
    ready() { return phase === 0 ? vals.every((v) => v !== '') : chosen !== null; },
    lock(b) {
      if (phase === 1) { optLocked = b; optEls.forEach((x) => { x.disabled = b; }); return; }
      lockEquation(b);
    },
    /** after a first wrong answer: right boxes turn green and stay, wrong ones turn red and wait for a new value */
    markResult(result) {
      if (phase !== 0 || !result?.marks) return;
      result.marks.forEach((right, k) => { state[k] = right ? 'ok' : 'bad'; });
      const first = state.findIndex((s) => s !== 'ok');
      if (first >= 0) { active = first; if (first !== 1) pad.input.value = ''; } // typing replaces the red value
      paint();
    },
    markCorrect() { if (phase === 0) { state.fill('ok'); paint(); } },
    nextPhase() { lockEquation(true); phase = 1; chosen = null; part2.hidden = false; optEls.forEach((x) => x.classList.remove('sel')); },
    showSolution() {
      if (phase === 0) {
        [vals[0], vals[1], vals[2], vals[3]] = [fmt(item.a), item.op, fmt(item.b), fmt(item.r)];
        state.fill('ok');
        paint();
      } else optEls.forEach((x) => x.classList.toggle('good', x.dataset.kind === 'correct'));
    },
    destroy() { pad.destroy(); },
  };
}
