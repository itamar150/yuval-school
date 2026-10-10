// Game state, rules for progress and rewards, and saving.
// Saving goes through an adapter ({ load, save }) so a cloud-sync adapter can replace
// localStorage later without touching the rest of the game.
import { STATIONS, STAGES, PASS, BONUS, PERFECT, stationById } from './data/stations.js';

export const SAVE_VERSION = 1;
const SAVE_KEY = 'mathquest.save';
const RECENT_WINDOW = 8;

export function newState() {
  return { v: SAVE_VERSION, character: null, stations: {}, items: [], stage: 1, skills: {}, roundCount: 0, settings: {}, updatedAt: 0 };
}

export const localAdapter = {
  load() {
    try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch { return null; }
  },
  save(state) {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); return true; } catch { return false; }
  },
};

export function createStore(adapter = localAdapter) {
  const saved = adapter.load();
  const state = saved && saved.v === SAVE_VERSION ? { ...newState(), ...saved } : newState();
  return {
    state,
    save() { state.updatedAt = Date.now(); return adapter.save(state); },
    reset() { Object.assign(state, newState()); return this.save(); },
  };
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

// Apply a finished round. Nothing already earned is ever taken away.
export function applyRound(state, stationId, solved, total) {
  const station = stationById(stationId);
  const score = solved / total;
  const rec = state.stations[stationId] || (state.stations[stationId] = { best: 0, plays: 0 });
  const wasPassed = rec.best >= PASS;
  rec.plays += 1;
  rec.last = score;
  rec.best = Math.max(rec.best, score);

  const newItems = [];
  const give = (id) => { if (!state.items.includes(id)) { state.items.push(id); newItems.push(id); } };
  if (score >= BONUS) give(station.bonus);
  if (score >= PERFECT) give(station.special);

  const stageBefore = state.stage;
  state.stage = Math.max(state.stage, stageFor(passedCount(state)));
  return {
    score, stars: starsFor(score), passed: score >= PASS, newItems,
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
