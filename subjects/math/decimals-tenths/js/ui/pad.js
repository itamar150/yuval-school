// On-screen number keypad. The input box is readonly, so no system keyboard opens on a tablet.
import { h } from './dom.js';
import { applyKey } from '../engine/tenths.js';

export function createPad({ dot = true, onChange = () => {}, onBackEmpty = null, inline = false } = {}) {
  const input = h('input', { class: 'pad-input num' + (inline ? ' inline' : ''), readonly: true, dir: 'ltr', inputmode: 'none', 'aria-label': 'התשובה שלך', 'data-role': 'pad-input', value: '' });
  const layout = [['7', '8', '9'], ['4', '5', '6'], ['1', '2', '3'], [dot ? '.' : '', '0', 'back']];
  let locked = false;

  const press = (key) => {
    if (locked) return;
    if (key === 'back' && input.value === '' && onBackEmpty) { onBackEmpty(); return; } // QUIZ-004: backspace on an empty box goes back to the previous box
    const r = applyKey(input.value, key, { dot });
    input.value = r.value;
    if (r.rejected) {
      input.classList.remove('shake');
      void input.offsetWidth;
      input.classList.add('shake');
    }
    onChange();
  };
  const keys = h('div', { class: 'pad', dir: 'ltr' }, layout.flat().map((k) => {
    if (!k) return h('button', { class: 'key blank', type: 'button', disabled: true, 'aria-hidden': 'true' });
    return h('button', { class: 'key', type: 'button', 'data-k': k, 'aria-label': k === 'back' ? 'מחיקה' : k === '.' ? 'נקודה' : k, onclick: () => press(k) }, k === 'back' ? '⌫' : k);
  }));

  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^\d$/.test(e.key)) press(e.key);
    else if (e.key === '.' || e.key === ',') press('.');
    else if (e.key === 'Backspace') press('back');
    else return;
    e.preventDefault();
  };
  document.addEventListener('keydown', onKey);

  return {
    input,
    keys,
    wrap: h('div', { class: 'pad-wrap' }, input, keys),
    get value() { return input.value; },
    set(v) { input.value = v; onChange(); },
    lock(b) { locked = b; keys.querySelectorAll('button').forEach((k) => { if (!k.classList.contains('blank')) k.disabled = b; }); },
    destroy() { document.removeEventListener('keydown', onKey); },
  };
}
