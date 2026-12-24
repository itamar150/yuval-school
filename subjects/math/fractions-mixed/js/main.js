// Routing (#/ , #/s/<station> , #/s/<station>/learn , #/play) and the life of a round.
import { createStore } from './store.js';
import { STATIONS, MOCK, MOCK_SIZE, SHEET_PARTS, practiceRound, sheetRound, mockRound, starsFor } from './engine/stations.js';
import { nextLevel, levelMessage } from './engine/levels.js';
import { homeScreen, introScreen, summaryScreen, mistakeRows, starsText } from './ui/screens.js';
import { runRound } from './ui/round.js';
import { runLesson } from './ui/lessons.js';
import { LESSONS } from './ui/lessonSteps.js';
import { closeModal } from './ui/modal.js';

const root = document.getElementById('app');
const blocked = { getItem() { throw new Error('no storage'); }, setItem() { throw new Error('no storage'); } };
let storage = blocked;
try { storage = window.localStorage || blocked; } catch { /* storage is blocked */ }
const store = createStore(storage);

let current = null; // { id, mode: 'practice' | 'sheet' | 'mock', part }
let active = null; // the running round
const home = () => { location.hash = '#/'; };
const seed = () => (Math.random() * 2 ** 31) >>> 0;

function confetti() {
  if (typeof window.confetti !== 'function' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  window.confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
}

function route() {
  active?.destroy();
  active = null;
  closeModal();
  const hash = location.hash || '#/';
  const [, id, learn] = /^#\/s\/([a-z]+)(\/learn)?$/.exec(hash) || [];
  const station = STATIONS.find((s) => s.id === id);
  if (id === MOCK.id && !learn) introScreen(root, store, id, { onMock: () => start({ id, mode: 'mock' }) });
  else if (station && learn) {
    runLesson(root, { title: station.name, steps: LESSONS[id](), markSeen: () => store.markLesson(id), onExit: () => location.replace(`#/s/${id}`) });
  } else if (station) {
    if (!store.lessonSeen(id)) { location.replace(`#/s/${id}/learn`); return; } // first visit: the lesson (replace, so "back" never loops)
    introScreen(root, store, id, {
      onSheet: (part) => start({ id, mode: 'sheet', part }),
      onPractice: () => start({ id, mode: 'practice' }),
      onHow: () => location.replace(`#/s/${id}/learn`),
    });
  } else if (hash === '#/play' && current) play();
  else {
    if (hash !== '#/') history.replaceState(null, '', `${location.pathname}${location.search}#/`);
    current = null;
    homeScreen(root, store);
  }
  window.scrollTo(0, 0);
}

function start(what) {
  current = what;
  if (location.hash === '#/play') route(); else location.hash = '#/play';
}

function play() {
  const { id, mode, part } = current;
  const level = mode === 'practice' ? store.levelOf(id) : null;
  const items = mode === 'sheet' ? sheetRound(id, part) : mode === 'mock' ? mockRound(seed(), store.seenOf) : practiceRound(id, seed(), { level, seen: store.seenOf(id) });
  active = runRound({
    items, mode, level, root,
    onAnswered: (item) => { if (mode !== 'sheet') store.markSeen(item.type, item.key); },
    onExit: home,
    onFinish: (results) => { active = null; finish(results, level); },
  });
}

function finish(results, level) {
  const { id, mode, part } = current;
  const total = results.length;
  if (mode === 'mock') {
    const correct = results.filter((r) => r.correct).length;
    const stars = starsFor(correct, total);
    const saved = store.saveMock(correct, stars);
    if (correct >= 16) confetti();
    summaryScreen(root, store, { title: MOCK.name, correct, total, stars, mock: true, best: `שיא: ${saved.best} מתוך ${MOCK_SIZE}`, mistakes: mistakeRows(results), againText: 'בוחן חדש', onAgain: () => start(current), onHome: home });
  } else {
    const correct = results.filter((r) => r.firstTry).length;
    const stars = starsFor(correct, total);
    const moved = mode === 'practice' ? nextLevel(level, correct, total) : null; // the worksheet never moves the level
    const saved = store.saveStation(id, stars, (correct * 100) / total, moved?.level);
    if (mode === 'sheet') store.markSheet(id, part);
    if (stars === 3 || moved?.change === 'up') confetti();
    const more = mode === 'sheet' && part + 1 < SHEET_PARTS;
    summaryScreen(root, store, {
      title: STATIONS.find((s) => s.id === id).name, correct, total, stars,
      best: `שיא: ${saved.stars ? starsText(saved.stars) : 'עוד אין כוכבים'} (${saved.bestPct}%)`,
      levelMsg: moved ? { text: levelMessage(level, moved.level, correct, total), change: moved.change } : null,
      againText: mode === 'practice' ? 'עוד סבב' : more ? 'להמשך הדף' : 'לתרגול',
      onAgain: () => start(mode === 'practice' ? current : more ? { id, mode, part: part + 1 } : { id, mode: 'practice' }),
      onHome: home,
    });
  }
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', route);
route();
