// The three stations: question pools by level, drawing without repeats, checking, hints and explanations. No DOM here.
import { mulberry32 } from './rng.js';
import { N, F, M, EX, f, m } from './text.js';
import { SHEET_TOMIXED, SHEET_TOFRAC, SHEET_PART } from './sheet.js';

export const STATIONS = [
  { id: 'tomixed', name: 'משבר גדול מ-1 למספר מעורב' },
  { id: 'tofrac', name: 'ממספר מעורב לשבר גדול מ-1' },
  { id: 'part', name: 'שבר כחלק מכמות' },
];
export const MOCK = { id: 'mock', name: 'בוחן ניסיון' };
export const IDS = STATIONS.map((s) => s.id);
export const ROUND_SIZE = 8;
export const MOCK_SIZE = 20;
export const SHEET_PARTS = 4;
export const PRAISE = ['נכון!', 'מצוין!', 'כל הכבוד!'];
export const starsFor = (correct, n) => (n === 0 ? 0 : correct === n ? 3 : correct * 5 >= n * 4 ? 2 : correct * 5 >= n * 3 ? 1 : 0);

const gcd = (a, b) => (b ? gcd(b, a % b) : a);
/** the name of one part, for the quantity questions (denominators 3..10) */
export const ONE = { 3: 'שליש', 4: 'רבע', 5: 'חמישית', 6: 'שישית', 7: 'שביעית', 8: 'שמינית', 9: 'תשיעית', 10: 'עשירית' };

// ---------------------------------------------------------------- items
export const mixedItem = (type, w, n, d) => ({
  type, w, n, d, a: w * d + n, key: type === 'tomixed' ? `${w * d + n}/${d}` : `${w} ${n}/${d}`,
  instruction: type === 'tomixed' ? 'הפכי את השבר למספר מעורב.' : 'הפכי את המספר המעורב לשבר.',
});
export const partItem = (n, d, q) => ({ type: 'part', n, d, q, k: q / d, key: `${n}/${d}:${q}`, instruction: 'מצאי את החלק מהכמות.' });

const SHEETS = {
  tomixed: SHEET_TOMIXED.map(([a, d]) => mixedItem('tomixed', Math.floor(a / d), a % d, d)),
  tofrac: SHEET_TOFRAC.map(([w, n, d]) => mixedItem('tofrac', w, n, d)),
  part: SHEET_PART.map(([n, d, q]) => partItem(n, d, q)),
};
export const sheetItems = (id) => SHEETS[id];
/** the worksheet is long, so it is played in 4 equal parts (0..3) */
export function sheetRound(id, part) {
  const all = SHEETS[id];
  const size = all.length / SHEET_PARTS;
  return all.slice(part * size, (part + 1) * size).map((it, i) => ({ ...it, no: part * size + i + 1 }));
}
/** the examples shown in the lessons are not asked again in the practice */
const LESSON_KEYS = { tomixed: ['11/4', '19/5', '14/3'], tofrac: ['2 3/4', '3 4/7', '5 1/3'], part: ['2/3:12', '3/5:30', '3/4:16'] };

/** level of a conversion: by the denominator and the size of the whole */
const mixedLevel = (w, d) => {
  if ((d <= 6 && w <= 4) || (d <= 10 && w <= 2)) return 1;
  return d <= 10 && w <= 6 ? 2 : 3;
};
/** level of a quantity question: easy denominators, then 7-10, then two-digit parts (75 : 3 = 25) */
const partLevel = (d, k) => (k > 10 ? 3 : d <= 6 ? 1 : 2);

const buildPool = (id) => {
  const out = { 1: [], 2: [], 3: [] };
  const skip = new Set([...SHEETS[id].map((i) => i.key), ...LESSON_KEYS[id]]);
  const add = (level, item) => { if (!skip.has(item.key)) out[level].push(item); };
  if (id === 'part') {
    for (let d = 3; d <= 10; d += 1) for (let n = 2; n < d; n += 1) {
      if (gcd(n, d) !== 1) continue;
      for (let k = 2; k * d <= 100; k += 1) add(partLevel(d, k), partItem(n, d, k * d));
    }
  } else {
    for (let d = 2; d <= 12; d += 1) for (let n = 1; n < d; n += 1) {
      if (gcd(n, d) !== 1) continue;
      for (let w = 1; w <= 9; w += 1) add(mixedLevel(w, d), mixedItem(id, w, n, d));
    }
  }
  return out;
};
export const POOLS = Object.fromEntries(IDS.map((id) => [id, buildPool(id)]));

