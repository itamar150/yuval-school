// Plays one round (practice, worksheet or mock test) item by item.
import { h, clear } from './dom.js';
import { createWidget } from './widgets.js';
import { evaluate, hint, explain, PRAISE } from '../engine/stations.js';
import { safeSigns } from '../engine/text.js';
import { openConfirm } from './modal.js';
import { speakButton, stopSpeaking } from './speak.js';

const SECTION = { words: 'קוראים וכותבים במילים', pictures: 'ציורים של עשיריות', line: 'ישר המספרים', fractions: 'שבר פשוט ומספר עשרוני', compare: 'גדול, קטן או שווה', between: 'מספר באמצע', problems: 'בונוס' };

/**
 * opts: { items, mode: 'practice' | 'mock', root, onFinish(results), onExit() }
 * results (practice): [{ item, firstTry }]   results (mock): [{ item, correct, answers: [] }]
 */
export function runRound({ items, mode, root, level = null, onFinish, onExit }) {
  let idx = 0;
  let widget = null;
  let phase = 0;
  let attempts = 0;
  let busy = false; // set synchronously on press: a double tap never evaluates twice
  let advancing = false;
  let itemFirstTry = true;
  let itemCorrect = true;
  let answers = [];
  let hinted = null; // the serialized answer that got the hint: "check" stays off until the answer really changes
  const results = [];
  let destroyed = false;

  const head = h('div', { class: 'round-head' },
    h('button', { class: 'btn small', id: 'exit', type: 'button', onclick: () => confirmExit() }, 'יציאה'),
    h('div', { class: 'progress', id: 'progress' }, ''),
    level ? h('div', { class: 'level-tag', id: 'level-tag', 'data-level': level }, `רמה ${level}`) : null);
  const card = h('section', { class: 'card q', id: 'q' });
  const main = h('main', { class: 'round' }, head, card);
  root.replaceChildren(main);

  const onDocKey = (e) => {
    if (e.key !== 'Enter') return;
    const primary = card.querySelector('#next:not(:disabled), #check:not(:disabled)');
    if (primary) { e.preventDefault(); primary.click(); }
  };
  document.addEventListener('keydown', onDocKey);

  function confirmExit() {
    openConfirm({ text: 'לצאת? הסבב הזה לא יישמר.', yes: 'כן', no: 'לא', onYes: () => { destroy(); onExit(); } });
  }

  function destroy() {
    destroyed = true;
    stopSpeaking();
    document.removeEventListener('keydown', onDocKey);
    widget?.destroy?.();
  }

  const updateCheck = () => {
    const b = card.querySelector('#check');
    if (b && !busy) b.disabled = !widget.ready() || (hinted !== null && JSON.stringify(widget.get()) === hinted);
  };

  function checkButton() {
    return h('button', { class: 'btn primary', id: 'check', type: 'button', disabled: true, onclick: onCheck }, 'בדיקה');
  }

  function renderItem() {
    const item = items[idx];
    widget?.destroy?.();
    stopSpeaking();
    phase = 0; attempts = 0; busy = false; advancing = false; itemFirstTry = true; itemCorrect = true; answers = []; hinted = null;
    widget = createWidget(item, { changed: updateCheck, speak: mode !== 'mock' });
    main.querySelector('#progress').textContent = `שאלה ${idx + 1} מתוך ${items.length}` + (item.bonus ? ' (בונוס)' : '');
    const labelParts = [];
    if (item.q) labelParts.push(`שאלה ${item.q}${item.part ? ` – חלק ${item.part}` : ''}`);
    if (mode === 'mock' && item.section) labelParts.push(SECTION[item.section]);
    clear(card);
    card.append(
      ...(labelParts.length ? [h('div', { class: 'q-label', id: 'q-label' }, labelParts.join(' · '))] : []),
      h('h2', { class: 'instruction', id: 'instruction', 'data-type': item.type, html: safeSigns(item.instruction) }),
      widget.el,
      h('div', { id: 'feedback', role: 'status', 'aria-live': 'polite' }),
      h('div', { class: 'actions' }, checkButton()));
    card.setAttribute('data-key', item.key);
  }

  const feedback = (cls, html, extra) => {
    const fb = card.querySelector('#feedback');
    clear(fb);
    if (!cls) return;
    fb.append(h('div', { class: `fb ${cls}` }, h('div', { class: 'fb-text', html }), extra || null));
  };

  function onCheck() {
    if (busy || destroyed) return;
    busy = true;
    const b = card.querySelector('#check'); if (b) b.disabled = true;
    const item = items[idx];
    const answer = widget.get();
    const r = evaluate(item, answer, phase);

    if (r.status === 'format') { // a badly written number is not an attempt
      feedback('note', r.note);
      busy = false; updateCheck();
      return;
    }
    if (mode === 'mock') {
      answers[phase] = answer;
      if (r.status !== 'correct') itemCorrect = false;
      if (phase + 1 < item.phases) {
        phase += 1; widget.nextPhase(); busy = false; feedback(null); updateCheck();
        return;
      }
      results.push({ item, correct: itemCorrect, answers: answers.slice() });
      goNext();
      return;
    }
    if (r.status === 'correct') {
      const fixed = attempts > 0;
      if (fixed) itemFirstTry = false;
      feedback('good', fixed ? 'יפה שתיקנת!' : PRAISE[Math.floor(Math.random() * PRAISE.length)]);
      widget.markCorrect?.();
      widget.lock(true);
      showNext();
    } else if (attempts === 0) {
      attempts = 1; itemFirstTry = false;
      hinted = JSON.stringify(answer);
      widget.markResult?.(r); // lets a multi-part widget colour the right and the wrong parts
      feedback('hint', hint(item, answer, phase), h('span', { class: 'try-again' }, 'נסי שוב.'));
      busy = false; updateCheck();
    } else {
      itemFirstTry = false;
      widget.lock(true);
      widget.showSolution();
      feedback('reveal', explain(item, answer, phase));
      showNext();
    }
  }

  function showNext() {
    const item = items[idx];
    const last = idx === items.length - 1 && phase + 1 >= item.phases;
    const actions = card.querySelector('.actions');
    clear(actions);
    actions.append(h('button', { class: 'btn primary', id: 'next', type: 'button', onclick: onNext }, last ? 'סיום' : 'הבא'));
    // number -> words: the reading is heard only once the question is over, so it never gives the answer away
    if (mode !== 'mock' && item.type === 'n2w') card.querySelector('#feedback .fb')?.append(speakButton(item.t, 'שמעי איך קוראים', 'שמעי איך קוראים'));
    advancing = false;
  }

  function onNext() {
    if (advancing || destroyed) return;
    advancing = true;
    const item = items[idx];
    if (phase + 1 < item.phases) {
      phase += 1; attempts = 0; busy = false; hinted = null;
      widget.nextPhase();
      feedback(null);
      const actions = card.querySelector('.actions');
      clear(actions);
      actions.append(checkButton());
      updateCheck();
      return;
    }
    results.push({ item, firstTry: itemFirstTry });
    goNext();
  }

  function goNext() {
    if (idx + 1 >= items.length) { destroy(); onFinish(results); return; }
    idx += 1;
    renderItem();
  }

  renderItem();
  return { destroy, get index() { return idx; } };
}
