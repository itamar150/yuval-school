// Game state, rules for progress and rewards, and saving.
// Saving goes through an adapter ({ load, save }); js/sync.js adds the cloud copy on top.
import { STATIONS, WORLDS, PASS, BONUS, PERFECT, stationById, worldOfStation } from './data/stations.js';
import { CHARACTERS, ITEMS } from './assets.js';
import { seenHash } from './seenHash.js';

export const SAVE_VERSION = 1;
const SAVE_KEY = 'mathquest.save';
const RECENT_WINDOW = 8;
export const SEEN_CAP = 600;
const MAX_SEEN_LENGTH = 12;

// The journey has two worlds. The first world's progress sits at the top level (as it always did);
// the exam world keeps the same fields inside `exam`, plus `seen`: short hashes (seenHash) of the keys of the
// exam questions she already got, so that they do not come back until the pool runs out.
const newProgress = () => ({ stations: {}, items: [], stage: 1, skills: {}, roundCount: 0 });
export function newState() {
  return { v: SAVE_VERSION, code: null, character: null, ...newProgress(), exam: { ...newProgress(), seen: [] }, settings: {}, updatedAt: 0 };
}

export const progressOf = (state, world = 'main') => (world === 'exam' ? state.exam : state);
// The exam world is the default; the first world is an explicit choice (settings.world = 'main').
export const currentWorld = (state) => (state.settings.world === 'main' ? 'main' : 'exam');

export const localAdapter = {
  load() {
    try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch { return null; }
  },
  save(state) {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); return true; } catch { return false; }
  },
};

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const count = (x) => (Number.isFinite(x) && x >= 0 ? Math.floor(x) : 0);

// Rebuild a saved game field by field, so a damaged or hand-edited save can never break the game.
export function sanitize(saved) {
  const state = newState();
  if (!isObj(saved) || saved.v !== SAVE_VERSION) return state;
  if (Object.hasOwn(CHARACTERS, saved.character)) state.character = saved.character;
  if (typeof saved.code === 'string' && /^\d{4}$/.test(saved.code)) state.code = saved.code;
  readProgress(saved, state, 'main');
  if (isObj(saved.exam)) {
    readProgress(saved.exam, state.exam, 'exam');
    if (Array.isArray(saved.exam.seen)) {
      state.exam.seen = [...new Set(saved.exam.seen.filter((k) => typeof k === 'string' && k.length <= MAX_SEEN_LENGTH))].slice(-SEEN_CAP);
    }
  }
  if (isObj(saved.settings) && saved.settings.flatMap) state.settings.flatMap = true;
  if (isObj(saved.settings) && (saved.settings.world === 'exam' || saved.settings.world === 'main')) state.settings.world = saved.settings.world;
  state.updatedAt = count(saved.updatedAt);
  grantEarned(state);
  return state;
}

// One world's progress, read field by field from a saved copy into `target`.
function readProgress(saved, target, world) {
  if (isObj(saved.stations)) {
    for (const s of WORLDS[world].stations) {
      const rec = saved.stations[s.id];
      if (!isObj(rec) || !Number.isFinite(rec.best)) continue;
      target.stations[s.id] = { best: Math.min(1, Math.max(0, rec.best)), plays: count(rec.plays) };
      if (Number.isFinite(rec.last)) target.stations[s.id].last = rec.last;
    }
  }
  if (Array.isArray(saved.items)) target.items = [...new Set(saved.items.filter((id) => Object.hasOwn(ITEMS, id)))];
  if (isObj(saved.skills)) {
    for (const [skill, s] of Object.entries(saved.skills)) {
      if (!isObj(s)) continue;
      target.skills[skill] = {
        answered: count(s.answered), solved: count(s.solved), independent: count(s.independent), hints: count(s.hints),
        recent: Array.isArray(s.recent) ? s.recent.slice(-RECENT_WINDOW).map((x) => (x ? 1 : 0)) : [],
        rounds: count(s.rounds), lastRound: Number.isFinite(s.lastRound) ? s.lastRound : -1,
      };
    }
  }
  target.roundCount = count(saved.roundCount);
  const savedStage = [1, 2, 3].includes(saved.stage) ? saved.stage : 1;
  target.stage = Math.max(savedStage, stageFor(passedIn(target, world), world));
}

