// The shared lesson shell (LESSONS-001 section 3.4): step dots, skip, one sentence, live reading, stage, feedback, navigation.
// A lesson is a list of steps: { say: html, live?: bool, action?: bool, tryIt?: bool, mount(ctx) }.
// mount() draws the stage of the step and keeps its own state in the closure of the lesson (so going back and forth keeps it).
import { h } from './dom.js';
import { picturesSteps } from './lessonPictures.js';
import { wordsSteps } from './lessonWords.js';
import { lineSteps } from './lessonLine.js';
import { fractionsSteps } from './lessonFractions.js';
import { compareSteps } from './lessonCompare.js';
import { betweenSteps } from './lessonBetween.js';
import { problemsSteps } from './lessonProblems.js';

/** every station has its own lesson (the id is the station id) */
export const LESSONS = { words: wordsSteps, pictures: picturesSteps, line: lineSteps, fractions: fractionsSteps, compare: compareSteps, between: betweenSteps, problems: problemsSteps };
export const hasLesson = (id) => Object.hasOwn(LESSONS, id);

export function runLesson(root, { title, steps, markSeen, onExit }) {
  let i = 0;
  let seen = false;
  let lastNav = 0;
  const unlocked = steps.map((s) => !s.action);
  const mark = () => { if (!seen) { seen = true; markSeen(); } };

  const dots = () => h('div', { class: 'ls-dots', role: 'img', 'aria-label': `שלב ${i + 1} מתוך ${steps.length}` },
    steps.map((_, k) => h('span', { class: 'ls-dot' + (k <= i ? ' on' : '') })));

  function go(to) {
    const now = Date.now();
    if (now - lastNav < 100) return; // double tap on the navigation
    lastNav = now;
    i = to;
    render(true);
  }

  function render(focus) {
    const idx = i;
    const step = steps[idx];
    const last = idx === steps.length - 1;
    if (last) mark();

    const num = h('div', { class: 'prompt-num ls-num' });
    const words = h('div', { class: 'ls-words' });
    const liveBox = h('div', { class: 'ls-live', 'aria-live': 'polite', hidden: step.live ? null : true }, num, words);
    const stage = h('div', { class: 'ls-stage' });
    const fbBox = h('div', { class: 'ls-fb', 'aria-live': 'polite' });
    const say = h('h2', { class: 'ls-say', tabindex: '-1', html: step.say });

    const nextBtn = last
      ? h('button', { class: 'btn', id: 'lesson-done', type: 'button', onclick: () => { mark(); onExit(); } }, 'סיימתי')
      : h('button', { class: 'btn primary', id: 'lesson-next', type: 'button', disabled: unlocked[idx] ? null : true, onclick: () => go(idx + 1) }, 'הבא ←');
    const prevBtn = idx > 0 ? h('button', { class: 'btn', id: 'lesson-prev', type: 'button', onclick: () => go(idx - 1) }, '→ הקודם') : null;

    const ctx = {
      stage,
      /** live reading: number = text of the number, wordsHtml = its words */
      live({ number, wordsHtml, dim = false }) {
        num.innerHTML = `<span class="num" dir="ltr">${number}</span>`;
        words.innerHTML = wordsHtml;
        words.classList.toggle('dim', dim);
      },
      fb(kind, html) { fbBox.replaceChildren(...(kind ? [h('div', { class: `fb ${kind}`, html })] : [])); },
      unlock() { unlocked[idx] = true; if (!last && i === idx) nextBtn.disabled = false; },
      celebrate(on) { if (last) nextBtn.classList.toggle('primary', on); },
      focusNext() { nextBtn.focus(); },
    };
    stage.addEventListener('click', () => { lastNav = 0; });

    const card = h('div', { class: 'card', id: 'lesson' },
      h('div', { class: 'q-label' }, title),
      step.tryIt ? h('div', { class: 'ls-badge' }, 'נסי בעצמך') : null,
      say, liveBox, stage, fbBox,
      h('div', { class: 'actions ls-nav' }, prevBtn, nextBtn));
    root.replaceChildren(h('main', { class: 'lesson-main' },
      h('div', { class: 'top' }, dots(),
        h('button', { class: 'btn small', id: 'lesson-skip', type: 'button', 'aria-label': 'דילוג על ההסבר', onclick: () => { mark(); onExit(); } }, 'דילוג')),
      card));
    step.mount(ctx);
    window.scrollTo(0, 0);
    if (focus) say.focus({ preventScroll: true });
  }

  render(false);
}
