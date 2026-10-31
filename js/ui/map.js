import { WORLDS, PASS, stationById } from '../data/stations.js';
import { ROUND_SIZE } from '../engine/generators.js';
import { isBuilt, roundLength } from '../engine/exam/index.js';
import { bestScore, isPassed, isUnlocked, starsFor, totalStars, currentStation, passedCount, currentWorld, progressOf } from '../state.js';
import { isCode } from '../sync.js';
import { CHARACTERS, characterPic, stationBackground, islandImage, pic } from '../assets.js';
import { starsHtml, stageName, heroView } from './common.js';
import { resumableRound } from '../roundStore.js';

// First world: done | open | locked. Exam world: every station is open, and one that has no questions yet is "soon".
const statusOf = (state, s) => (isPassed(state, s.id) ? 'done' : s.id >= 100 ? (isBuilt(s.id) ? 'open' : 'soon') : isUnlocked(state, s.id) ? 'open' : 'locked');
const sizeOf = (id) => (id >= 100 ? roundLength(id) : ROUND_SIZE);

export function mapScreen(root, ctx) {
  const { state } = ctx;
  const world = currentWorld(state);
  const list = WORLDS[world].stations;
  const numberOf = (s) => (world === 'exam' ? s.id - 100 : s.id);
  const here = currentStation(state, world, world === 'exam' ? isBuilt : undefined);
  const flat = Boolean(state.settings.flatMap) || new URLSearchParams(location.search).has('flat');
  let view3d = null;
  let gone = false;

  root.innerHTML = `
    <main class="map-screen">
      <header class="topbar">
        <button class="avatar-btn" id="profile" aria-label="הדמות והפרסים שלי">
          ${characterPic(state.character, progressOf(state, world).stage, 'avatar')}
          <span class="avatar-text"><b>${CHARACTERS[state.character].name}</b><small>${stageName(state.character, progressOf(state, world).stage)}</small></span>
        </button>
        <div class="topbar-end">
          <button class="pill code-pill" id="code-btn" aria-label="קוד המסע שלך: לחצי כדי לראות או להכניס קוד">🔑 <bdi dir="ltr">${state.code || '----'}</bdi></button>
          <span class="pill" aria-label="כוכבים"><bdi dir="ltr">★ ${totalStars(state, world)} / ${list.length * 3}</bdi></span>
          <button class="btn small ghost" id="toggle-map">${flat ? 'מפה תלת־ממדית' : 'מפה פשוטה'}</button>
        </div>
      </header>
      <nav class="world-switch" aria-label="בחירת עולם">
        ${Object.values(WORLDS).map((w) => `<button class="world-btn${w.id === world ? ' on' : ''}" data-world="${w.id}" aria-pressed="${w.id === world}">${w.name}</button>`).join('')}
      </nav>
      ${world === 'main' && passedCount(state) === WORLDS.main.stations.length ? `
      <div class="all-done card">
        <b>🎉 סיימת את כל המסע!</b>
        <span class="all-done-btns">
          <button class="btn small primary" id="replay-run">לחזור על כל המסע מההתחלה</button>
          <button class="btn small" id="pick-station">לבחור תחנה לחזרה</button>
        </span>
      </div>` : ''}
      <div class="map-view" id="map-view">
        <div class="markers" id="markers"></div>
        <div class="hero3d" id="hero3d" aria-hidden="true">${heroView(state, 'fill')}</div>
        <button class="icon-btn map-nav prev" data-step="-1" aria-label="לתחנה הקודמת במפה">◀</button>
        <button class="icon-btn map-nav next" data-step="1" aria-label="לתחנה הבאה במפה">▶</button>
      </div>
      <div class="sheet-holder" id="sheet"></div>
    </main>`;

  const viewEl = root.querySelector('#map-view');
  const markersEl = root.querySelector('#markers');
  const sheetEl = root.querySelector('#sheet');

  markersEl.innerHTML = list.map((s) => {
    const status = statusOf(state, s);
    const stars = starsFor(bestScore(state, s.id));
    const mark = status === 'locked' ? '🔒' : status === 'soon' ? '🔜' : status === 'done' ? '✓' : numberOf(s);
    const tip = world === 'exam' && s.id === here && status === 'open' ? '<small class="rec-tag">מומלצת</small>' : '';
    return `
      <button class="marker ${status}${s.id === here ? ' here' : ''}" data-id="${s.id}" style="--c:${s.color}"
        aria-label="תחנה ${numberOf(s)}: ${s.name}${status === 'locked' ? ' (נעולה)' : status === 'soon' ? ' (בקרוב)' : s.id === here && world === 'exam' ? ' (מומלצת)' : ''}">
        <span class="marker-thumb">${pic(stationBackground(s.art || s.id), '🏝️')}</span>
        <span class="marker-num">${mark}</span>
        <span class="marker-label"><b>${numberOf(s)}. ${s.name}</b>${status === 'locked' || status === 'soon' ? (status === 'soon' ? '<small>בקרוב</small>' : '') : starsHtml(stars)}${tip}</span>
        ${s.id === here ? `<span class="marker-char">${heroView(state, 'fill')}</span>` : ''}
      </button>`;
  }).join('');

  function openSheet(id) {
    const s = stationById(id);
    const status = statusOf(state, s);
    const best = bestScore(state, id);
    const size = sizeOf(id);
    const need = Math.ceil(PASS * size);
    const rec = progressOf(state, world).stations[id];
    sheetEl.innerHTML = `
      <div class="sheet card" style="--c:${s.color}">
        <button class="icon-btn sheet-close" aria-label="סגירה">✕</button>
        <h2>${numberOf(s)}. ${s.name}</h2>
        <p class="topic">${s.topic}</p>
        ${status === 'locked'
          ? `<p>🔒 התחנה הזאת עדיין נעולה. היא תיפתח כשתפתרי נכון לפחות ${need} מתוך ${size} שאלות ב"${stationById(id - 1).name}".</p>
             <button class="btn primary" data-go="${id - 1}">אל ${stationById(id - 1).name}</button>`
          : status === 'soon'
            ? '<p>🔜 בקרוב! התחנה הזאת עוד בבנייה, והיא תיפתח ברגע שהשאלות יהיו מוכנות.</p>'
            : `<p>${s.intro}</p>
             <p class="best">${starsHtml(starsFor(best))} ${rec ? `השיא שלך: ${Math.round(best * size)} מתוך ${size}` : `${size} שאלות · בלי שעון`}</p>
             ${(() => {
               const r = resumableRound(id);
               if (!r) return `<button class="btn primary big" data-play="${id}">${rec ? 'לשחק שוב' : 'מתחילים!'}</button>`;
               const label = r.idx >= r.questions.length ? 'לסיים את הסבב' : `להמשיך משאלה ${r.idx + 1}`;
               return `<div class="btn-row"><button class="btn primary big" data-resume="${id}">${label}</button><button class="btn ghost" data-play="${id}">סבב חדש</button></div>`;
             })()}`}
      </div>`;
    sheetEl.querySelector('.btn')?.focus();
    if (view3d) view3d.focus(id);
  }

  markersEl.addEventListener('click', (e) => {
    const m = e.target.closest('.marker');
    if (m) openSheet(Number(m.dataset.id));
  });
  sheetEl.addEventListener('click', (e) => {
    if (e.target.closest('.sheet-close')) { sheetEl.innerHTML = ''; return; }
    const play = e.target.closest('[data-play]');
    if (play) { ctx.go('mission', { stationId: Number(play.dataset.play) }); return; }
    const resume = e.target.closest('[data-resume]');
    if (resume) { ctx.go('mission', { stationId: Number(resume.dataset.resume), resume: true }); return; }
    const go = e.target.closest('[data-go]');
    if (go) openSheet(Number(go.dataset.go));
  });
  root.querySelector('.world-switch').addEventListener('click', (e) => {
    const b = e.target.closest('[data-world]');
    if (!b || b.dataset.world === world) return;
    if (b.dataset.world === 'exam') state.settings.world = 'exam';
    else delete state.settings.world;
    ctx.store.save();
    ctx.go('map');
  });
  // ---- journey code: see it, and continue another device's journey ----
  function openCodeSheet() {
    sheetEl.innerHTML = `
      <div class="sheet card" style="--c:var(--char)">
        <button class="icon-btn sheet-close" aria-label="סגירה">✕</button>
        <h2>קוד המסע שלך</h2>
        ${state.code
          ? `<p class="code-big" dir="ltr">${state.code}</p><p>כדי להמשיך את המסע במכשיר אחר, בוחרים שם "יש לי קוד מסע" ומקלידים את הקוד הזה.</p>`
          : '<p>הקוד ייווצר ברגע שיהיה חיבור לאינטרנט.</p>'}
        <form id="join-form" class="join-inline">
          <label for="join-code">יש לך קוד ממכשיר אחר? הקלידי אותו כאן וממשיכים משם:</label>
          <div class="join-row">
            <input id="join-code" class="answer code-input" type="text" inputmode="numeric" autocomplete="off" dir="ltr" maxlength="4" placeholder="0000">
            <button class="btn primary" id="join-go" type="submit">להמשיך</button>
          </div>
          <p class="hint-text">ההתקדמות שיש במכשיר הזה נשמרת בקוד ${state.code || 'שלו'}, ואפשר תמיד לחזור אליה.</p>
          <p class="join-msg" id="join-msg" role="status" aria-live="polite"></p>
        </form>
      </div>`;
    sheetEl.querySelector('#join-code').focus();
  }
  root.querySelector('#code-btn').addEventListener('click', openCodeSheet);
  sheetEl.addEventListener('input', (e) => {
    if (e.target.id === 'join-code') e.target.value = e.target.value.replace(/\D/g, '').slice(0, 4);
  });
  sheetEl.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = sheetEl.querySelector('#join-code').value;
    const msg = sheetEl.querySelector('#join-msg');
    if (!isCode(code)) { msg.textContent = 'קוד מסע הוא 4 ספרות.'; return; }
    if (code === state.code) { msg.textContent = 'זה כבר הקוד של המסע הזה.'; return; }
    const btn = sheetEl.querySelector('#join-go');
    btn.disabled = true;
    msg.textContent = 'מחפשים את המסע…';
    try {
      if (await ctx.sync.join(code)) { ctx.go(state.character ? 'map' : 'start'); return; }
      msg.textContent = 'לא מצאתי מסע עם הקוד הזה. כדאי לבדוק את הספרות.';
    } catch {
      msg.textContent = 'אין חיבור לאינטרנט כרגע. נסי שוב בעוד רגע.';
    }
    btn.disabled = false;
  });

  // ---- everything finished: go through the whole journey again, or repeat one station ----
  root.querySelector('#replay-run')?.addEventListener('click', () => ctx.go('mission', { stationId: 1, run: true }));
  root.querySelector('#pick-station')?.addEventListener('click', () => {
    sheetEl.innerHTML = `
      <div class="sheet card" style="--c:var(--char)">
        <button class="icon-btn sheet-close" aria-label="סגירה">✕</button>
        <h2>איזו תחנה לחזור עליה?</h2>
        <p class="hint-text">בכל פעם מקבלים שאלות חדשות.</p>
        <div class="pick-list">${list.map((s) => `<button class="btn" data-play="${s.id}" style="border-inline-start:8px solid ${s.color}">${s.id}. ${s.name}</button>`).join('')}</div>
      </div>`;
  });

  root.querySelectorAll('.map-nav').forEach((b) => b.addEventListener('click', () => { if (view3d) view3d.step(Number(b.dataset.step)); }));
  root.querySelector('#profile').addEventListener('click', () => ctx.go('profile'));
  root.querySelector('#toggle-map').addEventListener('click', () => {
    state.settings.flatMap = !flat;
    ctx.store.save();
    ctx.go('map');
  });

  function buildFlat() {
    viewEl.classList.add('flat');
    const stepY = 150;
    const height = list.length * stepY + 90;
    const pts = list.map((s, i) => ({ x: i % 2 ? 68 : 32, y: height - 110 - i * stepY }));
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], mid = (a.y + b.y) / 2;
      d += ` C ${a.x} ${mid}, ${b.x} ${mid}, ${b.x} ${b.y}`;
    }
    markersEl.style.height = height + 'px';
    markersEl.insertAdjacentHTML('afterbegin', `
      <svg class="path" viewBox="0 0 100 ${height}" preserveAspectRatio="none" aria-hidden="true">
        <path d="${d}" class="path-edge"/><path d="${d}" class="path-fill"/><path d="${d}" class="path-dash"/>
      </svg>`);
    markersEl.querySelectorAll('.marker').forEach((m, i) => {
      m.style.left = pts[i].x + '%';
      m.style.top = pts[i].y + 'px';
    });
    markersEl.querySelector('.marker.here')?.scrollIntoView({ block: 'center' });
  }

  if (flat) buildFlat();
  else {
    import('./map3d.js')
      .then((m) => {
        if (gone) return;
        view3d = m.createMap3D(viewEl, {
          // `art` picks the island decoration and picture; an unfinished exam station is drawn grey like a locked one.
          stations: list.map((s) => ({ id: s.id, color: s.color, art: s.art || s.id, status: statusOf(state, s) === 'soon' ? 'locked' : statusOf(state, s) })),
          current: here,
          islandImages: list.map((s) => islandImage(s.art || s.id)),
          characterModel: CHARACTERS[state.character].models[progressOf(state, world).stage - 1],
          heroEl: root.querySelector('#hero3d'),
          markers: markersEl,
          onSelect: openSheet,
        });
        viewEl.classList.add('three');
      })
      .catch((err) => {
        console.warn('3D map unavailable, using the flat map', err);
        if (!gone) buildFlat();
      });
  }

  return () => { gone = true; if (view3d) view3d.destroy(); };
}
