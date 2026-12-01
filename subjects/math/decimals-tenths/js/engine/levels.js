// Practice levels (QUIZ-004): 1..3 per station. A round of 8 (or 4) moves the level: 7-8 of 8 right on the first try = up, fewer than 5 of 8 = down.
export const MAX_LEVEL = 3;
export const RECENT_MAX = 16;

/** { level, change: 'up' | 'down' | 'same' } after a round. Ratios, so a round of 4 works the same way (4 of 4 = up, 2 of 4 = down). */
export function nextLevel(level, correct, total) {
  if (!total) return { level, change: 'same' };
  if (correct * 8 >= total * 7 && level < MAX_LEVEL) return { level: level + 1, change: 'up' };
  if (correct * 8 < total * 5 && level > 1) return { level: level - 1, change: 'down' };
  return { level, change: 'same' };
}

/** the message on the summary after a practice round */
export function levelMessage(before, after, correct, total) {
  if (after > before) return `כל הכבוד! עלית לרמה ${after}!`;
  if (after < before) return `חוזרים לרמה ${after} כדי להתאמן.`;
  if (before === MAX_LEVEL && correct * 8 >= total * 7) return 'את ברמה הכי גבוהה!';
  return `נשארים ברמה ${after} — עוד סבב ותעלי.`;
}

/** newest keys last, no repeats, at most RECENT_MAX */
export function pushRecent(recent, keys) {
  const out = (recent || []).filter((k) => !keys.includes(k)).concat(keys);
  return out.slice(-RECENT_MAX);
}
