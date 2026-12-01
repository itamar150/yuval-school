// Home, station intro and round summary screens.
import { h } from './dom.js';
import { STATIONS, MOCK, reminderHtml, worksheetCount, ROUND_SIZE, describeItem, describeAnswer, describeCorrect, explain, evaluate } from '../engine/stations.js';
import { SHEET_TITLE, SHEET_SUBTITLE } from '../engine/worksheet.js';
import { safeSigns } from '../engine/text.js';

export const TITLE = 'בוחן 3.12 – שברים עשרוניים (העשירית)';

export const starsText = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
const starsEl = (n) => h('div', { class: 'stars' + (n ? '' : ' none'), 'data-stars': n, 'aria-label': `${n} כוכבים מתוך 3` }, starsText(n));
const banner = (store) => (store.persistent ? null : h('div', { class: 'banner', id: 'no-save' }, 'ההתקדמות לא נשמרת במכשיר הזה'));

export function homeScreen(root, store) {
  const prog = store.load();
  const cards = STATIONS.map((s, i) => {
    const p = prog.stations[s.id];
    return h('a', { class: 'st-card', href: `#/s/${s.id}`, 'data-station': s.id },
      h('span', { class: 'st-n' }, `תחנה ${i + 1}`), h('span', null, s.name), starsEl(p ? p.stars : 0));
  });
  const mock = h('a', { class: 'st-card wide', href: '#/s/mock', 'data-station': 'mock' },
    h('span', { class: 'st-n' }, 'בוחן ניסיון'),
    h('span', null, prog.mock.best ? `שיא: ${prog.mock.best} מתוך 20` : 'עוד לא נוסה'),
    starsEl(prog.mock.stars));
  root.replaceChildren(h('main', null,
    banner(store),
    h('div', { class: 'top' }, h('a', { class: 'back', id: 'back', href: '../' }, '→ חזרה')),
    h('h1', { id: 'title' }, TITLE),
    h('div', { class: 'stations' }, cards, mock)));
}

export function introScreen(root, store, id, { onSheet, onPractice, onMock, onHow }) {
  const top = h('div', { class: 'top' }, h('a', { class: 'back', href: '#/', id: 'to-home' }, '→ לתחנות'));
  if (id === 'mock') {
    root.replaceChildren(h('main', null, banner(store), top,
      h('h1', null, MOCK.name),
      h('div', { class: 'card' },
        h('p', null, '20 שאלות ועוד שאלת בונוס אחת, בנוסח של המורה. בכל שאלה יש ניסיון אחד, בלי רמזים באמצע. בסוף תראי את הציון ואת ההסברים לטעויות.'),
        h('button', { class: 'btn primary big', id: 'start-mock', type: 'button', onclick: onMock }, 'מתחילים'))));
    return;
  }
  const st = STATIONS.find((s) => s.id === id);
  const n = worksheetCount(id);
  const level = store.levelOf(id);
  root.replaceChildren(h('main', null, banner(store), top,
    h('h1', { id: 'station-title' }, st.name),
    onHow ? h('div', { class: 'how-row' }, h('button', { class: 'btn small', id: 'how-btn', type: 'button', onclick: onHow },
      h('span', { class: 'q-circle', 'aria-hidden': 'true' }, '?'), 'איך עושים את זה?')) : null,
    h('div', { class: 'choices' },
      h('button', { class: 'btn primary big', id: 'start-sheet', type: 'button', onclick: onSheet },
        'דף העבודה של המורה', h('span', { class: 'sub' }, `${n} שאלות מהדף, לפי הסדר`)),
      h('button', { class: 'btn big', id: 'start-practice', type: 'button', onclick: onPractice },
        'תרגול נוסף', h('span', { class: 'sub' }, `${ROUND_SIZE[id]} שאלות חדשות בכל סבב`),
        h('span', { class: 'level-badge', id: 'level-badge', 'data-level': level }, `רמה ${level} מתוך 3`, h('span', { class: 'level-dots', 'aria-hidden': 'true' }, '●'.repeat(level) + '○'.repeat(3 - level))))),
    h('details', { class: 'reminder-wrap', id: 'reminder-wrap' },
      h('summary', { class: 'hint-text' }, 'התזכורת של המורה'),
      h('div', { class: 'reminder', id: 'reminder', html: reminderHtml() })),
    h('p', { class: 'hint-text' }, `${SHEET_TITLE}. ${SHEET_SUBTITLE}`)));
}

export function summaryScreen(root, store, { title, correct, total, stars, best, bonus, mistakes, mock, levelMsg = null, onAgain, onHome }) {
  const list = mistakes.length
    ? h('ul', { class: 'mistakes', id: 'mistakes' }, mistakes.map((m, i) => h('li', { 'data-n': i + 1 },
      h('div', { class: 'lbl' }, `שאלה ${m.n}`),
      h('div', { class: 'sec', html: m.instruction }),
      h('div', { class: 'row', html: m.item }),
      h('div', { class: 'row' }, 'התשובה שלך: ', h('span', { html: m.mine })),
      h('div', { class: 'row' }, 'התשובה הנכונה: ', h('span', { html: m.right })),
      h('div', { class: 'explain', html: m.explain }))))
    : null;
  root.replaceChildren(h('main', null, banner(store),
    h('h1', null, title),
    h('div', { class: 'card' },
      h('div', { class: 'big-score', id: 'score' }, `${correct} מתוך ${total}` + (mock ? '' : ' נכונות בפעם הראשונה')),
      bonus === undefined ? null : h('p', { class: 'big-score', id: 'bonus' }, `בונוס: ${bonus ? 'נכון' : 'לא נכון'}`),
      h('div', { style: 'text-align:center' }, starsEl(stars)),
      h('p', { class: 'hint-text', id: 'best', style: 'text-align:center' }, best),
      levelMsg ? h('p', { class: 'level-msg', id: 'level-msg', 'data-change': levelMsg.change }, levelMsg.text) : null,
      h('div', { class: 'actions' },
        mock ? h('button', { class: 'btn primary', id: 'again', type: 'button', onclick: onAgain }, 'בוחן חדש') : h('button', { class: 'btn primary', id: 'again', type: 'button', onclick: onAgain }, 'עוד סבב'),
        h('button', { class: 'btn', id: 'to-stations', type: 'button', onclick: onHome }, 'לתחנות'))),
    list ? h('div', { class: 'card' }, h('h2', null, 'מה כדאי לחזור עליו'), list) : null));
}

/** rows for the list of mistakes of a mock test: one row per wrong item (the first wrong part of a word problem) */
export function mistakeRows(results) {
  const rows = [];
  results.forEach((r, i) => {
    if (r.correct) return;
    const item = r.item;
    for (let p = 0; p < item.phases; p += 1) {
      const ans = r.answers[p];
      if (ans !== undefined && evaluate(item, ans, p).status === 'correct') continue;
      rows.push({
        n: item.bonus ? 'בונוס' : i + 1,
        instruction: safeSigns(item.instruction),
        item: describeItem(item),
        mine: describeAnswer(item, ans, p),
        right: describeCorrect(item, p),
        explain: explain(item, ans, p),
      });
      break;
    }
  });
  return rows;
}
