// Number <-> words for 0.1 .. 5.9 and the word tiles used to build a number in words.
import { N } from './text.js';

export const WH = { 1: 'שלם אחד', 2: 'שניים שלמים', 3: 'שלושה שלמים', 4: 'ארבעה שלמים', 5: 'חמישה שלמים' };
export const TE = {
  1: 'עשירית אחת', 2: 'שתי עשיריות', 3: 'שלוש עשיריות', 4: 'ארבע עשיריות', 5: 'חמש עשיריות',
  6: 'שש עשיריות', 7: 'שבע עשיריות', 8: 'שמונה עשיריות', 9: 'תשע עשיריות',
};
// number words for counting wholes (2..9), used for the wrong-count tile
const WHOLE_NUM = { 2: 'שניים', 3: 'שלושה', 4: 'ארבעה', 5: 'חמישה', 6: 'שישה', 7: 'שבעה', 8: 'שמונה', 9: 'תשעה' };

const split = (t) => ({ W: Math.floor(t / 10), d: t % 10 });

export function phrase(t) {
  const { W, d } = split(t);
  return (W > 0 ? WH[W] : '') + (W > 0 && d > 0 ? ' ו' : '') + (d > 0 ? TE[d] : '');
}
export const wordsOf = (t) => phrase(t).split(' ');

/** Next digit in 2..9 after `from` that is not in `avoid` (wraps around). */
function nextDigit(from, avoid) {
  let x = Math.max(2, from);
  for (let i = 0; i < 8; i += 1) {
    if (x > 9) x = 2;
    if (!avoid.includes(x)) return x;
    x += 1;
  }
  throw new Error('no digit');
}

/**
 * The two wrong tiles. They are counting mistakes only, never Hebrew grammar:
 * a = a whole-number word for the wrong count, b = a tenths-number word for the wrong count.
 * Both are written in the right grammatical form, and neither count is a digit of the number,
 * so no wrong tile is just the other gender of a right word.
 */
export function distractors(t) {
  const { W, d } = split(t);
  const x = nextDigit(W + 1, [W, d]);
  const y = nextDigit(d + 1, [W, d, x]);
  const a = WHOLE_NUM[x];
  const b = (W > 0 ? 'ו' : '') + TE[y].split(' ')[0];
  return { a, b, wholeCount: x, tenthCount: y };
}

/** Tiles for building the number in words: the correct words plus 2 wrong ones, shuffled. */
export function makeTiles(t, rng) {
  const correct = wordsOf(t);
  const { a, b } = distractors(t);
  const texts = rng.shuffle([...correct, a, b]);
  return { tiles: texts.map((text, i) => ({ id: i, text })), correct, distractors: { a, b } };
}

/** Checks the row (array of texts). Returns { ok: true } or { ok: false, reason, html }. */
/**
 * Every right reading that can be built from the tiles. Besides the teacher's order, "אחד שלם" (for 1 whole) and
 * "אחת עשירית" (for 0.1) are the same number in another word order - accepted, the quiz tests math, not wording.
 */
export function acceptedRows(t) {
  const { W, d } = split(t);
  const correct = wordsOf(t);
  const rows = [correct];
  if (W === 1) rows.push(['אחד', 'שלם', ...correct.slice(2)]);
  if (W === 0 && d === 1) rows.push(['אחת', 'עשירית']);
  return rows;
}

export function diagnoseWords(t, row) {
  const correct = wordsOf(t);
  if (acceptedRows(t).some((ok) => row.length === ok.length && row.every((x, i) => x === ok[i]))) return { ok: true };
  const { W, d } = split(t);
  const { a, b } = distractors(t);
  const fail = (reason, html) => ({ ok: false, reason, html });
  if (row.includes(a)) {
    return fail('whole-count', W === 0
      ? `משמאל לנקודה יש ${N('0')}, אז אין שלמים. מתחילים ישר מהעשיריות.`
      : `משמאל לנקודה יש ${N(String(W))}, ולכן אומרים ${WH[W]}.`);
  }
  if (row.includes(b)) {
    return fail('tenth-count', `מימין לנקודה יש ${N(String(d))}, ולכן אומרים ${TE[d]}.`);
  }
  return fail('order', "קודם אומרים את השלמים, ואחר כך 'ו' ואת העשיריות.");
}

/** True when the child wrote d.W instead of W.d (only when there is a whole part). */
export function isReversal(t, answerT) {
  const { W, d } = split(t);
  return W >= 1 && d >= 0 && answerT !== t && answerT === d * 10 + W;
}
