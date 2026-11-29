// Small helpers shared by the exam topics, so each topic file stays short.
import { fmt } from '../hebrewNumbers.js';
import { shuffle } from '../generators.js';
export { ri, pick, sample, shuffle, distinct, makeRng } from '../generators.js';
export { PLACE_NAMES, PLACE_OF } from '../visuals.js';
export { fmt };

// A number or an expression that must keep its left-to-right order inside Hebrew text.
export function ltr(text) { return `<span class="num" dir="ltr">${text}</span>`; }
// A worked example for hint 3 that is not the question itself: examples are [{ of: [numbers that define it], text }];
// the first one sharing none of the numbers in `avoid` (the question's own numbers and answer) is used.
export function exampleFor(examples, avoid) {
  return (examples.find((e) => !e.of.some((n) => avoid.includes(n))) || examples[examples.length - 1]).text;
}
export function num(n) { return ltr(fmt(n)); }

// THE DIVISION RULE of the exam world (the teacher: no long division, only splitting, 96 : 4 = 80 : 4 + 16 : 4).
// One rule for every division a child must do or read anywhere: asked, needed on the way back from an unknown,
// or written in a hint or a solution. `n : d` is allowed when
//   - d is 2-9 and n is at most 99 (tier 1), 999 (tier 2) or 9,999 (tier 3), with no remainder; a remainder only when
//     `remainder` is set and n is at most 99 (tier 2) or 999 (tier 3);
//   - d is 10 or a single digit followed by zeros (100, 200 ... 1,000 ...): place value, exact;
//   - d is 11 or 12: only inside the times table, n at most 144, exact;
//   - anything else (whole tens such as 40, every other two-digit divisor) is out.
// `round` (number line only): a dividend whose zeros are only a place value (4,000 : 4 is "4 thousands : 4") counts
// as the number without those zeros.
export const DIVIDEND_LIMIT = { 1: 99, 2: 999, 3: 9999 };
const REMAINDER_LIMIT = { 1: 0, 2: 99, 3: 999 };
export function divisionAllowed(n, d, tier, { remainder = false, round = false } = {}) {
  if (!Number.isInteger(n) || !Number.isInteger(d) || n < 0 || d < 2) return false;
  const exact = n % d === 0;
  if (d <= 9) {
    if (!exact) return remainder && n <= REMAINDER_LIMIT[tier];
    if (n <= DIVIDEND_LIMIT[tier]) return true;
    return round && Number(String(n).replace(/0+$/, '')) <= DIVIDEND_LIMIT[tier];
  }
  if (!exact) return false;
  if (d === 10 || /^[1-9]0{2,}$/.test(String(d))) return true;
  return d <= 12 && n <= 144;
}

// The right option among the wrong ones, in random order. Each option: { label?, pic?, tag? }.
// Returns { options, answer } where answer is the index of the right one.
export function withOptions(rng, right, wrongs) {
  const list = shuffle(rng, [{ ...right, right: true }, ...wrongs]);
  return { options: list.map(({ right: _r, ...o }) => o), answer: list.findIndex((o) => o.right) };
}
