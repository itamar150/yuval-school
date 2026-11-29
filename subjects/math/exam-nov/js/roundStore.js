// A round in progress, kept on this device only (not part of the synced journey), so a child
// who stops half way continues from the same question. Everything read back is validated.
import { ROUND_SIZE } from './engine/generators.js';
import './engine/exam/index.js'; // registers the exam skills and questions
import { SKILL_NAMES } from './data/stations.js';

const KEY = 'mathquest.round';
const MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;
const TYPES = ['number', 'vadd', 'sequence', 'digits', 'order', 'words', 'choice', 'multi', 'pair', 'steps', 'draw'];
const STATUSES = ['todo', 'solved', 'helped', 'fixed', 'missed'];
const MAX_EXAM_ROUND = 20;
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const isStation = (id) => Number.isInteger(id) && ((id >= 1 && id <= 7) || (id >= 101 && id <= 114));
const isLine = (l) => Array.isArray(l) && l.length === 4 && l.every(Number.isInteger);
const isPoint = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isInteger);
const GOALS = ['set', 'line', 'angle', 'angle2'];
const validOptions = (list) => Array.isArray(list) && list.length >= 2 && list.every((o) => isObj(o) && (typeof o.label === 'string' || typeof o.pic === 'string'));
const inRange = (i, list) => Number.isInteger(i) && i >= 0 && i < list.length;

function validQuestion(q, station) {
  if (!isObj(q) || q.station !== station || !TYPES.includes(q.type) || !SKILL_NAMES[q.skill]) return false;
  if (typeof q.prompt !== 'string' || typeof q.show !== 'string' || typeof q.solution !== 'string') return false;
  if (!Array.isArray(q.hints) || q.hints.length !== 3 || q.hints.some((h) => typeof h !== 'string')) return false;
  if (station >= 100 && (typeof q.key !== 'string' || ![1, 2, 3].includes(q.tier))) return false;
  if (['words', 'digits', 'order'].includes(q.type) && !Array.isArray(q.tiles)) return false;
  if (q.type === 'sequence' && !(Array.isArray(q.answer) && q.answer.length === 3 && Array.isArray(q.data?.shown))) return false;
  if (q.type === 'vadd' && !Array.isArray(q.data?.addends)) return false;
  if ((q.type === 'number' || q.type === 'vadd') && !Number.isFinite(q.answer)) return false;
  if (q.type === 'choice' && !(validOptions(q.options) && inRange(q.answer, q.options))) return false;
  if (q.type === 'multi' && !(validOptions(q.options) && Array.isArray(q.answer) && q.answer.length > 0 && q.answer.every((i) => inRange(i, q.options)))) return false;
  if (q.type === 'pair' && !(Array.isArray(q.answer) && q.answer.length === 2 && q.answer.every(Number.isFinite) && Array.isArray(q.labels) && q.labels.length === 2)) return false;
  if (q.type === 'draw') {
    const d = q.data;
    if (!isObj(d) || !isObj(d.grid) || !(d.grid.cols >= 1 && d.grid.cols <= 12 && d.grid.rows >= 1 && d.grid.rows <= 12)) return false;
    if (!isObj(d.goal) || !GOALS.includes(d.goal.kind) || !Array.isArray(d.fixed) || !Array.isArray(d.marks)) return false;
    if (d.shape !== null && !(Array.isArray(d.shape) && d.shape.every(isPoint))) return false;
    if (d.goal.kind === 'set' ? !(Array.isArray(d.goal.segs) && d.goal.segs.every(isLine)) : d.goal.kind === 'line' ? !(Array.isArray(d.goal.dir) && d.goal.dir.length === 2) : !isPoint(d.goal.vertex)) return false;
    if (!Array.isArray(q.answer) || !q.answer.every(isLine)) return false;
  }
  if (q.type === 'steps') {
    if (!Array.isArray(q.steps) || q.steps.length < 2 || !Array.isArray(q.answer) || q.answer.length !== q.steps.length) return false;
    if (!q.steps.every((s, i) => isObj(s) && typeof s.prompt === 'string' && (s.type === 'number' ? Number.isFinite(q.answer[i]) : s.type === 'choice' && validOptions(s.options) && inRange(q.answer[i], s.options)))) return false;
  }
  return q.answer !== undefined;
}

// The first world's rounds always have ROUND_SIZE questions; an exam round has as many as its station makes.
function validLength(r, n) {
  return r.stationId >= 100 ? Number.isInteger(n) && n >= 1 && n <= MAX_EXAM_ROUND : n === ROUND_SIZE;
}

export function isValidRound(r) {
  if (!isObj(r) || r.v !== 1 || !isStation(r.stationId)) return false;
  if (!Array.isArray(r.questions) || !validLength(r, r.questions.length) || !r.questions.every((q) => validQuestion(q, r.stationId))) return false;
  if (!Array.isArray(r.results) || r.results.length !== r.questions.length || !r.results.every((x) => isObj(x) && STATUSES.includes(x.status))) return false;
  if (!Number.isInteger(r.idx) || r.idx < 0 || r.idx > r.questions.length) return false;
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
