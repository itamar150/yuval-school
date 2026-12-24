// Home, station intro and summary screens.
import { h } from './dom.js';
import { STATIONS, MOCK, MOCK_SIZE, ROUND_SIZE, SHEET_PARTS, sheetItems, freshLeft, describeItem, describeAnswer, describeCorrect, explain } from '../engine/stations.js';

export const TITLE = 'בוחן 28.12 – שברים ומספרים מעורבים';
export const starsText = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
const starsEl = (n) => h('div', { class: 'stars' + (n ? '' : ' none'), 'data-stars': n, role: 'img', 'aria-label': `${n} כוכבים מתוך 3` }, starsText(n));
const banner = (store) => (store.persistent ? null : h('div', { class: 'banner', id: 'no-save' }, 'ההתקדמות לא נשמרת במכשיר הזה'));

export function homeScreen(root, store) {
  const prog = store.load();
  root.replaceChildren(h('main', null, banner(store),
    h('div', { class: 'top' }, h('a', { class: 'back', id: 'back', href: '../' }, '→ חזרה')),
    h('h1', { id: 'title' }, TITLE),
    h('div', { class: 'stations' },
      STATIONS.map((s, i) => h('a', { class: 'st-card' + (i === 2 ? ' full' : ''), href: `#/s/${s.id}`, 'data-station': s.id },
        h('span', { class: 'st-n' }, `תחנה ${i + 1}`), h('span', null, s.name), starsEl(prog.stations[s.id]?.stars || 0))),
      h('a', { class: 'st-card wide', href: '#/s/mock', 'data-station': 'mock' },
        h('span', { class: 'st-n' }, MOCK.name),
        h('span', null, prog.mock.best ? `שיא: ${prog.mock.best} מתוך ${MOCK_SIZE}` : 'עוד לא נוסה'), starsEl(prog.mock.stars)))));
}

export function introScreen(root, store, id, { onSheet, onPractice, onMock, onHow }) {
  const top = h('div', { class: 'top' }, h('a', { class: 'back', href: '#/', id: 'to-home' }, '→ לתחנות'));
  if (id === MOCK.id) {
    root.replaceChildren(h('main', null, banner(store), top, h('h1', null, MOCK.name),
      h('div', { class: 'card' },
        h('p', null, `${MOCK_SIZE} שאלות מכל הנושאים. בכל שאלה יש ניסיון אחד, בלי רמזים. בסוף תראי את הציון ואת ההסברים לטעויות.`),
        h('button', { class: 'btn primary big', id: 'start-mock', type: 'button', onclick: onMock }, 'מתחילים'))));
    return;
  }
  const level = store.levelOf(id);
  const size = sheetItems(id).length / SHEET_PARTS;
  const done = store.sheetsOf(id);
  const fresh = freshLeft(id, store.seenOf(id)) > 0;
  root.replaceChildren(h('main', null, banner(store), top,
    h('h1', { id: 'station-title', tabindex: '-1' }, STATIONS.find((s) => s.id === id).name),
    h('div', { class: 'how-row' }, h('button', { class: 'btn small', id: 'how-btn', type: 'button', onclick: onHow },
      h('span', { class: 'q-circle', 'aria-hidden': 'true' }, '?'), 'איך עושים את זה?')),
    h('div', { class: 'choices' },
      h('button', { class: 'btn primary big', id: 'start-practice', type: 'button', onclick: onPractice }, 'תרגול',
        h('span', { class: 'sub', id: 'fresh' }, fresh ? `${ROUND_SIZE} תרגילים חדשים בכל סבב` : 'פתרת את כל התרגילים! עכשיו חוזרים על הישנים'),
        h('span', { class: 'sub', id: 'level-badge', 'data-level': level }, `רמה ${level} מתוך 3`, h('span', { class: 'level-dots', 'aria-hidden': 'true' }, '●'.repeat(level) + '○'.repeat(3 - level))))),
    h('div', { class: 'card sheet' }, h('h2', null, 'דף העבודה'), h('div', { class: 'hint-text' }, 'התרגילים מהדף, לפי הסדר'),
      h('div', { class: 'sheet-parts' }, Array.from({ length: SHEET_PARTS }, (_, p) => h('button', { class: 'btn' + (done.includes(p) ? ' done' : ''), type: 'button', 'data-part': p, onclick: () => onSheet(p) },
        `שאלות ${p * size + 1} עד ${(p + 1) * size}`, done.includes(p) ? h('span', { class: 'sub' }, '✓ עשית') : null))))));
}

export function summaryScreen(root, store, { title, correct, total, stars, best, mock, mistakes = [], levelMsg = null, againText, onAgain, onHome }) {
  root.replaceChildren(h('main', null, banner(store), h('h1', null, title),
    h('div', { class: 'card' },
      h('div', { class: 'big-score', id: 'score' }, `${correct} מתוך ${total}` + (mock ? '' : ' נכונות בפעם הראשונה')),
      h('div', { style: 'text-align:center' }, starsEl(stars)),
      h('p', { class: 'hint-text', id: 'best', style: 'text-align:center' }, best),
      levelMsg ? h('p', { class: 'level-msg', id: 'level-msg', 'data-change': levelMsg.change }, levelMsg.text) : null,
      h('div', { class: 'actions' },
        h('button', { class: 'btn primary', id: 'again', type: 'button', onclick: onAgain }, againText),
        h('button', { class: 'btn', id: 'to-stations', type: 'button', onclick: onHome }, 'לתחנות'))),
    mistakes.length ? h('div', { class: 'card' }, h('h2', null, 'מה כדאי לחזור עליו'), h('ul', { class: 'mistakes', id: 'mistakes' }, mistakes)) : null));
}

export const mistakeRows = (results) => results.map((r, i) => (r.correct ? null : h('li', { 'data-n': i + 1 },
  h('div', { class: 'lbl' }, `שאלה ${i + 1}`),
  h('div', { class: 'row', html: describeItem(r.item) }),
  h('div', { class: 'row', html: `התשובה שלך: ${describeAnswer(r.item, r.answer)}` }),
  h('div', { class: 'row', html: `התשובה הנכונה: ${describeCorrect(r.item)}` }),
  h('div', { class: 'explain', html: explain(r.item) })))).filter(Boolean);