// Combine two copies of the same journey (two devices). Progress only grows, so every field
// takes the larger value and nothing either copy earned is lost.
export function merge(a, b) {
  const x = sanitize(a);
  const y = sanitize(b);
  const newer = x.updatedAt >= y.updatedAt ? x : y;
  const out = newState();
  out.code = x.code || y.code;
  out.character = newer.character || x.character || y.character;
  out.settings = { ...newer.settings };
  mergeProgress(x, y, out, 'main');
  mergeProgress(x.exam, y.exam, out.exam, 'exam');
  out.exam.seen = [...new Set([...x.exam.seen, ...y.exam.seen])].slice(-SEEN_CAP);
  out.updatedAt = Math.max(x.updatedAt, y.updatedAt);
  grantEarned(out);
  return out;
}

function mergeProgress(x, y, out, world) {
  for (const s of WORLDS[world].stations) {
    const p = x.stations[s.id];
    const q = y.stations[s.id];
    if (p || q) out.stations[s.id] = { best: Math.max(p?.best ?? 0, q?.best ?? 0), plays: Math.max(p?.plays ?? 0, q?.plays ?? 0) };
  }
  out.items = [...new Set([...x.items, ...y.items])];
  for (const k of new Set([...Object.keys(x.skills), ...Object.keys(y.skills)])) {
    const p = x.skills[k];
    const q = y.skills[k];
    out.skills[k] = structuredClone(!q || (p && p.answered >= q.answered) ? p : q);
  }
  out.roundCount = Math.max(x.roundCount, y.roundCount);
  out.stage = Math.max(x.stage, y.stage, stageFor(passedIn(out, world), world));
}

export function createStore(adapter = localAdapter) {
  let saved = null;
  try { saved = adapter.load(); } catch { saved = null; }
  const state = sanitize(saved);
  const store = {
    state,
    onSave: null, // set by main.js to push the change to the cloud copy
    saveLocal() { return adapter.save(state); },
    save() {
      state.updatedAt = Date.now();
      const ok = adapter.save(state);
      if (store.onSave) store.onSave();
      return ok;
    },
    reset() { Object.assign(state, newState()); return store.save(); },
  };
  return store;
}

// ---------- progress ----------
// Station ids tell the world: 1-7 are the first world, 101-114 the exam world.
const recOf = (state, id) => progressOf(state, worldOfStation(id)).stations[id];
export const bestScore = (state, id) => recOf(state, id)?.best ?? 0;
export const isPassed = (state, id) => bestScore(state, id) >= PASS;
// In the exam world every station is open from the start.
export const isUnlocked = (state, id) => worldOfStation(id) === 'exam' || id === 1 || isPassed(state, id - 1);
const passedIn = (prog, world) => WORLDS[world].stations.filter((s) => (prog.stations[s.id]?.best ?? 0) >= PASS).length;
export const passedCount = (state, world = 'main') => passedIn(progressOf(state, world), world);
export const starsFor = (score) => (score >= PERFECT ? 3 : score >= BONUS ? 2 : score >= PASS ? 1 : 0);
export const totalStars = (state, world = 'main') => WORLDS[world].stations.reduce((sum, s) => sum + starsFor(bestScore(state, s.id)), 0);
// The station the character stands on. First world: the first one not passed yet (or the last one).
// Exam world: the recommended one, the first playable station not passed yet.
export function currentStation(state, world = 'main', isPlayable = () => true) {
  const list = WORLDS[world].stations.filter((s) => isPlayable(s.id));
  return (list.find((s) => !isPassed(state, s.id)) || list[list.length - 1] || WORLDS[world].stations[0]).id;
}

function stageFor(passed, world = 'main') {
  return WORLDS[world].stages.filter((s) => passed >= s.need).pop().stage;
}

