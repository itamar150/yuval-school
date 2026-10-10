import { STATIONS, PASS, stationById } from '../data/stations.js';
import { ROUND_SIZE } from '../engine/generators.js';
import { bestScore, isPassed, isUnlocked, starsFor, totalStars, currentStation } from '../state.js';
import { CHARACTERS, characterPic, characterImage, stationBackground, pic } from '../assets.js';
import { starsHtml, stageName } from './common.js';

const statusOf = (state, id) => (isPassed(state, id) ? 'done' : isUnlocked(state, id) ? 'open' : 'locked');

export function mapScreen(root, ctx) {
  const { state } = ctx;
  const here = currentStation(state);
  const flat = Boolean(state.settings.flatMap) || new URLSearchParams(location.search).has('flat');
  let view3d = null;
  let gone = false;

  root.innerHTML = `
    <main class="map-screen">
      <header class="topbar">
        <button class="avatar-btn" id="profile" aria-label="הדמות והפרסים שלי">
          ${characterPic(state.character, state.stage, 'avatar')}
          <span class="avatar-text"><b>${CHARACTERS[state.character].name}</b><small>${stageName(state.character, state.stage)}</small></span>
        </button>
        <div class="topbar-end">
          <span class="pill" aria-label="כוכבים">★ ${totalStars(state)} / ${STATIONS.length * 3}</span>
          <button class="btn small ghost" id="toggle-map">${flat ? 'מפה תלת־ממדית' : 'מפה פשוטה'}</button>
        </div>
      </header>
      <div class="map-view" id="map-view">
        <div class="markers" id="markers"></div>
        <button class="icon-btn map-nav prev" data-step="-1" aria-label="לתחנה הקודמת במפה">◀</button>
        <button class="icon-btn map-nav next" data-step="1" aria-label="לתחנה הבאה במפה">▶</button>
      </div>
      <div class="sheet-holder" id="sheet"></div>
    </main>`;

  const viewEl = root.querySelector('#map-view');
  const markersEl = root.querySelector('#markers');
  const sheetEl = root.querySelector('#sheet');

  markersEl.innerHTML = STATIONS.map((s) => {
    const status = statusOf(state, s.id);
    const stars = starsFor(bestScore(state, s.id));
    return `
      <button class="marker ${status}${s.id === here ? ' here' : ''}" data-id="${s.id}" style="--c:${s.color}"
        aria-label="תחנה ${s.id}: ${s.name}${status === 'locked' ? ' (נעולה)' : ''}">
        <span class="marker-thumb">${pic(stationBackground(s.id), '🏝️')}</span>
        <span class="marker-num">${status === 'locked' ? '🔒' : status === 'done' ? '✓' : s.id}</span>
        <span class="marker-label"><b>${s.id}. ${s.name}</b>${status === 'locked' ? '' : starsHtml(stars)}</span>
        ${s.id === here ? `<span class="marker-char">${characterPic(state.character, state.stage)}</span>` : ''}
      </button>`;
  }).join('');

  function openSheet(id) {
    const s = stationById(id);
    const status = statusOf(state, id);
    const best = bestScore(state, id);
    const need = Math.ceil(PASS * ROUND_SIZE);
    sheetEl.innerHTML = `
      <div class="sheet card" style="--c:${s.color}">
        <button class="icon-btn sheet-close" aria-label="סגירה">✕</button>
        <h2>${s.id}. ${s.name}</h2>
        <p class="topic">${s.topic}</p>
        ${status === 'locked'
          ? `<p>🔒 התחנה הזאת עדיין נעולה. היא תיפתח כשתפתרי נכון לפחות ${need} מתוך ${ROUND_SIZE} שאלות ב"${stationById(id - 1).name}".</p>
             <button class="btn primary" data-go="${id - 1}">אל ${stationById(id - 1).name}</button>`
          : `<p>${s.intro}</p>
             <p class="best">${starsHtml(starsFor(best))} ${state.stations[id] ? `השיא שלך: ${Math.round(best * ROUND_SIZE)} מתוך ${ROUND_SIZE}` : `${ROUND_SIZE} שאלות · בלי שעון`}</p>
             <button class="btn primary big" data-play="${id}">${state.stations[id] ? 'לשחק שוב' : 'מתחילים!'}</button>`}
      </div>`;
    sheetEl.querySelector('.btn').focus();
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
    const go = e.target.closest('[data-go]');
    if (go) openSheet(Number(go.dataset.go));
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
    const height = STATIONS.length * stepY + 90;
    const pts = STATIONS.map((s, i) => ({ x: i % 2 ? 68 : 32, y: height - 110 - i * stepY }));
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
          stations: STATIONS.map((s) => ({ id: s.id, color: s.color, status: statusOf(state, s.id) })),
          current: here,
          characterImage: characterImage(state.character, state.stage),
          characterModel: CHARACTERS[state.character].models[state.stage - 1],
          markers: markersEl,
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
