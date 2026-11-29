import { WORLDS, SKILL_NAMES, BONUS } from '../data/stations.js';
import { SKILLS_BY_STATION } from '../engine/generators.js';
import { skillsOf } from '../engine/exam/index.js';
import { passedCount, skillSummary, totalStars, isWearable, sparkles, progressOf, currentWorld } from '../state.js';
import { CHARACTERS, ITEMS, characterPic, itemPic } from '../assets.js';
import { stageName, modal, heroView } from './common.js';
import { clearRound } from '../roundStore.js';

const LEVELS = { new: 'עוד לא תרגלת', practicing: 'בתרגול', mastered: 'שליטה!' };
const pct = (x) => Math.round(x * 100) + '%';

export function profileScreen(root, ctx) {
  const { state } = ctx;
  const char = CHARACTERS[state.character];
  const world = currentWorld(state);
  const { stations: STATIONS, stages: STAGES } = WORLDS[world];
  const prog = progressOf(state, world);
  const passed = passedCount(state, world);
  const skillsFor = (id) => (world === 'exam' ? skillsOf(id) : SKILLS_BY_STATION[id]);
  const source = {};
  for (const s of STATIONS) {
    source[s.wear] = `מעבר ${s.name}`;
    if (s.bonus) source[s.bonus] = `${pct(BONUS)} ב${s.name}`;
  }

  root.innerHTML = `
    <main class="profile">
      <header class="topbar">
        <button class="btn small ghost" id="back">→ חזרה למפה</button>
        <span class="pill"><bdi dir="ltr">★ ${totalStars(state, world)} / ${STATIONS.length * 3}</bdi></span>
      </header>

      <section class="card">
        <h1>${char.name}</h1>
        <p class="hint-text">${WORLDS[world].name}</p>
        <div class="stage-row">
          ${STAGES.map((st) => {
            const got = prog.stage >= st.stage;
            return `<div class="stage ${got ? 'got' : 'not'}${prog.stage === st.stage ? ' now' : ''}">
              ${prog.stage === st.stage ? heroView(state) : characterPic(state.character, st.stage)}
              <b>${stageName(state.character, st.stage)}</b>
              <small>${got ? (prog.stage === st.stage ? 'השלב שלך עכשיו' : 'הושג') : `אחרי ${st.need} תחנות (יש לך ${passed})`}</small>
            </div>`;
          }).join('')}
        </div>
        <p class="hint-text">ניצוצות קסם: ${sparkles(state, world).length} מתוך ${STATIONS.length} · כל סבב מושלם בתחנה מוסיף ניצוץ.</p>
        <button class="btn small" id="switch">להחליף דמות</button>
      </section>

      <section class="card code-card">
        <h2>קוד המסע</h2>
        ${state.code
          ? `<p class="code-big" dir="ltr">${state.code}</p>
             <p>כדי להמשיך במכשיר אחר: במסך הפתיחה לוחצים על "יש לי קוד מסע" ומקלידים את הקוד.</p>`
          : '<p>הקוד ייווצר ברגע שיהיה חיבור לאינטרנט.</p>'}
        <p class="sync-line" data-sync-status="${ctx.sync.status}"><span class="s-saved">✓ ההתקדמות שמורה בענן</span><span class="s-saving">שומרים…</span><span class="s-offline">אין חיבור כרגע — ההתקדמות שמורה במכשיר ותישלח כשיחזור החיבור</span><span class="s-off"></span></p>
      </section>

      <section class="card">
        <h2>הפרסים שלי (${prog.items.length} מתוך ${Object.keys(ITEMS).length})</h2>
        <div class="item-grid">
          ${Object.keys(ITEMS).map((id) => {
            const got = prog.items.includes(id);
            return `<div class="item ${got ? 'got' : 'not'}">${itemPic(id)}<b>${ITEMS[id].name}</b><small>${got ? (isWearable(id) ? 'על הדמות!' : 'באוסף') : source[id]}</small></div>`;
          }).join('')}
        </div>
      </section>

      <section class="card">
        <h2>מה כבר למדתי</h2>
        <p class="hint-text">"שליטה" מקבלים אחרי כמה תשובות נכונות לבד, ביותר מסבב אחד.</p>
        ${STATIONS.filter((s) => skillsFor(s.id)?.length).map((s) => `
          <div class="skill-block">
            <h3 style="color:${s.color}">${world === 'exam' ? s.id - 100 : s.id}. ${s.name}</h3>
            <table class="skills">
              <thead><tr><th>מיומנות</th><th>מצב</th><th>הצלחה</th><th>לבד</th><th>רמזים</th></tr></thead>
              <tbody>${skillsFor(s.id).map((k) => {
                const sum = skillSummary(state, k, world);
                const none = sum.level === 'new';
                return `<tr><td>${SKILL_NAMES[k]}</td><td><span class="lvl ${sum.level}">${LEVELS[sum.level]}</span></td>
                  <td>${none ? '–' : pct(sum.success)}</td><td>${none ? '–' : pct(sum.independence)}</td><td>${none ? '–' : sum.hints}</td></tr>`;
              }).join('')}</tbody>
            </table>
          </div>`).join('')}
      </section>

      <section class="card">
        <button class="btn small ghost danger" id="reset">למחוק הכול ולהתחיל מחדש</button>
      </section>
    </main>`;

  root.querySelector('#back').addEventListener('click', () => ctx.go('map'));
  root.querySelector('#switch').addEventListener('click', () => ctx.go('start'));
  root.querySelector('#reset').addEventListener('click', async () => {
    const yes = await modal({ title: 'למחוק את כל ההתקדמות?', html: '<p>הכוכבים, הפרסים והשלב של הדמות יימחקו מהמכשיר הזה, ויתחיל מסע חדש עם קוד חדש. אי אפשר לבטל את זה.</p>', yes: 'לא, להשאיר הכול', no: 'כן, למחוק' });
    if (!yes) { ctx.sync.forget(); clearRound(); ctx.store.reset(); ctx.go('start'); }
  });
}
