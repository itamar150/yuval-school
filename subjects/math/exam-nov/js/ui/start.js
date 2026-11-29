import { CHARACTERS, characterPic } from '../assets.js';
import { characterView, modal } from './common.js';
import { isCode } from '../sync.js';
import { sparkles, progressOf, currentWorld } from '../state.js';

export function startScreen(root, ctx, { goodbye = false } = {}) {
  const { state } = ctx;
  let chosen = state.character;
  const returning = Boolean(state.character);

  root.innerHTML = `
    <main class="start">
      <header class="logo">
        <h1>מסע המספרים</h1>
        <p class="tagline">לומדים · מתקדמים · גדלים</p>
      </header>
      ${goodbye ? '<p class="card note">להתראות! ההתקדמות שלך שמורה ומחכה לך.</p>' : ''}
      <section class="card pick">
        <h2>${returning ? 'מי ממשיכה איתך במסע?' : 'בחרי את הדמות שתלווה אותך במסע'}</h2>
        <div class="pick-row">
          ${Object.values(CHARACTERS).map((c) => `
            <button class="char-card" data-char="${c.id}" aria-pressed="false" style="--c:${c.theme.main};--c-soft:${c.theme.soft}">
              ${returning ? characterView(c.id, progressOf(state, currentWorld(state)).stage, progressOf(state, currentWorld(state)).items, sparkles(state, currentWorld(state)), 'char-big') : characterPic(c.id, 1, 'char-big')}
              <span class="char-name">${c.name}</span>
              <span class="char-traits">${c.traits}</span>
            </button>`).join('')}
        </div>
        ${returning ? '<p class="hint-text">אפשר להחליף דמות בכל רגע — ההתקדמות, הכוכבים והפרסים נשמרים.</p>' : ''}
        <button class="btn primary big" id="go" disabled>בחרי דמות כדי להתחיל</button>
        ${state.code ? `<p class="hint-text">קוד המסע שלך: <b class="code-inline" dir="ltr">${state.code}</b></p>` : ''}
      </section>
      <section class="card join">
        <button class="btn ghost" id="join-open" aria-expanded="false">יש לי קוד מסע ממכשיר אחר</button>
        <form id="join-form" hidden>
          <label for="join-code">הקלידי את קוד המסע (4 ספרות):</label>
          <div class="join-row">
            <input id="join-code" class="answer code-input" type="text" inputmode="numeric" autocomplete="off" dir="ltr" maxlength="4" placeholder="0000">
            <button class="btn primary" id="join-go" type="submit">ממשיכים</button>
          </div>
          <p class="join-msg" id="join-msg" role="status" aria-live="polite"></p>
        </form>
      </section>
    </main>`;

  const goBtn = root.querySelector('#go');
  const select = (id) => {
    chosen = id;
    root.querySelectorAll('.char-card').forEach((b) => {
      const on = b.dataset.char === id;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    goBtn.disabled = false;
    goBtn.textContent = returning ? 'ממשיכים במסע!' : 'יוצאים לדרך!';
  };
  if (chosen) select(chosen);

  root.querySelectorAll('.char-card').forEach((b) => b.addEventListener('click', () => select(b.dataset.char)));
  goBtn.addEventListener('click', async () => {
    const isNew = !state.code;
    state.character = chosen;
    ctx.store.save();
    let ready = Promise.resolve();
    if (isNew) {
      goBtn.disabled = true;
      goBtn.textContent = 'מכינים את המסע…';
      ready = ctx.sync.run();
      await Promise.race([ready, new Promise((r) => setTimeout(r, 6000))]);
    }
    ctx.go('map');
    if (!isNew) return;
    await ready; // a slow connection: show the code as soon as it exists
    if (state.code && document.getElementById('app').dataset.screen === 'map') {
      await modal({
        title: 'קוד המסע שלך',
        html: `<p class="code-big" dir="ltr">${state.code}</p><p>עם הקוד הזה אפשר להמשיך את המסע מכל מכשיר. כדאי לרשום אותו!</p>`,
        yes: 'רשמתי, יוצאים לדרך!',
      });
    }
  });

  const joinForm = root.querySelector('#join-form');
  const joinInput = root.querySelector('#join-code');
  const joinMsg = root.querySelector('#join-msg');
  root.querySelector('#join-open').addEventListener('click', (e) => {
    joinForm.hidden = !joinForm.hidden;
    e.currentTarget.setAttribute('aria-expanded', String(!joinForm.hidden));
    if (!joinForm.hidden) joinInput.focus();
  });
  joinInput.addEventListener('input', () => { joinInput.value = joinInput.value.replace(/\D/g, '').slice(0, 4); });
  joinForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = joinInput.value;
    if (!isCode(code)) { joinMsg.textContent = 'קוד מסע הוא 4 ספרות.'; return; }
    const btn = root.querySelector('#join-go');
    btn.disabled = true;
    joinMsg.textContent = 'מחפשים את המסע…';
    try {
      if (await ctx.sync.join(code)) {
        ctx.go(state.character ? 'map' : 'start');
        return;
      }
      joinMsg.textContent = 'לא מצאתי מסע עם הקוד הזה. כדאי לבדוק את הספרות.';
    } catch {
      joinMsg.textContent = 'אין חיבור לאינטרנט כרגע. נסי שוב בעוד רגע.';
    }
    btn.disabled = false;
  });
}
