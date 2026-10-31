// Small helpers shared by the exam topics, so each topic file stays short.
import { fmt } from '../hebrewNumbers.js';
import { shuffle } from '../generators.js';
export { ri, pick, sample, shuffle, distinct, makeRng } from '../generators.js';
export { PLACE_NAMES, PLACE_OF } from '../visuals.js';
export { fmt };

// A number or an expression that must keep its left-to-right order inside Hebrew text.
export function ltr(text) { return `<span class="num" dir="ltr">${text}</span>`; }
export function num(n) { return ltr(fmt(n)); }

// The right option among the wrong ones, in random order. Each option: { label?, pic?, tag? }.
// Returns { options, answer } where answer is the index of the right one.
export function withOptions(rng, right, wrongs) {
  const list = shuffle(rng, [{ ...right, right: true }, ...wrongs]);
  return { options: list.map(({ right: _r, ...o }) => o), answer: list.findIndex((o) => o.right) };
}
