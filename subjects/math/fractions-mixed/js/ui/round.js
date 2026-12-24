// Plays one round (practice, worksheet part or mock test) question by question.
import { h } from './dom.js';
import { createBoxes } from './boxes.js';
import { evaluate, hint, explain, PRAISE, STATIONS } from '../engine/stations.js';
import { openConfirm } from './modal.js';

/** results: practice [{ item, firstTry }], mock [{ item, correct, answer }]. onAnswered(item) = the question is over. */
export function runRound({ items, mode, root, level = null, onAnswered, onFinish, onExit }) {
  const mock = mode === 'mock';
  let idx = 0;
  let widget = null;
  let attempts = 0;
  let over = false; // this question is finished
  let hinted = null; // the answer that got the hint: "check" stays off until it changes
  let destroyed = false;
  const results = [];

  const progress = h('div', { class: 'progress', id: 'progress' });
  const card = h('section', { class: 'card q', id: 'q' });
  root.replaceChildren(h('main', { class: 'round' },
    h('div', { class: 'round-head' },
      h('button', { class: 'btn small', id: 'exit', type: 'button', onclick: confirmExit }, 'יציאה'), progress,
      level ? h('div', { class: 'level-tag', id: 'level-tag', 'data-level': level }, `רמה ${level}`) : null),
    card));

  const fbBox = h('div', { id: 'feedback', role: 'status', 'aria-live': 'polite' });
  const actions = h('div', { class: 'actions' });

  const onDocKey = (e) => {
    if (e.key !== 'Enter' || document.querySelector('.modal')) return;
    const primary = card.querySelector('#next, #check:not(:disabled)');
    if (primary) { e.preventDefault(); primary.click(); } else if (document.activeElement?.tagName !== 'BUTTON') widget.next();
  };
  document.addEventListener('keydown', onDocKey);

  function destroy() {
    destroyed = true;
    document.removeEventListener('keydown', onDocKey);
    widget?.destroy();
  }
  function confirmExit() {
    openConfirm({ text: 'לצאת? הסבב הזה לא יישמר.', yes: 'כן', no: 'לא', onYes: () => { destroy(); onExit(); } });
  }
  const updateCheck = () => {
    const b = actions.querySelector('#check');
    if (b) b.disabled = !widget.ready() || JSON.stringify(widget.get()) === hinted;
  };
  const feedback = (cls, html, extra) => fbBox.replaceChildren(...(cls ? [h('div', { class: `fb ${cls}` }, h('div', { class: 'fb-text', html }), extra)] : []));

  function renderItem() {
    const item = items[idx];
    widget?.destroy();
    attempts = 0; over = false; hinted = null;
    widget = createBoxes({ item, onChange: updateCheck, guided: !mock });
    progress.textContent = `שאלה ${idx + 1} מתוך ${items.length}`;
    const label = mode === 'sheet' ? `שאלה ${item.no} בדף` : mock ? STATIONS.find((s) => s.id === item.type).name : null;
    feedback(null);
    actions.replaceChildren(h('button', { class: 'btn primary', id: 'check', type: 'button', disabled: true, onclick: onCheck }, 'בדיקה'));
    card.replaceChildren(...[label ? h('div', { class: 'q-label', id: 'q-label' }, label) : null,
      h('h2', { class: 'instruction', id: 'instruction' }, item.instruction), widget.el, fbBox, actions].filter(Boolean));
    card.dataset.key = item.key;
    card.dataset.type = item.type;
  }

  function onCheck() {
    if (over || destroyed || !widget.ready()) return;
    const item = items[idx];
    const answer = widget.get();
    const r = evaluate(item, answer);
    const right = r.status === 'correct';
    if (mock) {
      over = true;
      results.push({ item, correct: right, answer });
      onAnswered(item);
      advance();
    } else if (right) {
      finishItem('good', attempts ? 'יפה שתיקנת!' : PRAISE[idx % PRAISE.length], attempts === 0);
    } else if (attempts === 0) {
      attempts = 1;
      hinted = JSON.stringify(answer);
      widget.markResult(r);
      feedback('hint', hint(item, answer), h('span', { class: 'try-again' }, 'נסי שוב.'));
      updateCheck();
      fbBox.scrollIntoView?.({ block: 'nearest' });
    } else {
      widget.showSolution();
      finishItem('reveal', explain(item), false);
    }
  }

  function finishItem(cls, html, firstTry) {
    over = true;
    widget.lock(cls === 'good');
    results.push({ item: items[idx], firstTry });
    onAnswered(items[idx]);
    feedback(cls, html);
    const next = h('button', { class: 'btn primary', id: 'next', type: 'button', onclick: () => { next.disabled = true; advance(); } }, idx === items.length - 1 ? 'סיום' : 'הבא');
    actions.replaceChildren(next);
  }
  function advance() {
    if (destroyed) return;
    if (idx + 1 >= items.length) { destroy(); onFinish(results); return; }
    idx += 1;
    renderItem();
    window.scrollTo(0, 0);
  }

  renderItem();
  return { destroy };
}