/** how many questions of the station she has never answered */
export function freshLeft(id, seen) {
  const s = new Set(seen);
  return [1, 2, 3].reduce((sum, l) => sum + POOLS[id][l].filter((i) => !s.has(i.key)).length, 0);
}

/**
 * count different questions. Never-seen ones first: of this level, then of the other levels (the harder ones first).
 * Only when every question of the station was already answered do old ones return, the oldest first.
 */
export function draw(id, level, count, seen, rng) {
  const order = new Map(seen.map((k, i) => [k, i]));
  const out = [];
  const perDen = {};
  const take = (list, cap) => {
    for (const it of list) {
      if (out.length >= count) return;
      if (out.includes(it) || (perDen[it.d] || 0) >= cap) continue;
      out.push(it); perDen[it.d] = (perDen[it.d] || 0) + 1;
    }
  };
  for (const l of { 1: [1, 2, 3], 2: [2, 3, 1], 3: [3, 2, 1] }[level]) {
    const fresh = rng.shuffle(POOLS[id][l].filter((i) => !order.has(i.key)));
    take(fresh, 2); // variety: at most two with the same denominator...
    take(fresh, Infinity); // ...unless nothing else is left
  }
  if (out.length < count) take([1, 2, 3].flatMap((l) => POOLS[id][l]).filter((i) => order.has(i.key)).sort((a, b) => order.get(a.key) - order.get(b.key)), Infinity);
  return rng.shuffle(out);
}
export const practiceRound = (id, seed, { level = 1, seen = [] } = {}) => draw(id, level, ROUND_SIZE, seen, mulberry32(seed));

/** 20 questions: 7 + 7 + 6, from easy to hard inside every section, also without repeats */
export function mockRound(seed, seenOf = () => []) {
  const rng = mulberry32(seed);
  const plan = { tomixed: [2, 3, 2], tofrac: [2, 3, 2], part: [2, 2, 2] };
  return IDS.flatMap((id) => {
    const seen = seenOf(id).slice();
    return plan[id].flatMap((count, i) => {
      const got = draw(id, i + 1, count, seen, rng);
      for (const it of got) { const at = seen.indexOf(it.key); if (at >= 0) seen.splice(at, 1); seen.push(it.key); }
      return got;
    });
  });
}

// ---------------------------------------------------------------- answers: an array of digit strings, one per box
export const BOXES = {
  tomixed: [{ id: 'w', guide: 'כמה שלמים יש?' }, { id: 'n', guide: 'כמה חלקים נשארו? זה המונה.' }, { id: 'd', guide: 'מה המכנה?' }],
  tofrac: [{ id: 'n', guide: 'כמה חלקים יש בסך הכול? זה המונה.' }, { id: 'd', guide: 'מה המכנה?' }],
  part: [{ id: 'r', guide: '' }],
};
export const solution = (item) => (item.type === 'tomixed' ? [item.w, item.n, item.d] : item.type === 'tofrac' ? [item.a, item.d] : [item.k * item.n]).map(String);

export function evaluate(item, answer) {
  const right = solution(item);
  const v = (answer || []).map(Number);
  const marks = right.map((r, i) => String(v[i]) === r);
  if (marks.every(Boolean)) return { status: 'correct', marks };
  // the same number written with another denominator is also right
  if (item.type === 'tomixed' && v[2] > 0 && v[0] === item.w && v[1] * item.d === item.n * v[2]) return { status: 'correct', marks: [true, true, true] };
  if (item.type === 'tofrac' && v[1] > 0 && v[0] * item.d === item.a * v[1]) return { status: 'correct', marks: [true, true] };
  return { status: 'wrong', marks };
}

