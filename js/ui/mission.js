import { makeRound, makeSimilar } from '../engine/generators.js';
import { learnOf } from '../engine/exam/index.js';
import { check, TAG_TIPS, REPEAT_THRESHOLD } from '../engine/diagnose.js';
import { fmt } from '../engine/hebrewNumbers.js';
import { stationById, worldOfStation } from '../data/stations.js';
import { recordAnswer, applyRound, recordSeen, progressOf } from '../state.js';
import { stationBackground } from '../assets.js';
import { dotGrid, FIG_COLORS } from '../engine/figures.js';
import { modal, heroView } from './common.js';
import { loadRound, saveRound, clearRound } from '../roundStore.js';

const MAX_TRIES = 2;
const TAP_GUARD_MS = 350; // a double tap or a held Enter must not act twice
const PRAISE = ['מעולה!', 'כל הכבוד!', 'בדיוק כך!', 'יפה מאוד!', 'נכון מאוד!', 'איזה יופי!'];
const RETRY = ['כמעט! בדקי שוב ונסי עוד פעם.', 'עוד לא בדיוק — יש לך עוד ניסיון.', 'לא נורא, מטעויות לומדים. נסי שוב.'];
const any = (arr) => arr[Math.floor(Math.random() * arr.length)];
const onlyDigits = (s) => s.replace(/\D/g, '');