// Rewards follow from the best scores, so an old save or a merged one always holds
// everything its scores have earned.
function grantEarned(state) {
  for (const world of Object.keys(WORLDS)) {
    const prog = progressOf(state, world);
    for (const s of WORLDS[world].stations) {
      const best = prog.stations[s.id]?.best ?? 0;
      for (const [need, id] of [[PASS, s.wear], [BONUS, s.bonus]]) if (id && best >= need && !prog.items.includes(id)) prog.items.push(id);
    }
  }
}
export const sparkles = (state, world = 'main') => WORLDS[world].stations.filter((s) => bestScore(state, s.id) >= PERFECT).map((s) => s.color);
export const isWearable = (id) => STATIONS.some((s) => s.wear === id);

// Apply a finished round. Nothing already earned is ever taken away.
export function applyRound(state, stationId, solved, total) {
  const station = stationById(stationId);
  const world = worldOfStation(stationId);
  const prog = progressOf(state, world);
  const score = solved / total;
  const rec = prog.stations[stationId] || (prog.stations[stationId] = { best: 0, plays: 0 });
  const wasPassed = rec.best >= PASS;
  rec.plays += 1;
  rec.last = score;
  const hadSparkleBefore = rec.best >= PERFECT;
  rec.best = Math.max(rec.best, score);

  const newItems = [];
  const give = (id) => { if (!prog.items.includes(id)) { prog.items.push(id); newItems.push(id); } };
  if (score >= PASS) give(station.wear);
  if (score >= BONUS && station.bonus) give(station.bonus);

  const stageBefore = prog.stage;
  prog.stage = Math.max(prog.stage, stageFor(passedIn(prog, world), world));
  return {
    score, stars: starsFor(score), passed: score >= PASS, newItems,
    newSparkle: !hadSparkleBefore && score >= PERFECT ? station.color : null,
    unlockedNext: world === 'main' && !wasPassed && score >= PASS && stationId < STATIONS.length ? stationId + 1 : null,
    finishedAll: !wasPassed && passedIn(prog, world) === WORLDS[world].stations.length,
    evolvedTo: prog.stage > stageBefore ? prog.stage : null,
  };
}

// The newest keys go last; a key that comes back moves to the end, so the front is the least recently seen.
export function recordSeen(state, keys) {
  const fresh = [...new Set(keys.filter((k) => typeof k === 'string').map(seenHash))];
  state.exam.seen = state.exam.seen.filter((k) => !fresh.includes(k)).concat(fresh).slice(-SEEN_CAP);
}

// ---------- skills: success, hints, independence and mastery are tracked separately ----------
export function recordAnswer(state, skill, { solved, independent, hints }, world = 'main') {
  const prog = progressOf(state, world);
  const s = prog.skills[skill] || (prog.skills[skill] = { answered: 0, solved: 0, independent: 0, hints: 0, recent: [], rounds: 0, lastRound: -1 });
  s.answered += 1;
  if (solved) s.solved += 1;
  if (independent) s.independent += 1;
  s.hints += hints;
  s.recent.push(independent ? 1 : 0);
  if (s.recent.length > RECENT_WINDOW) s.recent.shift();
  if (s.lastRound !== prog.roundCount) { s.rounds += 1; s.lastRound = prog.roundCount; }
}

// Mastery needs several independent answers, spread over more than one round.
export function skillSummary(state, skill, world = 'main') {
  const s = progressOf(state, world).skills[skill];
  if (!s || !s.answered) return { answered: 0, success: 0, independence: 0, hints: 0, level: 'new' };
  const recentRate = s.recent.reduce((a, b) => a + b, 0) / s.recent.length;
  const mastered = s.recent.length >= 5 && recentRate >= 0.8 && s.rounds >= 2;
  return {
    answered: s.answered,
    success: s.solved / s.answered,
    independence: s.independent / s.answered,
    hints: s.hints,
    level: mastered ? 'mastered' : 'practicing',
  };
}
