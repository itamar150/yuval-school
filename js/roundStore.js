// A round in progress, kept on this device only (not part of the synced journey), so a child
// who stops half way continues from the same question. Everything read back is validated.
import { ROUND_SIZE } from './engine/generators.js';
import { SKILL_NAMES } from './data/stations.js';

const KEY = 'mathquest.round';
const MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;
const TYPES = ['number', 'vadd', 'sequence', 'digits', 'order', 'words'];
const STATUSES = ['todo', 'solved', 'helped', 'fixed', 'missed'];
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

function validQuestion(q, station) {
  if (!isObj(q) || q.station !== station || !TYPES.includes(q.type) || !SKILL_NAMES[q.skill]) return false;
  if (typeof q.prompt !== 'string' || typeof q.show !== 'string' || typeof q.solution !== 'string') return false;
  if (!Array.isArray(q.hints) || q.hints.length !== 3 || q.hints.some((h) => typeof h !== 'string')) return false;
  if (['words', 'digits', 'order'].includes(q.type) && !Array.isArray(q.tiles)) return false;
  if (q.type === 'sequence' && !(Array.isArray(q.answer) && q.answer.length === 3 && Array.isArray(q.data?.shown))) return false;
  if (q.type === 'vadd' && !Array.isArray(q.data?.addends)) return false;
  if ((q.type === 'number' || q.type === 'vadd') && !Number.isFinite(q.answer)) return false;
  return q.answer !== undefined;
}

export function isValidRound(r) {
  if (!isObj(r) || r.v !== 1 || !Number.isInteger(r.stationId) || r.stationId < 1 || r.stationId > 7) return false;
  if (!Array.isArray(r.questions) || r.questions.length !== ROUND_SIZE || !r.questions.every((q) => validQuestion(q, r.stationId))) return false;
  if (!Array.isArray(r.results) || r.results.length !== ROUND_SIZE || !r.results.every((x) => isObj(x) && STATUSES.includes(x.status))) return false;
  if (!Number.isInteger(r.idx) || r.idx < 0 || r.idx > ROUND_SIZE) return false;
  if (r.followUp !== null && !validQuestion(r.followUp, r.stationId)) return false;
  return Number.isFinite(r.savedAt) && Date.now() - r.savedAt < MAX_AGE_MS;
}

export function loadRound(stationId) {
  try {
    const r = JSON.parse(localStorage.getItem(KEY));
    return isValidRound(r) && (stationId === undefined || r.stationId === stationId) ? r : null;
  } catch { return null; }
}

// Only a round with at least one answered question is worth offering again.
export function resumableRound(stationId) {
  const r = loadRound(stationId);
  return r && (r.idx > 0 || r.followUp || r.results.some((x) => x.status !== 'todo')) ? r : null;
}

export function saveRound({ stationId, questions, results, idx, followUp }) {
  try { localStorage.setItem(KEY, JSON.stringify({ v: 1, stationId, questions, results, idx, followUp: followUp || null, savedAt: Date.now() })); } catch { /* the game works without it */ }
}

export function clearRound() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}
