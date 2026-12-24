// Progress in localStorage, key "mixed.v1" only. "seen" = every question she ever answered (oldest first), so it does not come back.
import { IDS, MOCK_SIZE, SHEET_PARTS } from './engine/stations.js';

export const KEY = 'mixed.v1';
const SEEN_MAX = 1000; // more than all the questions of a station
const int = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;
export const emptyProgress = () => ({ v: 1, stations: {}, mock: { best: 0, stars: 0 }, lessons: {}, sheets: {}, seen: {} });

/** a clean progress object from whatever was stored (or a fresh one) */
export function normalize(raw) {
  const out = emptyProgress();
  let data;
  try { data = JSON.parse(raw); } catch { return out; }
  if (!data || typeof data !== 'object' || data.v !== 1) return out;
  for (const id of IDS) {
    const s = data.stations?.[id];
    if (s && int(s.stars, 0, 3) && int(s.bestPct, 0, 100)) out.stations[id] = { stars: s.stars, bestPct: s.bestPct, level: int(s.level, 1, 3) ? s.level : 1 };
    if (data.lessons?.[id] === true) out.lessons[id] = true;
    const sh = data.sheets?.[id];
    if (Array.isArray(sh)) out.sheets[id] = [...new Set(sh.filter((p) => int(p, 0, SHEET_PARTS - 1)))];
    const k = data.seen?.[id];
    if (Array.isArray(k)) out.seen[id] = [...new Set(k.filter((x) => typeof x === 'string' && x.length > 0 && x.length <= 20))].slice(-SEEN_MAX);
  }
  if (data.mock && int(data.mock.best, 0, MOCK_SIZE) && int(data.mock.stars, 0, 3)) out.mock = { best: data.mock.best, stars: data.mock.stars };
  return out;
}

export function createStore(storage) {
  let persistent = true;
  let memory = emptyProgress();
  const read = () => {
    if (!persistent) return memory;
    try { memory = normalize(storage.getItem(KEY)); } catch { persistent = false; }
    return memory;
  };
  const write = (data) => {
    memory = data;
    try { storage.setItem(KEY, JSON.stringify(data)); } catch { persistent = false; }
  };
  return {
    get persistent() { return persistent; },
    load: read,
    saveStation(id, stars, pct, level = null) {
      const d = read();
      const old = d.stations[id] || { stars: 0, bestPct: 0, level: 1 };
      d.stations[id] = { stars: Math.max(old.stars, stars), bestPct: Math.max(old.bestPct, Math.round(pct)), level: level || old.level };
      write(d);
      return d.stations[id];
    },
    levelOf: (id) => read().stations[id]?.level || 1,
    /** called after every answered question, so leaving in the middle of a round does not bring it back */
    markSeen(id, key) {
      const d = read();
      d.seen[id] = [...(d.seen[id] || []).filter((k) => k !== key), key].slice(-SEEN_MAX);
      write(d);
    },
    seenOf: (id) => read().seen[id] || [],
    saveMock(score, stars) {
      const d = read();
      d.mock = { best: Math.max(d.mock.best, score), stars: Math.max(d.mock.stars, stars) };
      write(d);
      return d.mock;
    },
    markSheet(id, part) {
      const d = read();
      d.sheets[id] = [...new Set([...(d.sheets[id] || []), part])];
      write(d);
    },
    sheetsOf: (id) => read().sheets[id] || [],
    markLesson(id) { const d = read(); d.lessons[id] = true; write(d); },
    lessonSeen: (id) => read().lessons[id] === true,
  };
}
