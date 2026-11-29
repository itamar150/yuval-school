// מיני-משחקים: גרירה/הקשה, מיון, חידון, מאזניים, הגרלה.
import { sfx } from './sound.js';

export const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
  return el;
};

export const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

export function bubble(text, mood = '') {
  return h('div', { class: 'guide' }, h('div', { class: 'guide-face' }, '🐪'), h('div', { class: `bubble ${mood}`, html: text }));
}

// ---------- לוח המחנה ----------
const DIRS = ['north', 'east', 'south', 'west'];
const DIR_HE = { east: 'מזרח · קדם', south: 'דרום · תימן', west: 'מערב · ים', north: 'צפון' };

// fill: { 'camp-east': ['יהודה', ...], 'lev-east': ['משה ואהרן'] } — תוויות קבועות שכבר במקום
export function campBoard(fill = {}) {
  const board = h('div', { class: 'camp-board' });
  for (const d of DIRS) {
    board.append(h('div', { class: `zone camp camp-${d}`, 'data-zone': `camp-${d}` },
      h('span', { class: 'dir-label' }, DIR_HE[d]), h('div', { class: 'slots' }, (fill[`camp-${d}`] || []).map((t, i) => h('span', { class: `fixed ${i === 0 ? 'leader' : ''}` }, i === 0 ? `🚩 ${t}` : t)))));
    board.append(h('div', { class: `zone lev lev-${d}`, 'data-zone': `lev-${d}` },
      h('div', { class: 'slots' }, (fill[`lev-${d}`] || []).map((t) => h('span', { class: 'fixed lev-fixed' }, t)))));
  }
  board.append(h('div', { class: 'mishkan' }, h('div', { class: 'mishkan-tent' }, 'המשכן'), h('div', { class: 'door', title: 'פתח המשכן' })));
  board.append(h('div', { class: 'compass' }, '⬆ צפון'));
  return board;
}

export function ringsBoard() {
  return h('div', { class: 'rings-board zone', 'data-zone': 'out' },
    h('span', { class: 'ring-label out-label' }, 'מחוץ למחנה'), h('div', { class: 'slots out-slots' }),
    h('div', { class: 'ring israel zone', 'data-zone': 'israel' }, h('span', { class: 'ring-label' }, 'מחנה ישראל'), h('div', { class: 'slots' }),
      h('div', { class: 'ring levia zone', 'data-zone': 'levia' }, h('span', { class: 'ring-label' }, 'מחנה לוויה'), h('div', { class: 'slots' }),
        h('div', { class: 'ring shechina zone', 'data-zone': 'shechina' }, h('span', { class: 'ring-label' }, 'מחנה שכינה'), h('div', { class: 'slots' })))));
}

export function binsBoard(families) {
  return h('div', { class: 'bins' }, families.map((f) => h('div', { class: `zone bin bin-${f.id}`, 'data-zone': f.id }, h('b', {}, `בני ${f.name}`), h('div', { class: 'slots' }))));
}

