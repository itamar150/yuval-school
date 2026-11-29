// Progress in localStorage, key "tenths.v1" only. Never touches any other key.
export const KEY = 'tenths.v1';
const IDS = ['words', 'pictures', 'line', 'fractions', 'compare', 'between', 'problems'];

export const emptyProgress = () => ({ v: 1, stations: {}, mock: { best: 0, stars: 0 }, lessons: {} });
const int = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;

/** Returns a clean progress object from whatever was stored (or a fresh one). */
export function normalize(raw) {
  let data;
  try { data = JSON.parse(raw); } catch { return emptyProgress(); }
  if (!data || typeof data !== 'object' || data.v !== 1) return emptyProgress();
  const out = emptyProgress();
  for (const id of IDS) {
    const s = data.stations?.[id];
    if (s && int(s.stars, 0, 3) && int(s.bestPct, 0, 100)) out.stations[id] = { stars: s.stars, bestPct: s.bestPct };
  }
  const m = data.mock;
  if (m && int(m.best, 0, 20) && int(m.stars, 0, 3)) out.mock = { best: m.best, stars: m.stars };
  const l = data.lessons;
  if (l && typeof l === 'object' && !Array.isArray(l)) for (const id of IDS) if (l[id] === true) out.lessons[id] = true;
  return out;
}

export function createStore(storage) {
  let persistent = true;
  let memory = null;
  const read = () => {
    try {
      const raw = storage.getItem(KEY);
      return raw === null || raw === undefined ? emptyProgress() : normalize(raw);
    } catch { persistent = false; return memory || emptyProgress(); }
  };
  const write = (data) => {
    memory = data;
    try { storage.setItem(KEY, JSON.stringify(data)); } catch { persistent = false; }
  };
  const store = {
    get persistent() { return persistent; },
    load() { const d = read(); memory = d; return d; },
    /** Called once at the end of a station round: keeps the best of old and new. */
    saveStation(id, stars, pct) {
      const d = read();
      const old = d.stations[id] || { stars: 0, bestPct: 0 };
      d.stations[id] = { stars: Math.max(old.stars, stars), bestPct: Math.max(old.bestPct, Math.round(pct)) };
      write(d);
      return d.stations[id];
    },
    saveMock(score, stars) {
      const d = read();
      d.mock = { best: Math.max(d.mock.best, score), stars: Math.max(d.mock.stars, stars) };
      write(d);
      return d.mock;
    },
    /** "the child has seen the lesson of this station" - a flag only, never touches stars or progress */
    markLesson(id) {
      if (!IDS.includes(id)) return;
      const d = read();
      d.lessons[id] = true;
      write(d);
    },
    lessonSeen(id) { return read().lessons[id] === true; },
  };
  return store;
}
