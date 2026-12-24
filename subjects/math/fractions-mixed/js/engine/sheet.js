// The questions of the two photographed worksheets, in their order.
const pairs = (s) => s.trim().split(/\s+/).map((x) => x.split('/').map(Number));

/** part A: fraction greater than 1 -> mixed number, [numerator, denominator] */
export const SHEET_TOMIXED = pairs(`5/2 7/3 9/4 11/5 13/6 8/3 15/4 17/5 10/7 13/8 14/9 23/10 19/3 22/5
  25/6 31/7 29/8 34/9 43/10 17/4 23/5 37/6 39/8 41/9 29/11 35/12 47/7 53/8`);
/** part B: mixed number -> fraction, [whole, numerator, denominator] */
export const SHEET_TOFRAC = pairs(`1/1/2 2/1/3 1/3/4 2/2/5 1/5/6 3/1/2 2/2/3 3/1/4 1/4/7 2/3/8 1/7/9 3/9/10 4/1/3 5/3/5
  4/1/6 3/5/7 4/3/8 3/4/9 5/7/10 6/1/4 4/4/5 5/5/6 4/7/8 5/2/9 3/4/11 2/7/12 6/2/7 7/5/8`);
/** fraction of a quantity, [numerator, denominator, quantity] */
export const SHEET_PART = pairs(`5/6/18 2/3/9 3/4/80 7/8/80 3/4/24 3/10/70 4/5/20 2/3/75 7/9/27 2/5/25
  5/9/90 3/8/24 5/6/66 2/3/6 7/8/16 3/8/40 2/3/69 2/3/99 2/7/14 2/3/78`);
