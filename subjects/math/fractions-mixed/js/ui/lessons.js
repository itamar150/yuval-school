// The lesson shell: step dots, skip, one sentence, a stage, feedback and navigation.
import { h } from './dom.js';

export function runLesson(root, { title, steps, markSeen, onExit }) {
  let i = 0;
  const unlocked = steps.map((s) => !s.action);
  const leave = () => { markSeen(); onExit(); };

  function render(focus) {
    const idx = i;
    const step = steps[idx];
    const last = idx === steps.length - 1;
    if (last) markSeen();
    const stage = h('div', { class: 'ls-stage' });
    const fbBox = h('div', { class: 'ls-fb', 'aria-live': 'polite' });
    const say = h('h2', { class: 'ls-say', tabindex: '-1', html: step.say });
    const go = (to) => { i = to; render(true); };
    const next = last
      ? h('button', { class: 'btn', id: 'lesson-done', type: 'button', onclick: leave }, 'סיימתי')
      : h('button', { class: 'btn primary', id: 'lesson-next', type: 'button', disabled: !unlocked[idx], onclick: () => go(idx + 1) }, 'הבא ←');
    const ctx = {
      stage,
      fb: (kind, html) => fbBox.replaceChildren(...(kind ? [h('div', { class: `fb ${kind}`, html })] : [])),
      unlock() { unlocked[idx] = true; next.disabled = false; if (last) next.classList.add('primary'); },
    };
    root.replaceChildren(h('main', { class: 'lesson-main' },
      h('div', { class: 'top' },
        h('div', { class: 'ls-dots', role: 'img', 'aria-label': `שלב ${idx + 1} מתוך ${steps.length}` }, steps.map((_, k) => h('span', { class: 'ls-dot' + (k <= idx ? ' on' : '') }))),
        h('button', { class: 'btn small', id: 'lesson-skip', type: 'button', 'aria-label': 'דילוג על ההסבר', onclick: leave }, 'דילוג')),
      h('div', { class: 'card', id: 'lesson' },
        h('div', { class: 'q-label' }, title),
        step.tryIt ? h('div', { class: 'ls-badge' }, 'נסי בעצמך') : null,
        say, stage, fbBox,
        h('div', { class: 'actions ls-nav' }, idx > 0 ? h('button', { class: 'btn', id: 'lesson-prev', type: 'button', onclick: () => go(idx - 1) }, '→ הקודם') : null, next))));
    step.mount(ctx);
    window.scrollTo(0, 0);
    if (focus) say.focus({ preventScroll: true });
  }
  render(false);
}
