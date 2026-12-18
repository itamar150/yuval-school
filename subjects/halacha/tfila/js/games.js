// מיני-משחקים: גרירה/הקשה, מיון, חידון, בחירה מרובה.
import { sfx } from './sound.js';

// ביטויי חשבון וטווחי מספרים מוצגים משמאל לימין (גם בתוך טקסט עברי) ולא נשברים באמצע שורה;
// הפניות כמו "פרק יג הלכות א–ד" לא נשברות. אותו טיפול גם בטקסט רגיל וגם ב-html.
const LTR = '\\d+ \\(\\d+ × \\d+\\)|\\d+(?:[.,]\\d+)?(?:\\s*[×−+=]\\s*(?:\\d+(?:[.,]\\d+)?|\\?))+|\\d+–\\d+';
const NOWRAP = 'פרק [א-ת]{1,2} הלכ(?:ה|ות) [א-ת]{1,2}(?:–[א-ת]{1,2})?';
const RICH = () => new RegExp(`${LTR}|${NOWRAP}`, 'g');
const spanFor = (m) => (/^\d/.test(m) ? `<span class="ltr" dir="ltr">${m}</span>` : `<span class="nw">${m}</span>`);
export const richHtml = (s) => s.replace(RICH(), spanFor);
const richNodes = (s) => {
  const out = []; let last = 0;
  for (const m of s.matchAll(RICH())) {
    if (m.index > last) out.push(document.createTextNode(s.slice(last, m.index)));
    const el = document.createElement('span');
    if (/^\d/.test(m[0])) { el.className = 'ltr'; el.setAttribute('dir', 'ltr'); } else el.className = 'nw';
    el.textContent = m[0]; out.push(el); last = m.index + m[0].length;
  }
  if (last < s.length) out.push(document.createTextNode(s.slice(last)));
  return out;
};

export const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = richHtml(v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    if (kid.nodeType) el.append(kid);
    else el.append(...richNodes(String(kid)));
  }
  return el;
};

export const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

export function bubble(text, mood = '') {
  return h('div', { class: 'guide' }, h('div', { class: 'guide-face' }, '🐓'), h('div', { class: `bubble ${mood}`, html: text }));
}

// ---------- לוח סלים ----------
// bins: [{id, label}] — כל סל הוא אזור יעד (data-zone = id)
export function binsBoard(bins) {
  const cols = bins.length === 4 || bins.length === 2 ? 2 : 3;
  return h('div', { class: 'bins', style: `grid-template-columns: repeat(${cols}, 1fr)` },
    bins.map((b) => h('div', { class: 'zone bin', 'data-zone': b.id }, h('b', { html: b.label }), h('div', { class: 'slots' }))));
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
    window.__hq && (window.__hq.current = { type: 'mc', answer: item.a });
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

// ---------- בחירה מרובה: מסמנים את כל התשובות הנכונות ----------
// options: [{t, ok, why}] ; כל בדיקה שגויה נספרת כטעות, ואפשר לתקן ולבדוק שוב
export function multiPick({ title, intro, options, explain, onDone }) {
  let mistakes = 0;
  const root = h('div', { class: 'game multi' }, h('h2', {}, title));
  const say = h('div', { class: 'say' });
  const setSay = (t, mood = '') => say.replaceChildren(bubble(t, mood));
  setSay(intro);
  const opts = shuffle(options);
  const els = opts.map((o) => h('button', { class: 'opt', type: 'button', 'data-opt': o.t, 'aria-pressed': 'false',
    onclick: (e) => { const el = e.currentTarget; el.classList.toggle('sel'); el.setAttribute('aria-pressed', el.classList.contains('sel')); sfx('tap'); } }, o.t));
  window.__hq && (window.__hq.current = { type: 'multi', answers: options.filter((o) => o.ok).map((o) => o.t) });
  const check = h('button', { class: 'btn primary', type: 'button', id: 'multi-check' }, 'בדקי');
  check.onclick = () => {
    const bad = opts.filter((o, i) => els[i].classList.contains('sel') !== o.ok);
    if (bad.length) {
      mistakes++; sfx('bad');
      setSay(`עוד לא. ${bad.length === 1 ? 'תשובה אחת' : `${bad.length} תשובות`} לא במקום. ` + bad.map((o) => (o.ok ? `חסר: "${o.t}"` : `לא נכון: "${o.t}" (${o.why})`)).join('. ') + '. תקני ובדקי שוב.', 'bad');
      return;
    }
    sfx('win');
    els.forEach((e) => { e.disabled = true; });
    els.forEach((e, i) => { if (opts[i].ok) e.classList.add('right'); });
    setSay(explain || 'נכון! כל הכבוד 🌟', 'good');
    check.remove();
    root.append(h('button', { class: 'btn primary next', type: 'button', onclick: () => onDone(mistakes) }, 'המשך ←'));
  };
  root.append(say, h('div', { class: 'opts' }, els), check);
  return root;
}