const partsTxt = (n) => (n === 1 ? 'חלק אחד' : `${N(n)} חלקים`);
const wholes = (n) => (n === 1 ? 'שלם אחד' : `${N(n)} שלמים`);
const inWholes = (w, d) => (w === 1 ? `בשלם אחד יש ${partsTxt(d)}.` : `ב-${N(w)} שלמים יש ${EX(d, '×', w, '=', d * w)} חלקים.`);

/** one hint for the first mistake; it points at the way and does not give the answer */
export function hint(item, answer) {
  const v = answer.map(Number);
  const { d, n, w, a } = item;
  if (item.type === 'tomixed') {
    if (v[0] === 0) return 'השבר גדול מ-1, אז יש בו לפחות שלם אחד.';
    if (v[0] > w) return `יותר מדי שלמים: ${EX(d, '×', v[0], '=', d * v[0])}, וזה יותר מ-${N(a)}.`;
    if (v[0] < w) return `${inWholes(v[0], d)} נשארו עוד ${N(a - d * v[0])}, וזה מספיק לעוד שלם.`;
    if (v[2] !== d) return `המכנה לא משתנה: כל שלם עדיין מחולק ל-${N(d)} חלקים.`;
    return `השלמים נכונים! ${inWholes(w, d)} כמה חלקים נשארו מתוך ${N(a)}?`;
  }
  if (item.type === 'tofrac') {
    if (v[1] !== d) return `המכנה לא משתנה: כל שלם מחולק ל-${N(d)} חלקים.`;
    if (v[0] === w * d) return `אלה רק החלקים של השלמים. צריך להוסיף גם את המונה, ${N(n)}.`;
    if (v[0] === w + n) return `לא מחברים שלמים עם חלקים. בכל שלם יש ${N(d)} חלקים.`;
    if (v[0] === w * n) return `כופלים את השלמים במכנה, לא במונה: ${EX(w, '×', d)}.`;
    return `קודם כופלים: ${EX(w, '×', d)}. אחר כך מוסיפים ${N(n)}.`;
  }
  const { q, k } = item;
  if (v[0] === k) return `${N(k)} זה רק ${ONE[d]}. צריך ${N(n)} חלקים כאלה.`;
  if (v[0] === q * n) return `כפלת ב-${N(n)}, אבל לא חילקת ל-${N(d)} חלקים.`;
  if (v[0] === q - k * n) return `זה מה שנשאר. צריך למצוא כמה הם ${N(n)} חלקים מתוך ${N(d)}.`;
  if (v[0] >= q) return `התשובה צריכה להיות קטנה מ-${N(q)}, כי לוקחים רק חלק מהכמות.`;
  return `קודם מוצאים ${ONE[d]}: ${EX(q, ':', d)}. אחר כך כופלים ב-${N(n)}.`;
}

/** the full way to the answer */
export function explain(item) {
  const { d, n, w, a } = item;
  if (item.type === 'tomixed') return `${EX(d, '×', w, '=', d * w)}, אז יש ${wholes(w)}. נשאר: ${EX(a, '−', d * w, '=', n)}. לכן ${EX(f(a, d), '=', m(w, n, d))}.`;
  if (item.type === 'tofrac') return `${EX(w, '×', d, '=', w * d)}, ומוסיפים ${N(n)}: ${EX(w * d, '+', n, '=', a)}. לכן ${EX(m(w, n, d), '=', f(a, d))}.`;
  return `${ONE[d]} מתוך ${N(item.q)}: ${EX(item.q, ':', d, '=', item.k)}. עכשיו ${N(n)} חלקים כאלה: ${EX(item.k, '×', n, '=', item.k * n)}.`;
}

export const describeItem = (item) => (item.type === 'tomixed' ? F(item.a, item.d) : item.type === 'tofrac' ? M(item.w, item.n, item.d) : `כמה זה ${F(item.n, item.d)} מתוך ${N(item.q)}?`);
export const describeAnswer = (item, v) => (item.type === 'tomixed' ? M(v[0], v[1], v[2]) : item.type === 'tofrac' ? F(v[0], v[1]) : N(v[0]));
export const describeCorrect = (item) => describeAnswer(item, solution(item));