// ---------- משחק הצבה (גרירה או הקשה-הקשה) ----------
// chips: [{label, target, hint}] ; board: אלמנט עם [data-zone]
export function placeGame({ title, intro, board, chips, oneAtATime = false, onDone }) {
  let mistakes = 0;
  let selected = null;
  const queue = shuffle(chips);
  const wrongCount = new Map();
  const tray = h('div', { class: `tray ${oneAtATime ? 'single' : ''}` });
  const say = h('div', { class: 'say' });
  const setSay = (text, mood = '') => { say.replaceChildren(bubble(text, mood)); };
  setSay(intro);

  const root = h('div', { class: 'game place-game' }, h('h2', {}, title), say, board, tray);

  const mkChip = (c) => {
    const el = h('button', { class: 'chip', 'data-chip': c.label, 'data-target': c.target, type: 'button' }, c.icon ? `${c.icon} ${c.label}` : c.label);
    el._c = c;
    attachDrag(el);
    return el;
  };
  const refill = () => {
    if (oneAtATime) { if (!tray.querySelector('.chip') && queue.length) tray.append(mkChip(queue.shift())); }
    else while (queue.length) tray.append(mkChip(queue.shift()));
    if (!tray.querySelector('.chip')) finish();
  };
  const finish = () => {
    sfx('win');
    setSay(mistakes === 0 ? 'מושלם! בלי אף טעות! 🌟' : `כל הכבוד, סיימת! (${mistakes === 1 ? 'טעות אחת' : `${mistakes} טעויות`} בדרך)`, 'good');
    root.append(h('button', { class: 'btn primary next', type: 'button', onclick: () => onDone(mistakes) }, 'המשך ←'));
  };

  const drop = (chip, zone) => {
    selected?.classList.remove('selected'); selected = null;
    board.querySelectorAll('.zone.armed').forEach((z) => z.classList.remove('armed'));
    if (!zone) return;
    const c = chip._c;
    if (zone.dataset.zone === c.target) {
      sfx('good');
      const placed = h('span', { class: 'fixed placed pop' }, c.icon ? `${c.icon} ${c.label}` : c.label);
      zone.querySelector(':scope > .slots').append(placed);
      chip.remove();
      setSay(c.ok || 'נכון! 👏', 'good');
      refill();
    } else {
      sfx('bad');
      mistakes++;
      const n = (wrongCount.get(c.label) || 0) + 1;
      wrongCount.set(c.label, n);
      chip.classList.remove('shake'); void chip.offsetWidth; chip.classList.add('shake');
      setSay(n >= 2 && c.hint ? `רמז: ${c.hint}` : 'לא שם... נסי שוב 🙂', 'bad');
    }
  };

  function attachDrag(el) {
    let start = null, dragging = false;
    el.addEventListener('pointerdown', (e) => { start = { x: e.clientX, y: e.clientY }; dragging = false; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', (e) => {
      if (!start) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (!dragging && Math.hypot(dx, dy) > 8) { dragging = true; el.classList.add('dragging'); }
      if (dragging) {
        el.style.transform = `translate(${dx}px, ${dy}px)`;
        board.querySelectorAll('.zone.hover').forEach((z) => z.classList.remove('hover'));
        zoneAt(e.clientX, e.clientY)?.classList.add('hover');
      }
    });
    el.addEventListener('pointerup', (e) => {
      if (!start) return;
      start = null;
      if (dragging) {
        el.classList.remove('dragging'); el.style.transform = '';
        board.querySelectorAll('.zone.hover').forEach((z) => z.classList.remove('hover'));
        const z = zoneAt(e.clientX, e.clientY);
        if (z) drop(el, z);
      } else {
        if (selected === el) { el.classList.remove('selected'); selected = null; board.querySelectorAll('.zone.armed').forEach((z) => z.classList.remove('armed')); return; }
        selected?.classList.remove('selected');
        selected = el; el.classList.add('selected');
        board.querySelectorAll('.zone').forEach((z) => z.classList.add('armed'));
        sfx('tap');
      }
    });
    el.addEventListener('pointercancel', () => { start = null; el.classList.remove('dragging'); el.style.transform = ''; });
  }
  const zoneAt = (x, y) => {
    for (const el of document.elementsFromPoint(x, y)) {
      if (el.classList?.contains('chip')) continue;
      const z = el.closest?.('[data-zone]');
      if (z && board.contains(z)) return z;
    }
    return null;
  };
  board.addEventListener('click', (e) => {
    if (!selected) return;
    const z = e.target.closest('[data-zone]');
    if (z && board.contains(z)) drop(selected, z);
  });

  refill();
  return root;
}

// ---------- חידון רב-ברירה ----------
// questions: [{q, a, w, why, src, topic}] ; טעות => השאלה חוזרת בסוף (פעם אחת)
export function quiz({ title, questions, onDone, onAnswer }) {
  const queue = questions.map((q) => ({ ...q, retry: false }));
  const total = questions.length;
  let mistakes = 0, right = 0;
  const root = h('div', { class: 'game quiz' });
  const bar = h('div', { class: 'progress' }, h('div', { class: 'progress-fill' }));
  const body = h('div', { class: 'quiz-body' });
  root.append(h('h2', {}, title), bar, body);

  const next = () => {
    bar.firstChild.style.width = `${Math.round((right / total) * 100)}%`;
    if (!queue.length) {
      sfx('win');
      body.replaceChildren(bubble(mistakes === 0 ? 'כל התשובות נכונות! אלופה! 🏆' : `סיימת! ${mistakes === 1 ? 'טעות אחת, והיא תוקנה' : `${mistakes} טעויות, וכולן תוקנו`} בדרך 💪`, 'good'),
        h('button', { class: 'btn primary next', type: 'button', onclick: () => onDone(mistakes) }, 'המשך ←'));
      return;
    }
    const item = queue.shift();
    // w הוא מאגר של תשובות שגויות; בכל הצגה (גם בשאלה חוזרת) נבחרות 3 אחרות באקראי
    const opts = shuffle([item.a, ...shuffle(item.w).slice(0, 3)]);
    window.__tq && (window.__tq.current = { type: 'mc', answer: item.a });
    const feedback = h('div', { class: 'feedback' });
    const optEls = opts.map((o) => h('button', { class: 'opt', type: 'button', 'data-opt': o, onclick: () => pick(o) }, o));
    body.replaceChildren(
      item.retry ? h('div', { class: 'retry-tag' }, '🔁 שאלה חוזרת') : '',
      h('div', { class: 'q' }, item.q), h('div', { class: 'opts' }, optEls), feedback);
    let answered = false;
    function pick(o) {
      if (answered) return;
      answered = true;
      const ok = o === item.a;
      onAnswer?.(item, ok);
      optEls.forEach((el) => { el.disabled = true; if (el.dataset.opt === item.a) el.classList.add('right'); else if (el.dataset.opt === o) el.classList.add('wrong'); });
      if (ok) { right++; sfx('good'); } else {
        sfx('bad'); mistakes++;
        if (!item.retry) { queue.push({ ...item, retry: true }); } else right++; // אחרי ניסיון שני ממשיכים הלאה
      }
      feedback.replaceChildren(h('div', { class: `explain ${ok ? 'good' : 'bad'}` },
        h('b', {}, ok ? 'נכון! ' : `התשובה: ${item.a}. `), item.why, h('span', { class: 'src' }, ` (${item.src})`)),
        h('button', { class: 'btn primary', type: 'button', id: 'quiz-next', onclick: next }, 'הבא ←'));
      feedback.querySelector('button').focus({ preventScroll: true });
    }
  };
  next();
  return root;
}

