// Routing (#/ , #/s/<station> , #/play) and the round lifecycle.
import { createStore } from './store.js';
import { STATIONS, MOCK, practiceRound, worksheetRound, mockRound, starsFor } from './engine/stations.js';
import { homeScreen, introScreen, summaryScreen, mistakeRows } from './ui/screens.js';
import { runRound } from './ui/round.js';
import { runLesson, LESSONS, hasLesson } from './ui/lessons.js';
import { closeModal } from './ui/modal.js';
import { nextLevel, levelMessage } from './engine/levels.js';

const root = document.getElementById('app');
let storage = null;
try { storage = window.localStorage; } catch { storage = null; }
const store = createStore(storage || { getItem() { throw new Error('no storage'); }, setItem() { throw new Error('no storage'); } });

let current = null; // { id: station id or 'mock', mode: 'sheet' | 'practice' | 'mock' }
let active = null; // running round
let seedCounter = 0;
let focusTitle = false; // set when leaving a lesson: the station title gets the focus

const seedFrom = () => {
  const q = new URLSearchParams(location.search).get('seed');
  if (q !== null && /^\d+$/.test(q)) return Number(q) + seedCounter++;
  return (Math.random() * 2 ** 31) >>> 0;
};
const stationIds = new Set([...STATIONS.map((s) => s.id), MOCK.id]);

function confetti() {
  if (typeof window.confetti !== 'function') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  window.confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
}

function teardown() {
  active?.destroy();
  active = null;
  closeModal();
}

function route() {
  teardown();
  const hash = location.hash || '#/';
  let m;
  if ((m = /^#\/s\/([a-z]+)$/.exec(hash)) && stationIds.has(m[1])) {
    const id = m[1];
    // first visit to a station that has a lesson: show it (replace, so "back" never loops)
    if (hasLesson(id) && !store.lessonSeen(id)) { location.replace(`#/s/${id}/learn`); return; }
    introScreen(root, store, id, {
      onSheet: () => start(id, 'sheet'),
      onPractice: () => start(id, 'practice'),
      onMock: () => start('mock', 'mock'),
      onHow: hasLesson(id) ? () => location.replace(`#/s/${id}/learn`) : null,
    });
    if (focusTitle) { focusTitle = false; const t = document.getElementById('station-title'); t?.setAttribute('tabindex', '-1'); t?.focus({ preventScroll: true }); }
  } else if ((m = /^#\/s\/([a-z]+)\/learn$/.exec(hash)) && hasLesson(m[1])) {
    const id = m[1];
    runLesson(root, {
      title: STATIONS.find((s) => s.id === id).name,
      steps: LESSONS[id](),
      markSeen: () => store.markLesson(id),
      onExit: () => { focusTitle = true; location.replace(`#/s/${id}`); },
    });
  } else if (hash === '#/play' && current) {
    play();
  } else {
    if (hash !== '#/') { history.replaceState(null, '', location.pathname + location.search + '#/'); }
    current = null;
    homeScreen(root, store);
  }
  window.scrollTo(0, 0);
}

function start(id, mode) {
  current = { id, mode };
  if (location.hash === '#/play') route(); else location.hash = '#/play';
}

function play() {
  const { id, mode } = current;
  const level = mode === 'practice' ? store.levelOf(id) : null;
  current.level = level; // the level this round was played at (the saved one may move after it)
  const items = mode === 'sheet' ? worksheetRound(id) : mode === 'mock' ? mockRound(seedFrom()) : practiceRound(id, seedFrom(), { level, recent: store.recentOf(id) });
  active = runRound({
    items,
    mode: mode === 'mock' ? 'mock' : 'practice',
    level,
    root,
    onExit: () => { location.hash = '#/'; },
    onFinish: (results) => { active = null; finish(results); },
  });
}

function finish(results) {
  const { id, mode } = current;
  if (mode === 'mock') {
    const regular = results.filter((r) => !r.item.bonus);
    const bonus = results.find((r) => r.item.bonus);
    const score = regular.filter((r) => r.correct).length;
    const stars = starsFor(score, 20);
    const saved = store.saveMock(score, stars);
    if (score >= 16) confetti();
    summaryScreen(root, store, {
      title: MOCK.name, correct: score, total: 20, stars, bonus: Boolean(bonus?.correct), mock: true,
      best: `שיא: ${saved.best} מתוך 20`,
      mistakes: mistakeRows(results),
      onAgain: () => start('mock', 'mock'),
      onHome: () => { location.hash = '#/'; },
    });
    return;
  }
  const station = STATIONS.find((s) => s.id === id);
  const correct = results.filter((r) => r.firstTry).length;
  const total = results.length;
  const stars = starsFor(correct, total);
  // practice moves the level (7-8 of 8 up, fewer than 5 down); the worksheet never does
  const practice = mode === 'practice';
  const before = current.level || 1;
  const moved = practice ? nextLevel(before, correct, total) : { level: before, change: 'same' };
  const saved = store.saveStation(id, stars, (correct * 100) / total, practice ? { level: moved.level, keys: results.map((r) => r.item.key) } : null);
  if (stars === 3 || moved.change === 'up') confetti();
  summaryScreen(root, store, {
    title: station.name, correct, total, stars, mistakes: [],
    levelMsg: practice ? { text: levelMessage(before, moved.level, correct, total), change: moved.change } : null,
    best: `שיא: ${saved.stars ? '★'.repeat(saved.stars) : 'עוד אין כוכבים'} (${saved.bestPct}%)`,
    onAgain: () => start(id, 'practice'),
    onHome: () => { location.hash = '#/'; },
  });
}

window.addEventListener('hashchange', route);
route();
