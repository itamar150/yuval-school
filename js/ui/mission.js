import { makeRound, makeSimilar, ROUND_SIZE } from '../engine/generators.js';
import { check, TAG_TIPS, REPEAT_THRESHOLD } from '../engine/diagnose.js';
import { fmt } from '../engine/hebrewNumbers.js';
import { stationById } from '../data/stations.js';
import { recordAnswer, applyRound } from '../state.js';
import { stationBackground } from '../assets.js';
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
  const saved = resume ? loadRound(stationId) : null;
  if (!saved) state.roundCount += 1; // a continued round is still the same round
  const round = saved ? saved.questions : makeRound(stationId);
  const results = saved ? saved.results : round.map(() => ({ status: 'todo' }));
  let idx = saved ? saved.idx : 0;
  let cur = null;     // { q, wrong, hintLevel, followUp, phase: answer | solved | failed }
  let picked = [];    // chosen tile indexes, in order
  let guardUntil = 0;

  root.innerHTML = `
    <main class="mission" style="--c:${station.color}">
      <div class="mission-bg" style="background-image:url('${stationBackground(stationId)}')"></div>
      <header class="topbar">
        <button class="icon-btn" id="exit" aria-label="חזרה למפה">✕</button>
        <h1 class="mission-title">${station.name}</h1>
        <div class="dots" id="dots" aria-hidden="true"></div>
      </header>
      <section class="card task">
        <p class="task-count" id="count"></p>
        <p class="task-prompt" id="prompt"></p>
        <div class="task-show" id="show"></div>
        <div class="task-input" id="input"></div>
        <div class="buddy">
          ${heroView(state, 'buddy-pic')}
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
    window.__mq.question = q;
    renderDots();
    els.count.textContent = followUp ? `שאלה ${idx + 1} מתוך ${ROUND_SIZE} · תרגול נוסף` : `שאלה ${idx + 1} מתוך ${ROUND_SIZE}`;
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
    else if (cur.phase === 'solved' || cur.followUp) at = idx + 1;
    else follow = cur.nextFollow;
    saveRound({ stationId, questions: round, results, idx: at, followUp: follow });
  }

  function finish() {
    const solved = results.filter((r) => r.status !== 'missed').length;
    const outcome = applyRound(state, stationId, solved, ROUND_SIZE);
    clearRound();
    ctx.store.save();
    ctx.go('summary', { stationId, outcome, solved, run, alone: results.filter((r) => r.status === 'solved').length });
  }

  function say(html, mood) {
    els.feedback.className = 'bubble ' + mood;
    els.feedback.innerHTML = html;
  }

  function renderButtons() {
    const last = idx === ROUND_SIZE - 1;
    els.main.textContent = cur.phase === 'answer' ? 'בדיקה'
      : cur.phase === 'failed' && !cur.followUp ? 'הבנתי, תני לי שאלה דומה'
      : last ? 'לסיכום התחנה' : 'לשאלה הבאה';
    const answering = cur.phase === 'answer';
    els.hintBtn.hidden = !answering;
    els.hintBtn.disabled = cur.hintLevel >= 3;
    els.hintBtn.textContent = cur.hintLevel === 0 ? '💡 רמז' : cur.hintLevel < 3 ? `💡 רמז נוסף (${cur.hintLevel}/3)` : 'אין עוד רמזים';
  }

  function renderInput() {
    const q = cur.q;
    const locked = cur.phase !== 'answer';
    if (q.type === 'number' || q.type === 'vadd') {
      els.input.innerHTML = `<input class="answer${q.type === 'vadd' ? ' vadd' : ''}" id="ans" type="text" inputmode="numeric" autocomplete="off" dir="ltr" aria-label="התשובה שלך" placeholder="?" maxlength="14">`;
    } else if (q.type === 'sequence') {
      els.input.innerHTML = `<div class="seq" dir="ltr">${q.data.shown.map((n) => `<span class="num">${fmt(n)}</span><span class="comma">,</span>`).join('')}
        ${[0, 1, 2].map((i) => `<input class="answer seq-in" type="text" inputmode="numeric" autocomplete="off" dir="ltr" aria-label="המספר החסר ${i + 1}" placeholder="?" maxlength="9">${i < 2 ? '<span class="comma">,</span>' : ''}`).join('')}</div>`;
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
    if (!locked) els.input.querySelector('input').focus({ preventScroll: true });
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
    const add = e.target.closest('[data-in]');
    const remove = e.target.closest('[data-out]');
    if (add) picked.push(Number(add.dataset.in));
    else if (remove) picked = picked.filter((i) => i !== Number(remove.dataset.out));
    else if (e.target.closest('#clear')) picked = [];
    else return;
    renderTiles();
  });

  // ---------- reading the answer ----------
  function readAnswer() {
    const q = cur.q;
    if (q.type === 'number' || q.type === 'vadd') {
      const d = onlyDigits(els.input.querySelector('input').value);
      return d ? Number(d) : null;
    }
    if (q.type === 'sequence') {
      const vals = [...els.input.querySelectorAll('input')].map((i) => onlyDigits(i.value));
      return vals.every(Boolean) ? vals.map(Number) : null;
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
    recordAnswer(state, cur.q.skill, { solved, independent, hints: cur.hintLevel });
    if (solved) results[idx].status = cur.followUp ? 'fixed' : independent ? 'solved' : 'helped';
    else results[idx].status = 'missed';
    cur.phase = solved ? 'solved' : 'failed';
    if (!solved && !cur.followUp) cur.nextFollow = makeSimilar(cur.q);
    saveProgress();
    ctx.store.save();
    if (els.input.querySelector('.tiles')) renderTiles();
    else els.input.querySelectorAll('input').forEach((inp) => { inp.disabled = true; });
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
    const tagKey = stationId + ':' + res.tag;
    session.tagCounts[tagKey] = (session.tagCounts[tagKey] || 0) + 1;
    if (cur.wrong >= MAX_TRIES) {
      say(cur.followUp ? 'לא נורא! בואי נראה יחד איך פותרים, ונמשיך הלאה.' : 'לא נורא! בואי נראה יחד איך פותרים, ואז תקבלי שאלה דומה.', 'note');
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
    if (cur.phase === 'failed' && !cur.followUp) { startQuestion(cur.nextFollow, true); return; }
    idx += 1;
    if (idx < ROUND_SIZE) { startQuestion(round[idx]); return; }
    finish();
  }

  els.main.addEventListener('click', onMain);
  els.hintBtn.addEventListener('click', () => { if (cur.hintLevel < 3) showHint(cur.hintLevel + 1); });
  $('exit').addEventListener('click', async () => {
    const stay = await modal({ title: 'לחזור למפה?', html: '<p>הסבב שמור, ואפשר להמשיך אותו מאותה שאלה.</p>', yes: 'להישאר ולהמשיך', no: 'לחזור למפה' });
    if (!stay) ctx.go('map');
  });

  if (idx >= ROUND_SIZE) finish(); // the saved round had every question answered
  else if (saved && saved.followUp) startQuestion(saved.followUp, true);
  else startQuestion(round[idx]);
}