export function missionScreen(root, ctx, { stationId, resume = false, run = false }) {
  const { state, session } = ctx;
  const station = stationById(stationId);
  const world = worldOfStation(stationId);
  const prog = progressOf(state, world);
  const examMode = Boolean(station.exam); // the mock exam: no hints, one try, no follow-up question
  const maxTries = examMode ? 1 : MAX_TRIES;
  const saved = resume ? loadRound(stationId) : null;
  if (!saved) prog.roundCount += 1; // a continued round is still the same round
  const round = saved ? saved.questions : makeRound(stationId, Math.random, world === 'exam' ? state.exam.seen : []);
  const results = saved ? saved.results : round.map(() => ({ status: 'todo' }));
  const learn = learnOf(stationId);
  let idx = saved ? saved.idx : 0;
  let cur = null;     // { q, wrong, hintLevel, followUp, phase: answer | solved | failed }
  let picked = [];    // chosen tile indexes, in order
  let sel = null;     // choice: the option index; multi: a Set of them; steps: one entry per step
  let guardUntil = 0;
  let lines = [];     // draw questions: the lines she drew, [x1, y1, x2, y2] between grid dots (not saved)
  let pending = null; // draw questions: a dot she tapped, waiting for the second tap
  let drag = null;    // draw questions: a stroke in progress { from, to }

  root.innerHTML = `
    <main class="mission" style="--c:${station.color}">
      <div class="mission-bg" style="background-image:url('${stationBackground(station.art || stationId)}')"></div>
      <header class="topbar">
        <button class="icon-btn" id="exit" aria-label="חזרה למפה">✕</button>
        <h1 class="mission-title">${station.name}</h1>
        <div class="dots${round.length > 8 ? ' many' : ''}" id="dots" aria-hidden="true"></div>
      </header>
      <section class="card learn" id="learn" hidden>
        <p class="task-count">תזכורת קצרה לפני שמתחילים</p>
        <div class="learn-text" id="learn-text"></div>
        <div class="learn-fig" id="learn-fig"></div>
        <div class="btn-row"><button class="btn primary big" id="learn-go">הבנתי, מתחילים!</button></div>
      </section>
      <section class="card task" id="task">
        <div class="task-head">
          <p class="task-count" id="count"></p>
          ${learn ? '<button class="btn small" id="remind">📖 תזכורת</button>' : ''}
        </div>
        <p class="task-prompt" id="prompt"></p>
        <div class="task-show" id="show"></div>
        <div class="task-input" id="input"></div>
        <div class="buddy">
          ${heroView(state, 'buddy-pic', [], world)}
          <div class="bubble" id="feedback" role="status" aria-live="polite"></div>
        </div>
        <div class="hint-box" id="hint" hidden></div>
        <div class="btn-row">
          <button class="btn primary big" id="main-btn"></button>
          <button class="btn hint" id="hint-btn"></button>
        </div>
      </section>
    </main>`;

  const $ = (id) => root.querySelector('#' + id);
  const els = { dots: $('dots'), count: $('count'), prompt: $('prompt'), show: $('show'), input: $('input'), feedback: $('feedback'), hint: $('hint'), main: $('main-btn'), hintBtn: $('hint-btn') };

  // ---------- rendering ----------
  function renderDots() {
    els.dots.innerHTML = results.map((r, i) => `<i class="dot ${r.status}${i === idx ? ' now' : ''}"></i>`).join('');
  }

  function startQuestion(q, followUp = false) {
    cur = { q, wrong: 0, hintLevel: 0, followUp, phase: 'answer', lastWrong: null };
    picked = [];
    lines = [];
    pending = null;
    drag = null;
    sel = q.type === 'multi' ? new Set() : q.type === 'steps' ? q.steps.map(() => null) : null;
    window.__mq.question = q;
    renderDots();
    els.count.textContent = followUp ? `שאלה ${idx + 1} מתוך ${round.length} · תרגול נוסף` : `שאלה ${idx + 1} מתוך ${round.length}`;
    els.prompt.innerHTML = q.prompt;
    els.show.innerHTML = q.show;
    els.show.hidden = !q.show;
    els.hint.hidden = true;
    els.hint.innerHTML = '';
    say(followUp ? 'עכשיו שאלה דומה — הפעם לבד. את יכולה!' : idx === 0 ? station.intro : 'קדימה, לשאלה הבאה!', '');
    renderInput();
    renderButtons();
    saveProgress();
  }

  // Remember where she is. A question that is already finished is saved as "next question",
  // so a continued round never counts an answer twice.
  function saveProgress() {
    let at = idx;
    let follow = null;
    if (cur.phase === 'answer') follow = cur.followUp ? cur.q : null;
    else if (cur.phase === 'solved' || cur.followUp || !cur.nextFollow) at = idx + 1;
    else follow = cur.nextFollow;
    saveRound({ stationId, questions: round, results, idx: at, followUp: follow });
  }

  function finish() {
    const solved = results.filter((r) => r.status !== 'missed').length;
    const outcome = applyRound(state, stationId, solved, round.length);
    if (world === 'exam') recordSeen(state, round.map((q) => q.key));
    clearRound();
    ctx.store.save();
    const readiness = examMode ? round.map((q, i) => ({ topic: q.topic, ok: results[i].status !== 'missed' })) : null;
    ctx.go('summary', { stationId, outcome, solved, total: round.length, run, alone: results.filter((r) => r.status === 'solved').length, readiness });
  }

  function say(html, mood) {
    els.feedback.className = 'bubble ' + mood;
    els.feedback.innerHTML = html;
  }

  function renderButtons() {
    const last = idx === round.length - 1;
    const offerSimilar = cur.phase === 'failed' && !cur.followUp && cur.nextFollow;
    els.main.textContent = cur.phase === 'answer' ? 'בדיקה'
      : offerSimilar ? 'הבנתי, תני לי שאלה דומה'
      : last ? 'לסיכום התחנה' : 'לשאלה הבאה';
    const answering = cur.phase === 'answer';
    els.hintBtn.hidden = !answering || examMode;
    els.hintBtn.disabled = cur.hintLevel >= 3;
    els.hintBtn.textContent = cur.hintLevel === 0 ? '💡 רמז' : cur.hintLevel < 3 ? `💡 רמז נוסף (${cur.hintLevel}/3)` : 'אין עוד רמזים';
  }

  // Options of a choice or multi question, or of one choice step. Cards show a picture, with or without a label.
  function optionsHtml(options, step) {
    const locked = cur.phase !== 'answer';
    const pics = options.some((o) => o.pic);
    return `<div class="opts${pics ? ' pics' : ''}" role="group">${options.map((o, j) => `
      <button type="button" class="opt${o.pic ? ' card-opt' : ''}" data-opt="${j}"${step === undefined ? '' : ` data-step="${step}"`} aria-pressed="false" ${locked ? 'disabled' : ''}>
        ${o.pic ? `<span class="opt-pic">${o.pic}</span>` : ''}${o.label ? `<span class="opt-label">${o.label}</span>` : ''}
      </button>`).join('')}</div>`;
  }

  const numberInput = (cls, label, extra = '') => `<input class="answer ${cls}" ${extra} type="text" inputmode="numeric" autocomplete="off" dir="ltr" aria-label="${label}" placeholder="?" maxlength="14">`;

  function renderInput() {
    const q = cur.q;
    const locked = cur.phase !== 'answer';
    if (q.type === 'number' || q.type === 'vadd') {
      els.input.innerHTML = numberInput(q.type === 'vadd' ? 'vadd' : '', 'התשובה שלך', 'id="ans"');
    } else if (q.type === 'sequence') {
      els.input.innerHTML = `<div class="seq" dir="ltr">${q.data.shown.map((n) => `<span class="num">${fmt(n)}</span><span class="comma">,</span>`).join('')}
        ${[0, 1, 2].map((i) => `<input class="answer seq-in" type="text" inputmode="numeric" autocomplete="off" dir="ltr" aria-label="המספר החסר ${i + 1}" placeholder="?" maxlength="9">${i < 2 ? '<span class="comma">,</span>' : ''}`).join('')}</div>`;
    } else if (q.type === 'choice' || q.type === 'multi') {
      els.input.innerHTML = optionsHtml(q.options);
      markSelected();
      return;
    } else if (q.type === 'pair') {
      els.input.innerHTML = `<div class="pair">${q.labels.map((label, i) => `<label class="pair-field"><span>${label}</span>${numberInput('pair-in', label, `data-pair="${i}"`)}</label>`).join('')}</div>`;
    } else if (q.type === 'draw') {
      renderDraw();
      return;
    } else if (q.type === 'steps') {
      els.input.innerHTML = `<ol class="steps">${q.steps.map((s, i) => `
        <li class="step"><p class="step-prompt">${s.prompt}</p>${s.type === 'choice' ? optionsHtml(s.options, i) : numberInput('step-in', `שלב ${i + 1}`, `data-step="${i}"`)}</li>`).join('')}</ol>`;
      markSelected();
    } else {
      renderTiles();
      return;
    }
    els.input.querySelectorAll('input').forEach((inp) => {
      inp.disabled = locked;
      inp.addEventListener('input', () => {
        const d = onlyDigits(inp.value);
        inp.value = d ? fmt(Number(d)) : '';
      });
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); onMain(); } });
    });
    if (!locked) els.input.querySelector('input')?.focus({ preventScroll: true });
  }

  // Show which options are chosen (and, once the question is over, which were right).
  function markSelected() {
    const q = cur.q;
    const done = cur.phase !== 'answer';
    els.input.querySelectorAll('.opt').forEach((b) => {
      const j = Number(b.dataset.opt);
      const step = b.dataset.step === undefined ? null : Number(b.dataset.step);
      const on = q.type === 'multi' ? sel.has(j) : q.type === 'choice' ? sel === j : sel[step] === j;
      const answer = step === null ? q.answer : q.answer[step];
      const right = Array.isArray(answer) ? answer.includes(j) : answer === j;
      b.classList.toggle('on', on);
      b.classList.toggle('right', done && right);
      b.classList.toggle('wrong', done && on && !right);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }


  // ---------- drawing on a dot grid ----------
  // A finger drag from dot to dot (or two taps) makes a clean straight line between the nearest dots.
  // Only the drawing area has touch-action: none, so the rest of the page still scrolls.
  let grid = null;
  const sameLine = (a, b) => (a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3]) || (a[0] === b[2] && a[1] === b[3] && a[2] === b[0] && a[3] === b[1]);

  function renderDraw() {
    const d = cur.q.data;
    grid = dotGrid({ cols: d.grid.cols, rows: d.grid.rows, shape: d.shape, fixed: d.fixed, marks: d.marks, layer: true });
    const locked = cur.phase !== 'answer';
    els.input.innerHTML = `
      <div class="draw">
        <div class="draw-area" id="draw-area">${grid.svg}</div>
        ${locked ? '' : '<p class="draw-how">גררי אצבע מנקודה לנקודה, או לחצי על נקודה ואז על נקודה אחרת.</p>'}
        <div class="draw-bar">
          <button type="button" class="btn small" id="draw-undo" ${locked ? 'disabled' : ''}>↶ מחיקת הקו האחרון</button>
          <button type="button" class="btn small ghost" id="draw-reset" ${locked ? 'disabled' : ''}>ניקוי הכול</button>
        </div>
      </div>`;
    const svg = els.input.querySelector('svg');
    const toDot = (e) => {
      const r = svg.getBoundingClientRect();
      const vx = ((e.clientX - r.left) * grid.width) / r.width;
      const vy = ((e.clientY - r.top) * grid.height) / r.height;
      const x = Math.min(d.grid.cols, Math.max(0, Math.round((vx - grid.pad) / grid.unit)));
      const y = Math.min(d.grid.rows, Math.max(0, Math.round((vy - grid.pad) / grid.unit)));
      return [x, y];
    };
    svg.addEventListener('pointerdown', (e) => {
      if (cur.phase !== 'answer') return;
      e.preventDefault();
      svg.setPointerCapture(e.pointerId);
      const p = toDot(e);
      drag = { from: p, to: p };
      paintDraw();
    });
    svg.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const p = toDot(e);
      if (p[0] !== drag.to[0] || p[1] !== drag.to[1]) { drag.to = p; paintDraw(); }
    });
    const end = (e) => {
      if (!drag) return;
      const { from, to } = drag;
      drag = null;
      if (e.type === 'pointerup') {
        if (from[0] !== to[0] || from[1] !== to[1]) { addLine([...from, ...to]); pending = null; }
        else if (pending && (pending[0] !== from[0] || pending[1] !== from[1])) { addLine([...pending, ...from]); pending = null; }
        else pending = pending ? null : from;
      }
      paintDraw();
    };
    svg.addEventListener('pointerup', end);
    svg.addEventListener('pointercancel', end);
    els.input.querySelector('#draw-undo').addEventListener('click', () => { if (cur.phase === 'answer') { lines.pop(); pending = null; paintDraw(); } });
    els.input.querySelector('#draw-reset').addEventListener('click', () => { if (cur.phase === 'answer') { lines = []; pending = null; paintDraw(); } });
    paintDraw();
  }

  function addLine(l) {
    if (!lines.some((x) => sameLine(x, l))) lines.push(l);
  }

  function paintDraw() {
    const layer = els.input.querySelector('.draw-layer');
    if (!layer) return;
    const at = (v) => `${grid.pad + v * grid.unit}`;
    const seg = (l, color, w, dash) => `<line x1="${at(l[0])}" y1="${at(l[1])}" x2="${at(l[2])}" y2="${at(l[3])}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"${dash ? ' stroke-dasharray="7 6"' : ''}/>`;
    const dot = (p, color) => `<circle cx="${grid.pad + p[0] * grid.unit}" cy="${grid.pad + p[1] * grid.unit}" r="9" fill="none" stroke="${color}" stroke-width="3.5"/>`;
    const done = cur.phase !== 'answer';
    const parts = [];
    if (cur.phase === 'failed') parts.push(...cur.q.answer.map((l) => seg(l, FIG_COLORS.green, 4, true)));
    parts.push(...lines.map((l) => seg(l, done && cur.phase === 'solved' ? FIG_COLORS.green : FIG_COLORS.blue, 5)));
    if (pending) parts.push(dot(pending, FIG_COLORS.blue));
    if (drag) {
      parts.push(dot(drag.from, FIG_COLORS.blue));
      if (drag.to[0] !== drag.from[0] || drag.to[1] !== drag.from[1]) parts.push(seg([...drag.from, ...drag.to], FIG_COLORS.blue, 4, true), dot(drag.to, FIG_COLORS.blue));
    }
    layer.innerHTML = parts.join('');
  }

  function renderTiles() {
    const q = cur.q;
    const locked = cur.phase !== 'answer';
    const words = q.type === 'words';
    const label = (t) => (q.type === 'order' ? fmt(t) : t);
    const ends = q.type === 'order' ? ['הקטן ביותר', 'הגדול ביותר'] : null;
    els.input.innerHTML = `
      <div class="tiles ${q.type}">
        ${ends ? `<div class="ends" dir="ltr"><span>${ends[0]}</span><span aria-hidden="true">→ → →</span><span>${ends[1]}</span></div>` : ''}
        <div class="slots" dir="${words ? 'rtl' : 'ltr'}" aria-label="התשובה שלך">
          ${picked.map((i) => `<button class="tile in" data-out="${i}" ${locked ? 'disabled' : ''}>${label(q.tiles[i])}</button>`).join('') || '<span class="slots-empty">לחצי למטה כדי לבנות את התשובה</span>'}
        </div>
        <div class="bank" dir="${words ? 'rtl' : 'ltr'}">
          ${q.tiles.map((t, i) => `<button class="tile${picked.includes(i) ? ' used' : ''}" data-in="${i}" ${locked || picked.includes(i) ? 'disabled' : ''}>${label(t)}</button>`).join('')}
        </div>
        <button class="btn small ghost" id="clear" ${locked || !picked.length ? 'disabled' : ''}>לנקות ולהתחיל מחדש</button>
      </div>`;
  }

  els.input.addEventListener('click', (e) => {
    if (cur.phase !== 'answer') return;
    const opt = e.target.closest('[data-opt]');
    if (opt) {
      const j = Number(opt.dataset.opt);
      if (cur.q.type === 'multi') { if (sel.has(j)) sel.delete(j); else sel.add(j); }
      else if (cur.q.type === 'choice') sel = j;
      else sel[Number(opt.dataset.step)] = j;
      markSelected();
      return;
    }
    const add = e.target.closest('[data-in]');
    const remove = e.target.closest('[data-out]');
    if (add) picked.push(Number(add.dataset.in));
    else if (remove) picked = picked.filter((i) => i !== Number(remove.dataset.out));
    else if (e.target.closest('#clear')) picked = [];
    else return;
    renderTiles();
  });

  // ---------- reading the answer ----------
  const typed = (inp) => { const d = onlyDigits(inp.value); return d ? Number(d) : null; };

  function readAnswer() {
    const q = cur.q;
    if (q.type === 'number' || q.type === 'vadd') return typed(els.input.querySelector('input'));
    if (q.type === 'sequence') {
      const vals = [...els.input.querySelectorAll('input')].map((i) => onlyDigits(i.value));
      return vals.every(Boolean) ? vals.map(Number) : null;
    }
    if (q.type === 'draw') return lines.length ? lines.map((l) => l.slice()) : null;
    if (q.type === 'choice') return sel;
    if (q.type === 'multi') return sel.size ? [...sel].sort((a, b) => a - b) : null;
    if (q.type === 'pair') {
      const vals = [...els.input.querySelectorAll('input')].map(typed);
      return vals.every((v) => v !== null) ? vals : null;
    }
    if (q.type === 'steps') {
      const vals = q.steps.map((s, i) => (s.type === 'choice' ? sel[i] : typed(els.input.querySelector(`input[data-step="${i}"]`))));
      return vals.every((v) => v !== null) ? vals : null;
    }
    const chosen = picked.map((i) => q.tiles[i]);
    if (q.type === 'words') return chosen.length ? chosen : null;
    if (chosen.length !== q.tiles.length) return null;
    return q.type === 'digits' ? chosen.join('') : chosen;
  }

  const EMPTY_MSG = {
    number: 'כתבי תשובה ואז לחצי על "בדיקה".', vadd: 'כתבי את התוצאה ואז לחצי על "בדיקה".',
    sequence: 'צריך למלא את שלושת המספרים החסרים.', digits: 'צריך להשתמש בכל הספרות.',
    order: 'צריך לסדר את כל המספרים.', words: 'בני את המספר מהמילים ואז לחצי על "בדיקה".',
    choice: 'בחרי תשובה ואז לחצי על "בדיקה".', multi: 'סמני את כל התשובות הנכונות ואז לחצי על "בדיקה".',
    pair: 'צריך למלא את שני המספרים.', steps: 'צריך להשלים את כל השלבים.',
    draw: 'צריך לסרטט לפחות קו אחד. גררי אצבע מנקודה לנקודה.',
  };

  // ---------- flow ----------
  function showHint(level) {
    cur.hintLevel = Math.max(cur.hintLevel, level);
    els.hint.hidden = false;
    els.hint.innerHTML = `<p class="hint-title">💡 רמז ${cur.hintLevel} מתוך 3</p><div>${cur.q.hints[cur.hintLevel - 1]}</div>`;
    renderButtons();
  }

  function conclude(solved) {
    const independent = solved && !cur.followUp && cur.wrong === 0 && cur.hintLevel === 0;
    recordAnswer(state, cur.q.skill, { solved, independent, hints: cur.hintLevel }, world);
    if (solved) results[idx].status = cur.followUp ? 'fixed' : independent ? 'solved' : 'helped';
    else results[idx].status = 'missed';
    cur.phase = solved ? 'solved' : 'failed';
    if (!solved && !cur.followUp && !examMode) cur.nextFollow = makeSimilar(cur.q);
    if (world === 'exam' && !cur.followUp) recordSeen(state, [cur.q.key]);
    saveProgress();
    ctx.store.save();
    if (els.input.querySelector('.tiles')) renderTiles();
    else {
      els.input.querySelectorAll('input, .opt, .draw-bar button').forEach((el) => { el.disabled = true; });
      if (els.input.querySelector('.opt')) markSelected();
      if (els.input.querySelector('.draw-layer')) { els.input.querySelector('.draw-how')?.remove(); paintDraw(); }
    }
    renderButtons();
    renderDots();
    els.main.focus({ preventScroll: true });
  }

  function onCheck() {
    const input = readAnswer();
    if (input === null) { say(EMPTY_MSG[cur.q.type], 'note'); return; }
    const res = check(cur.q, input);
    if (res.correct) {
      say(`<b>${any(PRAISE)}</b>${cur.followUp ? ' תיקנת את זה בעצמך — זה נחשב!' : cur.wrong ? ' לא ויתרת, וזה הכי חשוב.' : ''}`, 'good');
      els.hint.hidden = true;
      conclude(true);
      return;
    }
    // The same wrong answer sent again is not a new try.
    const sent = JSON.stringify(input);
    if (sent === cur.lastWrong) { say('זו אותה תשובה כמו קודם. שני אותה ואז לחצי שוב על "בדיקה".', 'note'); return; }
    cur.lastWrong = sent;
    cur.wrong += 1;
    const tagKey = (cur.q.topic ?? stationId) + ':' + res.tag;
    session.tagCounts[tagKey] = (session.tagCounts[tagKey] || 0) + 1;
    if (cur.wrong >= maxTries) {
      say(examMode ? 'זו לא התשובה הנכונה. הנה הפתרון, ונמשיך הלאה.' : cur.followUp ? 'לא נורא! בואי נראה יחד איך פותרים, ונמשיך הלאה.' : 'לא נורא! בואי נראה יחד איך פותרים, ואז תקבלי שאלה דומה.', 'note');
      els.hint.hidden = false;
      els.hint.innerHTML = `<p class="hint-title">כך פותרים:</p><div>${cur.q.solution}</div>`;
      conclude(false);
      return;
    }
    // A single slip gets only encouragement. Help is offered when the same kind of mistake repeats.
    const tip = TAG_TIPS[res.tag];
    if (tip && session.tagCounts[tagKey] >= REPEAT_THRESHOLD) {
      say(`${any(RETRY)}<br><span class="tip">שמתי לב למשהו: ${tip}</span><br><button class="btn small" id="offer">כן, הראי לי עזרה</button>`, 'note');
      els.feedback.querySelector('#offer').addEventListener('click', () => showHint(2));
    } else {
      say(any(RETRY), 'note');
    }
    renderButtons();
  }

  function onMain() {
    if (Date.now() < guardUntil) return;
    guardUntil = Date.now() + TAP_GUARD_MS;
    if (cur.phase === 'answer') { onCheck(); return; }
    if (cur.phase === 'failed' && !cur.followUp && cur.nextFollow) { startQuestion(cur.nextFollow, true); return; }
    idx += 1;
    if (idx < round.length) { startQuestion(round[idx]); return; }
    finish();
  }

  els.main.addEventListener('click', onMain);
  els.hintBtn.addEventListener('click', () => { if (cur.hintLevel < 3) showHint(cur.hintLevel + 1); });
  $('exit').addEventListener('click', async () => {
    const stay = await modal({ title: 'לחזור למפה?', html: '<p>הסבב שמור, ואפשר להמשיך אותו מאותה שאלה.</p>', yes: 'להישאר ולהמשיך', no: 'לחזור למפה' });
    if (!stay) ctx.go('map');
  });

  function begin() {
    if (idx >= round.length) finish(); // the saved round had every question answered
    else if (saved && saved.followUp) startQuestion(saved.followUp, true);
    else startQuestion(round[idx]);
  }

  // The reminder can be reopened at any moment. It keeps what she typed, and it doesn't count as a hint.
  const learnHtml = () => `<div class="learn-text">${learn.text}</div><div class="learn-fig">${learn.figure ? learn.figure() : ''}</div>`;
  $('remind')?.addEventListener('click', () => modal({ title: 'תזכורת', html: learnHtml(), yes: 'חזרה לשאלה' }));

  if (learn && !saved) {
    // The reminder card comes first; the questions start when she presses the button.
    $('task').hidden = true;
    $('learn').hidden = false;
    $('learn-text').innerHTML = learn.text;
    $('learn-fig').innerHTML = learn.figure ? learn.figure() : '';
    $('learn-go').addEventListener('click', () => { $('learn').hidden = true; $('task').hidden = false; begin(); });
    window.__mq.question = null;
  } else begin();
}
