// Number <-> words for 0.1 .. 5.9 and the word tiles used to build a number in words.
import { N } from './text.js';

export const WH = { 1: 'שלם אחד', 2: 'שניים שלמים', 3: 'שלושה שלמים', 4: 'ארבעה שלמים', 5: 'חמישה שלמים' };
export const TE = {
  1: 'עשירית אחת', 2: 'שתי עשיריות', 3: 'שלוש עשיריות', 4: 'ארבע עשיריות', 5: 'חמש עשיריות',
  6: 'שש עשיריות', 7: 'שבע עשיריות', 8: 'שמונה עשיריות', 9: 'תשע עשיריות',
};
// the tenths number word, written in the masculine (wrong) form
const MASC = { 1: 'אחד', 2: 'שניים', 3: 'שלושה', 4: 'ארבעה', 5: 'חמישה', 6: 'שישה', 7: 'שבעה', 9: 'תשעה' };
// the whole number word, written in the feminine (wrong) form
const FEM_WHOLE = { 1: 'אחת', 2: 'שתיים', 3: 'שלוש', 4: 'ארבע', 5: 'חמש' };

const split = (t) => ({ W: Math.floor(t / 10), d: t % 10 });

export function phrase(t) {
  const { W, d } = split(t);
  return (W > 0 ? WH[W] : '') + (W > 0 && d > 0 ? ' ו' : '') + (d > 0 ? TE[d] : '');
}
export const wordsOf = (t) => phrase(t).split(' ');

/** index of the number word of the whole part / of the tenths part inside wordsOf(t) */
function positions(t) {
  const { W, d } = split(t);
  const wholeIdx = W === 0 ? -1 : W === 1 ? 1 : 0;
  const wholeLen = W > 0 ? 2 : 0;
  const tenthIdx = d === 0 ? -1 : d === 1 ? wholeLen + 1 : wholeLen;
  return { wholeIdx, tenthIdx, lastIdx: wholeLen + (d === 0 ? 0 : 2) - 1 };
}

/** The two wrong tiles: a = wrong gender / form of the tenths, b = wrong form of the whole (or "אפס"). */
export function distractors(t) {
  const { W, d } = split(t);
  const words = wordsOf(t);
  const pos = positions(t);
  let a;
  if (d === 0) a = W === 1 ? 'שלמים' : 'שלם';
  else if (d === 8) a = 'עשירית';
  else a = (words[pos.tenthIdx].startsWith('ו') && d !== 1 ? 'ו' : '') + MASC[d];
  const b = W >= 1 ? FEM_WHOLE[W] : 'אפס';
  return { a, b };
}

/** Tiles for building the number in words: the correct words plus 2 wrong ones, shuffled. */
export function makeTiles(t, rng) {
  const correct = wordsOf(t);
  const { a, b } = distractors(t);
  const texts = rng.shuffle([...correct, a, b]);
  return { tiles: texts.map((text, i) => ({ id: i, text })), correct, distractors: { a, b } };
}

const count = (arr, x) => arr.filter((y) => y === x).length;

/** Checks the row (array of texts). Returns { ok: true } or { ok: false, reason, html }. */
export function diagnoseWords(t, row) {
  const correct = wordsOf(t);
  if (row.length === correct.length && row.every((x, i) => x === correct[i])) return { ok: true };
  const { W, d } = split(t);
  const { a, b } = distractors(t);
  const pos = positions(t);
  // a distractor is "used" if the row has more copies of its text than the correct row, or it sits in the slot it replaces
  const used = (text, idx) => count(row, text) > count(correct, text) || (idx >= 0 && row[idx] === text && correct[idx] !== text);
  const fail = (reason, html) => ({ ok: false, reason, html });
  if (W === 0 && row.includes('אפס')) {
    return fail('zero', `כשאין שלמים לא אומרים 'אפס שלמים'. למשל ${N('0.3')} קוראים: שלוש עשיריות.`);
  }
  if (d > 0 && d !== 8 && used(a, pos.tenthIdx)) {
    return fail('masc', `עשירית היא מילה בלשון נקבה, ולכן אומרים ${TE[d]}.`);
  }
  if (W >= 1 && used(b, pos.wholeIdx)) {
    return fail('fem-whole', `שלם הוא מילה בלשון זכר, ולכן אומרים ${WH[W]}.`);
  }
  if (d === 8 && used(a, pos.lastIdx)) {
    return fail('singular', 'כשיש יותר מעשירית אחת אומרים עשיריות: שתי עשיריות, שלוש עשיריות…');
  }
  if (d === 0 && used(a, pos.lastIdx)) {
    return fail('whole-plural', W === 1
      ? 'כשיש שלם אחד אומרים "שלם אחד", לא "שלמים".'
      : `כשיש יותר משלם אחד אומרים "שלמים": ${WH[W]}.`);
  }
  return fail('order', "קודם אומרים את השלמים, ואחר כך 'ו' ואת העשיריות.");
}

/** True when the child wrote d.W instead of W.d (only when there is a whole part). */
export function isReversal(t, answerT) {
  const { W, d } = split(t);
  return W >= 1 && d >= 0 && answerT !== t && answerT === d * 10 + W;
}
