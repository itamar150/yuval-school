import { createStore } from './state.js';
import { createSync } from './sync.js';
import { CHARACTERS } from './assets.js';
import { modal } from './ui/common.js';
import { startScreen } from './ui/start.js';
import { mapScreen } from './ui/map.js';
import { missionScreen } from './ui/mission.js';
import { summaryScreen } from './ui/summary.js';
import { profileScreen } from './ui/profile.js';

const BREAK_REMINDER_MS = 30 * 60 * 1000;
const screens = { start: startScreen, map: mapScreen, mission: missionScreen, summary: summaryScreen, profile: profileScreen };
const store = createStore();
const app = document.getElementById('app');
let cleanup = null;

const sync = createSync(store, {
  // Progress arrived from another device: redraw screens that show progress.
  onRemoteChange() { if (['map', 'profile', 'start'].includes(app.dataset.screen)) ctx.go(app.dataset.screen); },
  onStatus(s) { document.querySelectorAll('[data-sync-status]').forEach((el) => { el.dataset.syncStatus = s; }); },
});
store.onSave = () => sync.schedule();

const ctx = {
  store,
  sync,
  state: store.state,
  session: { tagCounts: {}, breakDue: false },
  go(name, params = {}) {
    if (cleanup) cleanup();
    applyTheme();
    app.dataset.screen = name;
    app.innerHTML = '';
    window.scrollTo(0, 0);
    cleanup = screens[name](app, ctx, params) || null;
    if (ctx.session.breakDue && name === 'map') offerBreak();
  },
};

function applyTheme() {
  const c = CHARACTERS[store.state.character];
  if (!c) return;
  const s = document.documentElement.style;
  s.setProperty('--char', c.theme.main);
  s.setProperty('--char-soft', c.theme.soft);
  s.setProperty('--char-deep', c.theme.deep);
}

// A missing picture is replaced by its emoji, so the game works before the final art arrives.
document.addEventListener('error', (e) => {
  const img = e.target;
  if (!(img instanceof HTMLImageElement) || !img.dataset.fallback) return;
  const span = document.createElement('span');
  span.className = img.className + ' pic-fallback';
  span.textContent = img.dataset.fallback;
  span.style.cssText = img.style.cssText;
  img.replaceWith(span);
}, true);

// No timers on tasks. Only a gentle reminder after a long session, shown between stations.
setTimeout(() => { ctx.session.breakDue = true; }, BREAK_REMINDER_MS);
async function offerBreak() {
  ctx.session.breakDue = false;
  setTimeout(() => { ctx.session.breakDue = true; }, BREAK_REMINDER_MS);
  const keepPlaying = await modal({
    title: 'שיחקת כבר חצי שעה!',
    html: '<p>כל ההתקדמות שלך שמורה. אפשר להמשיך עכשיו, או לנוח ולחזור אחר כך.</p>',
    yes: 'להמשיך לשחק', no: 'לסיים להיום',
  });
  if (!keepPlaying) ctx.go('start', { goodbye: true });
}

window.__mq = { ctx };
ctx.go(store.state.character ? 'map' : 'start');
sync.run();
window.addEventListener('online', () => sync.run());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync.run(); });
