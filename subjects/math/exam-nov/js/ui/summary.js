import { stationById, worldOfStation, PASS, BONUS } from '../data/stations.js';
import { ROUND_SIZE } from '../engine/generators.js';
import { itemPic, ITEMS } from '../assets.js';
import { starsHtml, stageName, celebrate, heroView } from './common.js';
import { isWearable, progressOf } from '../state.js';

export function summaryScreen(root, ctx, { stationId, outcome, solved, alone, total = ROUND_SIZE, run = false, readiness = null }) {
  const { state } = ctx;
  const station = stationById(stationId);
  const world = worldOfStation(stationId);
  const prog = progressOf(state, world);
  const needPass = Math.ceil(PASS * total);
  const needBonus = Math.ceil(BONUS * total);

  const lines = [];
  if (outcome.unlockedNext) lines.push(`<p class="news good">🔓 נפתחה תחנה חדשה: <b>${stationById(outcome.unlockedNext).name}</b></p>`);
  if (outcome.finishedAll) lines.push(`<p class="news good">${world === 'exam' ? '🏰 עברת את כל תחנות מסע המבחן!' : '🏰 השלמת את כל שבע התחנות במסע!'}</p>`);
  if (outcome.newSparkle) lines.push('<p class="news good">✨ סבב מושלם! ניצוץ קסם חדש מסתובב עכשיו סביב הדמות שלך.</p>');
  if (outcome.evolvedTo) lines.push(`<p class="news good">✨ הדמות שלך התפתחה: <b>${stageName(state.character, outcome.evolvedTo)}</b></p>`);
  if (!outcome.passed) lines.push(world === 'exam'
    ? `<p class="news">כדי לעבור את התחנה צריך ${needPass} תשובות נכונות מתוך ${total}. בכל סבב יש שאלות חדשות — עוד ניסיון ואת שם!</p>`
    : `<p class="news">כדי לפתוח את התחנה הבאה צריך ${needPass} תשובות נכונות מתוך ${total}. בכל סבב יש שאלות חדשות — עוד ניסיון ואת שם!</p>`);
  else if (station.bonus && solved < needBonus && !prog.items.includes(station.bonus)) lines.push(`<p class="news">עם ${needBonus} תשובות נכונות תקבלי כאן פרס לאוסף: ${ITEMS[station.bonus].name}.</p>`);
  else if (solved < total && (prog.stations[stationId]?.best ?? 0) < 1) lines.push('<p class="news">סבב מושלם יוסיף ניצוץ קסם שיסתובב סביב הדמות שלך.</p>');

  // The mock exam: how ready she is in each topic, with a link to practise it.
  const readyHtml = readiness ? `
    <div class="readiness">
      <h2>מוכנות לפי נושא</h2>
      <ul>${readiness.map((r) => `
        <li class="${r.ok ? 'ok' : 'weak'}"><span>${r.ok ? '✓' : '•'} ${stationById(r.topic).name}</span><b>${r.ok ? 'מוכנה' : 'כדאי לחזק'}</b>
          <button class="btn small${r.ok ? ' ghost' : ''}" data-practice="${r.topic}">לתחנה</button></li>`).join('')}
      </ul>
    </div>` : '';

  root.innerHTML = `
    <main class="summary" style="--c:${station.color}">
      <section class="card">
        <p class="topic">${station.name}</p>
        <h1>${outcome.score === 1 ? 'סבב מושלם!' : outcome.passed ? 'כל הכבוד!' : 'התקדמת יפה!'}</h1>
        <div class="summary-hero">
          ${heroView(state, 'char-big', outcome.newItems, world)}
          <div>
            <div class="big-stars">${starsHtml(outcome.stars)}</div>
            <p class="score">פתרת נכון <b>${solved}</b> מתוך <b>${total}</b></p>
            <p class="hint-text">מתוכן ${alone} לבד, בלי רמז ובניסיון הראשון</p>
          </div>
        </div>
        ${readyHtml}
        ${outcome.newItems.length ? `
          <div class="prizes">
            <h2>פרסים חדשים</h2>
            <div class="prize-row">${outcome.newItems.map((id) => `<div class="prize">${itemPic(id)}<span>${ITEMS[id].name}</span><small>${isWearable(id) ? 'הדמות לובשת אותו!' : 'נוסף לאוסף'}</small></div>`).join('')}</div>
          </div>` : ''}
        ${lines.join('')}
        <div class="btn-row">
          ${run && outcome.passed && stationId < 7
            ? `<button class="btn primary big" id="next-run">לתחנה הבאה: ${stationById(stationId + 1).name}</button><button class="btn ghost" id="to-map">למפה</button>`
            : outcome.passed
              ? `<button class="btn primary big" id="to-map">${run ? 'סיימת את החזרה על כל המסע! למפה' : 'למפה'}</button><button class="btn ghost" id="again">לשחק שוב כאן</button>`
              : `<button class="btn primary big" id="again">לנסות שוב</button><button class="btn ghost" id="to-map">למפה</button>`}
        </div>
      </section>
    </main>`;

  root.querySelector('#to-map').addEventListener('click', () => ctx.go('map'));
  root.querySelector('#again')?.addEventListener('click', () => ctx.go('mission', { stationId, run }));
  root.querySelector('#next-run')?.addEventListener('click', () => ctx.go('mission', { stationId: stationId + 1, run: true }));
  root.querySelectorAll('[data-practice]').forEach((b) => b.addEventListener('click', () => ctx.go('mission', { stationId: Number(b.dataset.practice) })));
  if (outcome.passed) celebrate();
}