// ---------- מאזניים: לוויים מול בכורות ----------
export function scaleGame({ onDone }) {
  const root = h('div', { class: 'game scale-game' }, h('h2', {}, 'כל לוי מחליף בכור אחד'));
  const say = h('div', { class: 'say' }, bubble('כל אייקון הוא <b>1,000</b> אנשים. משמאל 22,000 לוויים, ומימין 22,273 בכורות. לחצי על "התאימי זוגות" וראי מה קורה.'));
  const lev = h('div', { class: 'col lev-col' }, h('b', {}, 'לוויים: 22,000'), h('div', { class: 'icons' }, Array.from({ length: 22 }, () => h('span', { class: 'ic' }, '🧑‍🦱'))));
  const bec = h('div', { class: 'col bec-col' }, h('b', {}, 'בכורות: 22,273'), h('div', { class: 'icons' }, Array.from({ length: 22 }, () => h('span', { class: 'ic' }, '👦')), h('span', { class: 'ic extra' }, '👦 273')));
  const area = h('div', { class: 'scale-area' }, bec, h('div', { class: 'vs' }, '⚖️'), lev);
  const btn = h('button', { class: 'btn primary', type: 'button', id: 'pair-btn' }, 'התאימי זוגות');
  root.append(say, area, btn);
  btn.onclick = async () => {
    btn.disabled = true;
    const a = lev.querySelectorAll('.ic'), b = bec.querySelectorAll('.ic:not(.extra)');
    for (let i = 0; i < a.length; i++) { a[i].classList.add('paired'); b[i].classList.add('paired'); if (i % 3 === 0) sfx('tap'); await new Promise((r) => setTimeout(r, 70)); }
    bec.querySelector('.extra').classList.add('glow');
    sfx('good');
    say.replaceChildren(bubble('כל לוי "פדה" בכור אחד. אבל נשארו <b>273 בכורות</b> בלי לוי! מה עושים איתם?<br>כל אחד מהם נותן <b>5 שקלים</b>, והכסף הולך <b>לאהרן ולבניו</b>.<br>273 × 5 = <b>1,365 שקלים</b>.', 'good'));
    btn.remove();
    root.append(h('button', { class: 'btn primary next', type: 'button', onclick: () => onDone(0) }, 'המשך ←'));
  };
  return root;
}

// ---------- ההגרלה של משה (רש"י ג:נ) ----------
export function lotteryGame({ onDone }) {
  const LEVI = 22000, FIVE = 273;
  let levi = LEVI, five = FIVE, draws = 0, got5 = 0;
  const root = h('div', { class: 'game lottery' }, h('h2', {}, 'ההגרלה של משה'));
  const say = h('div', { class: 'say' }, bubble('בעיה: אם משה יגיד לבכור "תן 5 שקלים", הבכור יענה "אני נפדיתי על ידי לוי!" 🤔<br>אז משה כתב <b>22,000</b> פתקים "בן לוי" ו-<b>273</b> פתקים "5 שקלים", ערבב אותם בקלפי, וכל בכור שלף פתק.<br>תורך! את בכור. שלפי פתק:'));
  const box = h('button', { class: 'kalpi', type: 'button', id: 'draw-btn' }, '🗳️', h('small', {}, 'שלפי פתק'));
  const note = h('div', { class: 'note-out' });
  const count = h('div', { class: 'count' });
  const upd = () => { count.textContent = `בקלפי נשארו: ${levi.toLocaleString('he-IL')} "בן לוי" · ${five} "5 שקלים"`; };
  upd();
  root.append(say, box, note, count);
  box.onclick = () => {
    draws++;
    // בפעם השלישית מובטח פתק "5 שקלים" כדי שיובל תראה את שני הסוגים
    const isFive = draws === 3 && got5 === 0 ? true : Math.random() < five / (levi + five);
    if (isFive) { five--; got5++; sfx('coin'); } else { levi--; sfx('tap'); }
    upd();
    note.replaceChildren(h('div', { class: `paper pop ${isFive ? 'five' : ''}` }, isFive ? '💰 חמשה שקלים' : '📜 בן לוי'));
    note.append(h('div', { class: 'note-say' }, isFive ? 'יצא לך לשלם 5 שקלים, לאהרן ולבניו.' : 'לוי פדה אותך, את לא משלמת כלום!'));
    if (draws >= 3 && !root.querySelector('.next')) {
      root.append(h('div', { class: 'say' }, bubble('ככה אף אחד לא יכול היה להתווכח. הגורל החליט! 🎲', 'good')),
        h('button', { class: 'btn primary next', type: 'button', onclick: () => onDone(0) }, 'המשך ←'));
    }
  };
  return root;
}
