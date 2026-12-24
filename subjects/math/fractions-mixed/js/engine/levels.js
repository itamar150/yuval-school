// Practice levels 1..3 per station: 7-8 of 8 right on the first try = up, fewer than 5 of 8 = down.
export const MAX_LEVEL = 3;
export function nextLevel(level, correct, total) {
  if (!total) return { level, change: 'same' };
  if (correct * 8 >= total * 7 && level < MAX_LEVEL) return { level: level + 1, change: 'up' };
  if (correct * 8 < total * 5 && level > 1) return { level: level - 1, change: 'down' };
  return { level, change: 'same' };
}
export function levelMessage(before, after, correct, total) {
  if (after > before) return `כל הכבוד! עלית לרמה ${after}!`;
  if (after < before) return `חוזרים לרמה ${after} כדי להתאמן.`;
  if (before === MAX_LEVEL && correct * 8 >= total * 7) return 'את ברמה הכי גבוהה!';
  return before === MAX_LEVEL ? `נשארים ברמה ${after}. עוד סבב?` : `נשארים ברמה ${after} — עוד סבב ותעלי.`;
}
