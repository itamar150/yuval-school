import { CHARACTERS, characterPic } from '../assets.js';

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
              ${characterPic(c.id, returning ? state.stage : 1, 'char-big')}
              <span class="char-name">${c.name}</span>
              <span class="char-traits">${c.traits}</span>
            </button>`).join('')}
        </div>
        ${returning ? '<p class="hint-text">אפשר להחליף דמות בכל רגע — ההתקדמות, הכוכבים והפרסים נשמרים.</p>' : ''}
        <button class="btn primary big" id="go" disabled>בחרי דמות כדי להתחיל</button>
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
  goBtn.addEventListener('click', () => {
    state.character = chosen;
    ctx.store.save();
    ctx.go('map');
  });
}
