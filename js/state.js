// Game state, rules for progress and rewards, and saving.
// Saving goes through an adapter ({ load, save }); js/sync.js adds the cloud copy on top.
import { STATIONS, STAGES, PASS, BONUS, PERFECT, stationById } from './data/stations.js';
import { CHARACTERS, ITEMS } from './assets.js';

export const SAVE_VERSION = 1;
const SAVE_KEY = 'mathquest.save';
const RECENT_WINDOW = 8;

export function newState() {
  return { v: SAVE_VERSION, code: null, character: null, stations: {}, items: [], stage: 1, skills: {}, roundCount: 0, settings: {}, updatedAt: 0 };
}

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
  if (isObj(saved.stations)) {
    for (const s of STATIONS) {
      const rec = saved.stations[s.id];
      if (!isObj(rec) || !Number.isFinite(rec.best)) continue;
      state.stations[s.id] = { best: Math.min(1, Math.max(0, rec.best)), plays: count(rec.plays) };
      if (Number.isFinite(rec.last)) state.stations[s.id].last = rec.last;
    }
  }
  if (Array.isArray(saved.items)) state.items = [...new Set(saved.items.filter((id) => Object.hasOwn(ITEMS, id)))];
  if (isObj(saved.skills)) {
    for (const [skill, s] of Object.entries(saved.skills)) {
      if (!isObj(s)) continue;
      state.skills[skill] = {
        answered: count(s.answered), solved: count(s.solved), independent: count(s.independent), hints: count(s.hints),
        recent: Array.isArray(s.recent) ? s.recent.slice(-RECENT_WINDOW).map((x) => (x ? 1 : 0)) : [],
        rounds: count(s.rounds), lastRound: Number.isFinite(s.lastRound) ? s.lastRound : -1,
      };
    }
  }
  state.roundCount = count(saved.roundCount);
  if (isObj(saved.settings) && saved.settings.flatMap) state.settings.flatMap = true;
  const savedStage = [1, 2, 3].includes(saved.stage) ? saved.stage : 1;
  state.stage = Math.max(savedStage, stageFor(passedCount(state)));
  state.updatedAt = count(saved.updatedAt);
  grantEarned(state);
  return state;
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
  for (const s of STATIONS) {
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
  out.stage = Math.max(x.stage, y.stage, stageFor(passedCount(out)));
  out.updatedAt = Math.max(x.updatedAt, y.updatedAt);
  grantEarned(out);
  return out;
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
export const bestScore = (state, id) => state.stations[id]?.best ?? 0;
export const isPassed = (state, id) => bestScore(state, id) >= PASS;
export const isUnlocked = (state, id) => id === 1 || isPassed(state, id - 1);
export const passedCount = (state) => STATIONS.filter((s) => isPassed(state, s.id)).length;
export const starsFor = (score) => (score >= PERFECT ? 3 : score >= BONUS ? 2 : score >= PASS ? 1 : 0);
export const totalStars = (state) => STATIONS.reduce((sum, s) => sum + starsFor(bestScore(state, s.id)), 0);
// The station the character stands on: the first one not passed yet (or the last one).
export const currentStation = (state) => (STATIONS.find((s) => !isPassed(state, s.id)) || STATIONS[STATIONS.length - 1]).id;

function stageFor(passed) {
  return STAGES.filter((s) => passed >= s.need).pop().stage;
}

// Rewards follow from the best scores, so an old save or a merged one always holds
// everything its scores have earned.
function grantEarned(state) {
  for (const s of STATIONS) {
    const best = bestScore(state, s.id);
    for (const [need, id] of [[PASS, s.wear], [BONUS, s.bonus]]) if (best >= need && !state.items.includes(id)) state.items.push(id);
  }
}
export const sparkles = (state) => STATIONS.filter((s) => bestScore(state, s.id) >= PERFECT).map((s) => s.color);
export const isWearable = (id) => STATIONS.some((s) => s.wear === id);

// Apply a finished round. Nothing already earned is ever taken away.
export function applyRound(state, stationId, solved, total) {
  const station = stationById(stationId);
  const score = solved / total;
  const rec = state.stations[stationId] || (state.stations[stationId] = { best: 0, plays: 0 });
  const wasPassed = rec.best >= PASS;
  rec.plays += 1;
  rec.last = score;
  const hadSparkleBefore = rec.best >= PERFECT;
  rec.best = Math.max(rec.best, score);

  const newItems = [];
  const give = (id) => { if (!state.items.includes(id)) { state.items.push(id); newItems.push(id); } };
  if (score >= PASS) give(station.wear);
  if (score >= BONUS) give(station.bonus);

  const stageBefore = state.stage;
  state.stage = Math.max(state.stage, stageFor(passedCount(state)));
  return {
    score, stars: starsFor(score), passed: score >= PASS, newItems,
    newSparkle: !hadSparkleBefore && score >= PERFECT ? station.color : null,
    unlockedNext: !wasPassed && score >= PASS && stationId < STATIONS.length ? stationId + 1 : null,
    finishedAll: !wasPassed && passedCount(state) === STATIONS.length,
    evolvedTo: state.stage > stageBefore ? state.stage : null,
  };
}

// ---------- skills: success, hints, independence and mastery are tracked separately ----------
export function recordAnswer(state, skill, { solved, independent, hints }) {
  const s = state.skills[skill] || (state.skills[skill] = { answered: 0, solved: 0, independent: 0, hints: 0, recent: [], rounds: 0, lastRound: -1 });
  s.answered += 1;
  if (solved) s.solved += 1;
  if (independent) s.independent += 1;
  s.hints += hints;
  s.recent.push(independent ? 1 : 0);
  if (s.recent.length > RECENT_WINDOW) s.recent.shift();
  if (s.lastRound !== state.roundCount) { s.rounds += 1; s.lastRound = state.roundCount; }
}

// Mastery needs several independent answers, spread over more than one round.
export function skillSummary(state, skill) {
  const s = state.skills[skill];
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
